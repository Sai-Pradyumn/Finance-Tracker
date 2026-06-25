import { Injectable, signal, computed, effect } from '@angular/core';

export type StorageMode = 'server' | 'local' | 'hybrid';

export interface SyncQueueItem {
  id: string;
  action: 'create' | 'update' | 'delete';
  entityType: string;
  payload: unknown;
  ts: number;
  retries: number;
  /** epoch ms of the last flush attempt — drives exponential backoff */
  lastTriedAt?: number;
}

const MODE_KEY = 'ft_storage_mode';
const SYNC_QUEUE_KEY = 'ft_sync_queue';
const FAILED_QUEUE_KEY = 'ft_sync_failed';

@Injectable({ providedIn: 'root' })
export class StorageModeService {
  readonly mode = signal<StorageMode>(this.loadMode());
  readonly syncQueue = signal<SyncQueueItem[]>(this.loadQueue());
  /** dead-letter: items that exhausted their retries and need manual attention */
  readonly failed = signal<SyncQueueItem[]>(this.loadFailed());
  readonly isSyncing = signal(false);
  readonly lastSyncAt = signal<number | null>(this.loadLastSync());

  readonly pendingCount = computed(() => this.syncQueue().length);
  readonly failedCount = computed(() => this.failed().length);
  readonly hasUnsynced = computed(() => this.pendingCount() > 0 || this.failedCount() > 0);

  readonly modeLabel = computed(() => {
    switch (this.mode()) {
      case 'server': return 'Server Only';
      case 'local': return 'Local Only';
      case 'hybrid': return 'Hybrid (Local + Server)';
    }
  });

  readonly modeDescription = computed(() => {
    switch (this.mode()) {
      case 'server': return 'All data is stored on the server. Requires internet connection.';
      case 'local': return 'Data is stored locally in your browser. Works offline, not synced.';
      case 'hybrid': return 'Data is cached locally for instant access and synced to the server in the background.';
    }
  });

  private loadMode(): StorageMode {
    const v = localStorage.getItem(MODE_KEY);
    return (v === 'local' || v === 'hybrid' || v === 'server') ? v : 'server';
  }

  private loadQueue(): SyncQueueItem[] {
    try { return JSON.parse(localStorage.getItem(SYNC_QUEUE_KEY) ?? '[]'); }
    catch { return []; }
  }

  private loadFailed(): SyncQueueItem[] {
    try { return JSON.parse(localStorage.getItem(FAILED_QUEUE_KEY) ?? '[]'); }
    catch { return []; }
  }

  private persistQueue(): void {
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(this.syncQueue()));
  }

  private persistFailed(): void {
    localStorage.setItem(FAILED_QUEUE_KEY, JSON.stringify(this.failed()));
  }

  private loadLastSync(): number | null {
    const v = localStorage.getItem('ft_last_sync');
    return v ? Number(v) : null;
  }

  setMode(m: StorageMode): void {
    this.mode.set(m);
    localStorage.setItem(MODE_KEY, m);
  }

  enqueue(item: Omit<SyncQueueItem, 'ts' | 'retries'>): void {
    const entry: SyncQueueItem = { ...item, ts: Date.now(), retries: 0 };
    this.syncQueue.update(q => [...q, entry]);
    this.persistQueue();
  }

  dequeue(id: string): void {
    this.syncQueue.update(q => q.filter(i => i.id !== id));
    this.persistQueue();
  }

  /** Bump retry count + stamp the attempt time so backoff can space out re-tries. */
  incrementRetry(id: string): void {
    this.syncQueue.update(q => q.map(i =>
      i.id === id ? { ...i, retries: i.retries + 1, lastTriedAt: Date.now() } : i
    ));
    this.persistQueue();
  }

  /**
   * Re-point every queued op for an offline-created record from its temporary
   * local id to the real id the server assigned on first sync. Without this,
   * subsequent edits/deletes of that record would 404 forever.
   */
  remapEntityId(entityType: string, oldId: string, newId: string): void {
    if (oldId === newId) return;
    this.syncQueue.update(q => q.map(i =>
      i.entityType === entityType && i.id === oldId ? { ...i, id: newId } : i
    ));
    this.persistQueue();
  }

  /** Replace the whole queue in one commit (used by the flush engine after a pass). */
  setQueue(items: SyncQueueItem[]): void {
    this.syncQueue.set(items);
    this.persistQueue();
  }

  /** Append items to the dead-letter in one commit. */
  addFailed(items: SyncQueueItem[]): void {
    if (!items.length) return;
    this.failed.update(f => [...f, ...items]);
    this.persistFailed();
  }

  /** Move a permanently-failing item out of the active queue into the dead-letter. */
  moveToFailed(id: string): void {
    const item = this.syncQueue().find(i => i.id === id);
    this.syncQueue.update(q => q.filter(i => i.id !== id));
    if (item) this.failed.update(f => [...f, item]);
    this.persistQueue();
    this.persistFailed();
  }

  /** Push dead-lettered items back onto the queue for another attempt. */
  retryFailed(): void {
    const revived = this.failed().map(i => ({ ...i, retries: 0, lastTriedAt: undefined }));
    if (revived.length) {
      this.syncQueue.update(q => [...q, ...revived]);
      this.persistQueue();
    }
    this.failed.set([]);
    this.persistFailed();
  }

  clearFailed(): void {
    this.failed.set([]);
    localStorage.removeItem(FAILED_QUEUE_KEY);
  }

  clearQueue(): void {
    this.syncQueue.set([]);
    localStorage.removeItem(SYNC_QUEUE_KEY);
  }

  markSynced(): void {
    const now = Date.now();
    this.lastSyncAt.set(now);
    localStorage.setItem('ft_last_sync', String(now));
  }

  formatLastSync(): string {
    const ts = this.lastSyncAt();
    if (!ts) return 'Never';
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }
}

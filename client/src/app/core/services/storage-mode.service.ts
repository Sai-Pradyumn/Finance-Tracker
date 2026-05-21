import { Injectable, signal, computed, effect } from '@angular/core';

export type StorageMode = 'server' | 'local' | 'hybrid';

export interface SyncQueueItem {
  id: string;
  action: 'create' | 'update' | 'delete';
  entityType: string;
  payload: unknown;
  ts: number;
  retries: number;
}

const MODE_KEY = 'ft_storage_mode';
const SYNC_QUEUE_KEY = 'ft_sync_queue';

@Injectable({ providedIn: 'root' })
export class StorageModeService {
  readonly mode = signal<StorageMode>(this.loadMode());
  readonly syncQueue = signal<SyncQueueItem[]>(this.loadQueue());
  readonly isSyncing = signal(false);
  readonly lastSyncAt = signal<number | null>(this.loadLastSync());

  readonly pendingCount = computed(() => this.syncQueue().length);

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
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(this.syncQueue()));
  }

  dequeue(id: string): void {
    this.syncQueue.update(q => q.filter(i => i.id !== id));
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(this.syncQueue()));
  }

  incrementRetry(id: string): void {
    this.syncQueue.update(q => q.map(i => i.id === id ? { ...i, retries: i.retries + 1 } : i));
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(this.syncQueue()));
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

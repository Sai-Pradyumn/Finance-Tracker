import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { forkJoin, of, firstValueFrom } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { LocalDbService, LocalStore, storeForEntity } from './local-db.service';
import { StorageModeService, SyncQueueItem } from './storage-mode.service';
import { ToastService } from './toast.service';
import { environment } from '../../../environments/environment';

interface ApiResp<T> { success: boolean; data: T; }
interface Identified { _id: string; updatedAt?: string; }

const STORE_ENDPOINTS: { store: LocalStore; endpoint: string }[] = [
  { store: 'expenses',  endpoint: 'expenses' },
  { store: 'income',    endpoint: 'income' },
  { store: 'notes',     endpoint: 'notes' },
  { store: 'transfers', endpoint: 'transfers' },
  { store: 'budgets',   endpoint: 'budgets' },
  { store: 'goals',     endpoint: 'goals' },
];

const LOW_STORAGE_THRESHOLD = 10 * 1024 * 1024; // 10 MB
const MAX_RETRIES = 6;

@Injectable({ providedIn: 'root' })
export class StorageSyncService {
  private readonly http      = inject(HttpClient);
  private readonly localDb   = inject(LocalDbService);
  private readonly modeSvc   = inject(StorageModeService);
  private readonly toast     = inject(ToastService);

  readonly isSyncing      = signal(false);
  readonly syncStatus     = signal('');
  readonly progress       = signal(0); // 0-100
  readonly storageWarning = signal<string | null>(null);
  readonly storageInfo    = signal<{ used: number; quota: number; available: number; percentUsed: number } | null>(null);

  /** Clone all server data into IndexedDB (call when switching to local/hybrid) */
  async cloneServerToLocal(): Promise<void> {
    this.isSyncing.set(true);
    this.progress.set(0);
    this.syncStatus.set('Checking available storage…');
    this.storageWarning.set(null);

    // Low-storage guard
    if (navigator.storage?.estimate) {
      const { usage = 0, quota = 1 } = await navigator.storage.estimate();
      const available = quota - usage;
      this.storageInfo.set({
        used: usage,
        quota,
        available,
        percentUsed: Math.round((usage / quota) * 100),
      });
      if (available < LOW_STORAGE_THRESHOLD) {
        const warningMsg = `Low storage: only ${this.formatBytes(available)} available (need ≥ 10 MB). Free up space before syncing offline.`;
        this.storageWarning.set(warningMsg);
        this.syncStatus.set('Insufficient storage');
        this.isSyncing.set(false);
        return Promise.reject(new Error('LOW_STORAGE'));
      }
    }

    this.syncStatus.set('Fetching data from server…');

    const total = STORE_ENDPOINTS.length;
    let done = 0;

    return new Promise((resolve, reject) => {
      const ops = STORE_ENDPOINTS.map(({ store, endpoint }) =>
        this.http.get<ApiResp<unknown[]>>(`${environment.apiUrl}/${endpoint}`).pipe(
          map(r => r.data ?? []),
          catchError(() => of([] as unknown[]))
        )
      );

      forkJoin(ops).subscribe({
        next: (results) => {
          const dropKeys: string[] = [];
          let conflicts = 0;
          const writes = results.map((items, i) => {
            const store = STORE_ENDPOINTS[i].store;
            const typed = (items as Identified[]).filter(x => x._id);
            const r = this.reconcile(store, typed);
            dropKeys.push(...r.dropKeys);
            conflicts += r.conflicts;
            done++;
            this.progress.set(Math.round((done / total) * 80));
            return this.localDb.putMany(store, r.toWrite);
          });

          // Stale local edits that the server has since superseded: drop them so
          // we don't push outdated data back up (last-write-wins by updatedAt).
          if (dropKeys.length) {
            const drop = new Set(dropKeys);
            this.modeSvc.setQueue(this.modeSvc.syncQueue().filter(q => !drop.has(`${q.entityType}:${q.id}`)));
          }

          forkJoin(writes).subscribe({
            next: () => {
              this.progress.set(100);
              this.syncStatus.set('Local cache ready');
              this.modeSvc.markSynced();
              this.isSyncing.set(false);
              if (conflicts > 0) {
                this.toast.info(`${conflicts} item${conflicts !== 1 ? 's were' : ' was'} updated from the server (newer there).`);
              }
              resolve();
            },
            error: (err) => {
              this.isSyncing.set(false);
              this.syncStatus.set('Write failed');
              reject(err);
            },
          });
        },
        error: (err) => {
          this.isSyncing.set(false);
          this.syncStatus.set('Fetch failed');
          reject(err);
        },
      });
    });
  }

  /** Back-compat alias — both names route to the single flush engine. */
  syncLocalToServer(): Promise<void> {
    return this.flushQueue();
  }

  /**
   * The single source of truth for draining the write queue to the server.
   * Runs **sequentially** so an offline-created record gets its real server id
   * before any queued edit/delete of that same record is attempted. Handles:
   *  - **ID remapping**: a `create` returns the server `_id`; the local cache and
   *    every later queued op for that record are re-pointed to it.
   *  - **Last-write-wins**: a 404 on update/delete means the server already moved
   *    on — we treat it as resolved rather than retrying forever.
   *  - **Retry + backoff**: transient failures are kept with exponential backoff;
   *    permanent (4xx) failures or exhausted retries go to a dead-letter.
   * Single-flight: a second call while one is in progress is a no-op.
   */
  async flushQueue(): Promise<void> {
    if (this.isSyncing()) return;
    if (!navigator.onLine) return;
    const snapshot = this.modeSvc.syncQueue();
    if (!snapshot.length) return;

    this.beginFlush(snapshot.length);

    /** `${entityType}:${tempId}` → server id, populated as creates succeed this pass */
    const idRemap = new Map<string, string>();
    // Records whose offline `create` didn't land this pass — their later edits/
    // deletes must follow the create's fate, never be attempted on their own.
    const createRetrying = new Set<string>();
    const createFailed = new Set<string>();
    const remaining: SyncQueueItem[] = [];
    const failedNow: SyncQueueItem[] = [];
    let synced = 0, conflicts = 0, processed = 0;

    for (const item of snapshot) {
      const recKey = `${item.entityType}:${item.id}`;

      // Honour backoff — keep the item but don't hammer the server yet.
      if (this.inBackoff(item)) { remaining.push(item); continue; }

      // A dependent op whose create is still unresolved: defer with the create,
      // or dead-letter with it — but never PATCH/DELETE an id the server lacks.
      if (item.action !== 'create') {
        if (createFailed.has(recKey)) { failedNow.push({ ...item, retries: item.retries + 1, lastTriedAt: Date.now() }); continue; }
        if (createRetrying.has(recKey)) { remaining.push(item); continue; }
      }

      const effId = idRemap.get(recKey) ?? item.id;
      const url = `${environment.apiUrl}/${item.entityType}`;
      try {
        if (item.action === 'create') {
          const resp = await firstValueFrom(this.http.post<ApiResp<Identified>>(url, item.payload));
          const serverId = resp?.data?._id;
          if (serverId && serverId !== item.id) {
            idRemap.set(recKey, serverId);
            const store = storeForEntity(item.entityType);
            if (store) await firstValueFrom(this.localDb.remapId(store, item.id, resp.data));
          }
        } else if (item.action === 'update') {
          await firstValueFrom(this.http.patch(`${url}/${effId}`, item.payload));
        } else {
          await firstValueFrom(this.http.delete(`${url}/${effId}`));
        }
        synced++;
      } catch (err) {
        const status = (err as HttpErrorResponse)?.status ?? 0;
        // The record is already gone server-side → nothing to do (last-write-wins).
        if ((item.action === 'update' || item.action === 'delete') && status === 404) {
          conflicts++;
        } else {
          const bumped: SyncQueueItem = { ...item, retries: item.retries + 1, lastTriedAt: Date.now() };
          const permanent = status >= 400 && status < 500 && status !== 408 && status !== 429;
          if (permanent || bumped.retries >= MAX_RETRIES) {
            failedNow.push(bumped);
            if (item.action === 'create') createFailed.add(recKey);
          } else {
            remaining.push(bumped);
            if (item.action === 'create') createRetrying.add(recKey);
          }
        }
      }
      processed++;
      this.progress.set(Math.round((processed / snapshot.length) * 100));
    }

    // Re-point any leftover ops whose record was created (and re-id'd) this pass,
    // then commit the new queue + dead-letter in a single write.
    const reidx = remaining.map(i => {
      const nid = idRemap.get(`${i.entityType}:${i.id}`);
      return nid ? { ...i, id: nid } : i;
    });
    this.modeSvc.setQueue(reidx);
    this.modeSvc.addFailed(failedNow);

    this.endFlush(synced, conflicts, failedNow.length, reidx.length);
  }

  // ── flush helpers ───────────────────────────────────────────────────────────

  private beginFlush(total: number): void {
    this.isSyncing.set(true);
    this.modeSvc.isSyncing.set(true);
    this.progress.set(0);
    this.syncStatus.set(`Syncing ${total} change${total !== 1 ? 's' : ''}…`);
  }

  private endFlush(synced: number, conflicts: number, failed: number, stillPending: number): void {
    this.isSyncing.set(false);
    this.modeSvc.isSyncing.set(false);
    this.progress.set(100);
    if (synced > 0) this.modeSvc.markSynced();

    if (synced > 0) this.syncStatus.set(`Synced ${synced} change${synced !== 1 ? 's' : ''}`);
    else if (stillPending > 0) this.syncStatus.set('Will retry shortly');
    else this.syncStatus.set('Up to date');

    if (conflicts > 0) {
      this.toast.info(`${conflicts} change${conflicts !== 1 ? 's' : ''} skipped — already updated on the server.`);
    }
    if (failed > 0) {
      this.toast.error(`${failed} change${failed !== 1 ? "s couldn't" : " couldn't"} sync. Review them in Settings.`);
    }
  }

  /** Exponential backoff window (capped at 1 min) for an item's retry count. */
  private backoffMs(retries: number): number {
    return Math.min(60_000, 1000 * 2 ** retries);
  }

  private inBackoff(item: SyncQueueItem): boolean {
    if (!item.lastTriedAt || item.retries === 0) return false;
    return Date.now() - item.lastTriedAt < this.backoffMs(item.retries);
  }

  /**
   * Decide which freshly-pulled server records may overwrite the local cache.
   * A record with a *newer* un-synced local change is protected (local wins);
   * if the server copy is newer, it wins and the stale local op is dropped.
   */
  private reconcile(store: LocalStore, serverItems: Identified[]): { toWrite: Identified[]; dropKeys: string[]; conflicts: number } {
    const pending = this.modeSvc.syncQueue().filter(q => q.entityType === store);
    if (!pending.length) return { toWrite: serverItems, dropKeys: [], conflicts: 0 };

    const pendingById = new Map<string, SyncQueueItem>();
    for (const p of pending) {
      const ex = pendingById.get(p.id);
      if (!ex || p.ts > ex.ts) pendingById.set(p.id, p);
    }

    const toWrite: Identified[] = [];
    const dropKeys: string[] = [];
    let conflicts = 0;
    for (const item of serverItems) {
      const p = pendingById.get(item._id);
      if (!p) { toWrite.push(item); continue; }
      const serverTime = item.updatedAt ? Date.parse(item.updatedAt) : 0;
      const localTime = p.lastTriedAt ?? p.ts;
      if (serverTime > localTime) {
        toWrite.push(item);                       // server is newer → it wins
        dropKeys.push(`${store}:${item._id}`);    // …and our queued change is stale
        conflicts++;
      }
      // else: local pending change is newer → keep local, keep the queued op
    }
    return { toWrite, dropKeys, conflicts };
  }

  /** Estimate local storage usage and update storageInfo signal */
  async estimateStorage(): Promise<{ used: number; quota: number; available: number; percentUsed: number }> {
    if (!navigator.storage?.estimate) return { used: 0, quota: 0, available: 0, percentUsed: 0 };
    const { usage = 0, quota = 1 } = await navigator.storage.estimate();
    const available = quota - usage;
    const info = { used: usage, quota, available, percentUsed: Math.round((usage / quota) * 100) };
    this.storageInfo.set(info);
    return info;
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}

import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { LocalDbService, LocalStore } from './local-db.service';
import { StorageModeService, StorageMode } from './storage-mode.service';
import { environment } from '../../../environments/environment';

interface ApiResp<T> { success: boolean; data: T; }

const STORE_ENDPOINTS: { store: LocalStore; endpoint: string }[] = [
  { store: 'expenses',  endpoint: 'expenses' },
  { store: 'income',    endpoint: 'income' },
  { store: 'notes',     endpoint: 'notes' },
  { store: 'transfers', endpoint: 'transfers' },
  { store: 'budgets',   endpoint: 'budgets' },
  { store: 'goals',     endpoint: 'goals' },
];

const LOW_STORAGE_THRESHOLD = 10 * 1024 * 1024; // 10 MB

@Injectable({ providedIn: 'root' })
export class StorageSyncService {
  private readonly http      = inject(HttpClient);
  private readonly localDb   = inject(LocalDbService);
  private readonly modeSvc   = inject(StorageModeService);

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
          const writes = results.map((items, i) => {
            const store = STORE_ENDPOINTS[i].store;
            const typed = (items as { _id?: string }[])
              .filter(x => x._id)
              .map(x => x as { _id: string });
            done++;
            this.progress.set(Math.round((done / total) * 80));
            return this.localDb.putMany(store, typed);
          });

          forkJoin(writes).subscribe({
            next: () => {
              this.progress.set(100);
              this.syncStatus.set('Local cache ready');
              this.modeSvc.markSynced();
              this.isSyncing.set(false);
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

  /** Flush pending sync queue to server (call when switching back to server) */
  syncLocalToServer(): Promise<void> {
    this.isSyncing.set(true);
    this.syncStatus.set('Syncing local changes to server…');
    this.progress.set(0);

    return new Promise((resolve) => {
      const queue = this.modeSvc.syncQueue();
      if (!queue.length) {
        this.modeSvc.markSynced();
        this.isSyncing.set(false);
        this.syncStatus.set('Already in sync');
        this.progress.set(100);
        resolve();
        return;
      }

      let done = 0;
      const total = queue.length;
      for (const item of queue) {
        const url = `${environment.apiUrl}/${item.entityType}`;
        let req$;
        if (item.action === 'create') req$ = this.http.post(url, item.payload);
        else if (item.action === 'update') req$ = this.http.patch(`${url}/${item.id}`, item.payload);
        else req$ = this.http.delete(`${url}/${item.id}`);

        req$.pipe(catchError(() => of(null))).subscribe(() => {
          this.modeSvc.dequeue(item.id);
          done++;
          this.progress.set(Math.round((done / total) * 100));
          if (done === total) {
            this.modeSvc.markSynced();
            this.isSyncing.set(false);
            this.syncStatus.set(`Synced ${total} item${total !== 1 ? 's' : ''}`);
            resolve();
          }
        });
      }
    });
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

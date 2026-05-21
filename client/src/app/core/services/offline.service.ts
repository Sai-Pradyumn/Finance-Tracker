import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { StorageModeService } from './storage-mode.service';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class OfflineService {
  private readonly http = inject(HttpClient);
  private readonly storageMode = inject(StorageModeService);

  readonly isOnline = signal(navigator.onLine);
  readonly swRegistered = signal(false);
  readonly swUpdateAvailable = signal(false);

  readonly statusLabel = computed(() => {
    if (!this.isOnline()) return 'Offline';
    const pending = this.storageMode.pendingCount();
    if (pending > 0) return `${pending} pending sync`;
    return 'Online';
  });

  readonly statusColor = computed(() => {
    if (!this.isOnline()) return '#EF4444';
    if (this.storageMode.pendingCount() > 0) return '#f59e0b';
    return '#10b981';
  });

  init(): void {
    window.addEventListener('online',  () => { this.isOnline.set(true);  this.flushQueue(); });
    window.addEventListener('offline', () => this.isOnline.set(false));
    this.registerServiceWorker();

    /* Listen for SW messages */
    navigator.serviceWorker?.addEventListener('message', (e) => {
      if (e.data?.type === 'SW_SYNC_REQUESTED') this.flushQueue();
    });
  }

  private async registerServiceWorker(): Promise<void> {
    if (!('serviceWorker' in navigator)) return;
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      this.swRegistered.set(true);
      reg.addEventListener('updatefound', () => {
        this.swUpdateAvailable.set(true);
      });
    } catch {
      /* SW registration is optional — app works without it */
    }
  }

  async requestBackgroundSync(): Promise<void> {
    if (!('serviceWorker' in navigator) || !('SyncManager' in window)) {
      this.flushQueue();
      return;
    }
    try {
      const reg = await navigator.serviceWorker.ready;
      await (reg as unknown as { sync: { register(tag: string): Promise<void> } }).sync.register('ft-sync-queue');
    } catch {
      this.flushQueue();
    }
  }

  flushQueue(): void {
    const queue = this.storageMode.syncQueue();
    if (!queue.length || !this.isOnline()) return;

    this.storageMode.isSyncing.set(true);
    let completed = 0;
    const total = queue.length;

    for (const item of queue) {
      const url = `${environment.apiUrl}/${item.entityType}`;
      let req$;
      if (item.action === 'create') req$ = this.http.post(url, item.payload);
      else if (item.action === 'update') req$ = this.http.patch(`${url}/${item.id}`, item.payload);
      else req$ = this.http.delete(`${url}/${item.id}`);

      req$.subscribe({
        next: () => {
          this.storageMode.dequeue(item.id);
          completed++;
          if (completed === total) {
            this.storageMode.isSyncing.set(false);
            this.storageMode.markSynced();
          }
        },
        error: () => {
          this.storageMode.incrementRetry(item.id);
          completed++;
          if (completed === total) this.storageMode.isSyncing.set(false);
        },
      });
    }
  }

  reloadForUpdate(): void {
    window.location.reload();
  }
}

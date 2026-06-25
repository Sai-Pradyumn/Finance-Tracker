import { Injectable, signal, computed, inject } from '@angular/core';
import { StorageModeService } from './storage-mode.service';
import { StorageSyncService } from './storage-sync.service';

/** how often, while online with a backlog, we re-attempt items waiting out their backoff */
const RETRY_TICK_MS = 20_000;

@Injectable({ providedIn: 'root' })
export class OfflineService {
  private readonly storageMode = inject(StorageModeService);
  private readonly sync = inject(StorageSyncService);

  readonly isOnline = signal(navigator.onLine);
  readonly swRegistered = signal(false);
  readonly swUpdateAvailable = signal(false);
  private retryTimer: ReturnType<typeof setInterval> | null = null;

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
    if (this.retryTimer) return; // guard against duplicate listeners/timers on re-mount
    window.addEventListener('online',  () => { this.isOnline.set(true);  this.flushQueue(); });
    window.addEventListener('offline', () => this.isOnline.set(false));
    this.registerServiceWorker();

    /* Listen for SW messages */
    navigator.serviceWorker?.addEventListener('message', (e) => {
      if (e.data?.type === 'SW_SYNC_REQUESTED') this.flushQueue();
    });

    /* Drain anything left over from a previous session, then keep nudging the
       queue so items waiting out their backoff get retried automatically. */
    this.flushQueue();
    this.retryTimer = setInterval(() => {
      if (this.isOnline() && this.storageMode.pendingCount() > 0) this.flushQueue();
    }, RETRY_TICK_MS);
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

  /** Delegate to the single, robust flush engine (id-remap, backoff, dead-letter). */
  flushQueue(): void {
    void this.sync.flushQueue();
  }

  reloadForUpdate(): void {
    window.location.reload();
  }
}

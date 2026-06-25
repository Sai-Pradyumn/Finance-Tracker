import { Component, inject } from '@angular/core';
import { OfflineService } from '../../../core/services/offline.service';
import { StorageModeService } from '../../../core/services/storage-mode.service';

@Component({
  selector: 'app-offline-indicator',
  standalone: true,
  template: `
    <!-- Offline / Syncing / Failed Banner -->
    @if (!offlineSvc.isOnline() || storageSvc.isSyncing() || storageSvc.pendingCount() > 0 || storageSvc.failedCount() > 0) {
      <div class="oi-banner" [style.background]="bannerBg()">
        <div class="oi-inner">
          <!-- Icon -->
          <span class="oi-icon">
            @if (!offlineSvc.isOnline()) {
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="1" y1="1" x2="23" y2="23"/>
                <path d="M16.72 11.06A10.94 10.94 0 0119 12.55"/><path d="M5 12.55a10.94 10.94 0 015.17-2.39"/>
                <path d="M10.71 5.05A16 16 0 0122.56 9"/><path d="M1.42 9a15.91 15.91 0 014.7-2.88"/>
                <path d="M8.53 16.11a6 6 0 016.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>
              </svg>
            } @else if (storageSvc.isSyncing()) {
              <span class="oi-spin">⟳</span>
            } @else if (storageSvc.pendingCount() === 0 && storageSvc.failedCount() > 0) {
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            } @else {
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="1 4 1 10 7 10"/><polyline points="23 20 23 14 17 14"/>
                <path d="M20.49 9A9 9 0 005.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 013.51 15"/>
              </svg>
            }
          </span>

          <!-- Message -->
          <span class="oi-msg">
            @if (!offlineSvc.isOnline()) {
              You're offline — changes will sync when reconnected
            } @else if (storageSvc.isSyncing()) {
              Syncing {{ storageSvc.pendingCount() }} item{{ storageSvc.pendingCount() !== 1 ? 's' : '' }}…
            } @else if (storageSvc.pendingCount() === 0 && storageSvc.failedCount() > 0) {
              {{ storageSvc.failedCount() }} change{{ storageSvc.failedCount() !== 1 ? 's' : '' }} couldn't sync
            } @else {
              {{ storageSvc.pendingCount() }} item{{ storageSvc.pendingCount() !== 1 ? 's' : '' }} waiting to sync
            }
          </span>

          @if (offlineSvc.isOnline() && !storageSvc.isSyncing() && storageSvc.pendingCount() === 0 && storageSvc.failedCount() > 0) {
            <button class="oi-btn" (click)="retryFailed()">Retry</button>
          } @else if (offlineSvc.isOnline() && storageSvc.pendingCount() > 0 && !storageSvc.isSyncing()) {
            <button class="oi-btn" (click)="offlineSvc.flushQueue()">Sync Now</button>
          }
        </div>
      </div>
    }

    <!-- SW Update Banner -->
    @if (offlineSvc.swUpdateAvailable()) {
      <div class="oi-banner" style="background: rgba(139,92,246,0.9);">
        <div class="oi-inner">
          <span class="oi-icon">✨</span>
          <span class="oi-msg">A new version is available!</span>
          <button class="oi-btn" (click)="offlineSvc.reloadForUpdate()">Reload</button>
        </div>
      </div>
    }
  `,
  styles: [`
    .oi-banner {
      position: fixed;
      top: 0; left: 0; right: 0;
      z-index: 9999;
      padding: 8px 16px;
      backdrop-filter: blur(6px);
      animation: oi-in 0.25s ease;
    }
    @keyframes oi-in {
      from { transform: translateY(-100%); opacity: 0; }
      to   { transform: translateY(0);    opacity: 1; }
    }
    .oi-inner {
      display: flex; align-items: center; gap: 10px;
      max-width: 720px; margin: 0 auto;
    }
    .oi-icon {
      color: #fff; flex-shrink: 0; display: flex; align-items: center;
    }
    .oi-spin {
      display: inline-block;
      animation: oi-spin 1s linear infinite;
      font-size: 1rem; color: #fff;
    }
    @keyframes oi-spin { to { transform: rotate(360deg); } }
    .oi-msg {
      flex: 1; font-size: 0.8125rem; font-weight: 600; color: #fff;
      letter-spacing: -0.01em;
    }
    .oi-btn {
      padding: 4px 12px; border-radius: 6px;
      background: rgba(255,255,255,0.2); color: #fff;
      border: 1px solid rgba(255,255,255,0.3);
      font-size: 0.75rem; font-weight: 700;
      cursor: pointer; transition: background 0.15s; flex-shrink: 0;
    }
    .oi-btn:hover { background: rgba(255,255,255,0.35); }
  `],
})
export class OfflineIndicatorComponent {
  readonly offlineSvc = inject(OfflineService);
  readonly storageSvc = inject(StorageModeService);

  bannerBg(): string {
    if (!this.offlineSvc.isOnline()) return 'rgba(239,68,68,0.92)';
    if (this.storageSvc.isSyncing()) return 'rgba(99,102,241,0.92)';
    if (this.storageSvc.pendingCount() === 0 && this.storageSvc.failedCount() > 0) return 'rgba(220,38,38,0.92)';
    return 'rgba(245,158,11,0.92)';
  }

  /** Revive dead-lettered changes and immediately attempt to flush them. */
  retryFailed(): void {
    this.storageSvc.retryFailed();
    this.offlineSvc.flushQueue();
  }
}

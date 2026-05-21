import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SubscriptionService } from '../services/subscription.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { DateFormatPipe } from '../../../shared/pipes/date-format.pipe';
import { Subscription, ConfirmDialogConfig, getCategoryById } from '../../../shared/types/index';

@Component({
  selector: 'app-subscriptions-list',
  standalone: true,
  imports: [
    RouterLink,
    SkeletonComponent, EmptyStateComponent, ConfirmDialogComponent,
    CurrencyFormatPipe, DateFormatPipe,
  ],
  styles: [`
    /* ── Banner ──────────────────────────────────────────────── */
    .sl-banner-wrap { position: relative; border-radius: 1.5rem; z-index: 2; }
    .sl-banner-bg {
      position: absolute;
      inset: 0;
      border-radius: 1.5rem;
      overflow: hidden;
      z-index: 0;
      background: linear-gradient(135deg, #C0392B 0%, #FF5C5C 45%, #E53E3E 100%);
    }
    .sl-banner-texture {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(255,255,255,0.055) 1px, transparent 1px);
      background-size: 22px 22px;
      pointer-events: none;
    }
    .sl-banner-ring {
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      border: 1.5px solid rgba(255,255,255,0.13);
      animation: slFloat 11s ease-in-out infinite;
    }
    .sl-ring-1 { width: 300px; height: 300px; top: -80px; right: -80px; animation-duration: 12s; }
    .sl-ring-2 { width: 195px; height: 195px; top: -20px; right: -10px; animation-duration: 9s; animation-delay: -4s; }
    .sl-ring-3 { width: 130px; height: 130px; bottom: -50px; left: -40px; border-color: rgba(255,255,255,0.08); animation-duration: 14s; animation-delay: -6s; }
    @keyframes slFloat {
      0%,100% { transform: translate(0,0) rotate(0deg); }
      33% { transform: translate(5px,-7px) rotate(5deg); }
      66% { transform: translate(-3px,5px) rotate(-4deg); }
    }
    .sl-banner-content {
      position: relative;
      z-index: 10;
      padding: 1.75rem 2rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
      flex-wrap: wrap;
    }
    .sl-banner-label {
      font-size: 0.625rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.65);
      margin-bottom: 0.375rem;
      display: block;
    }
    .sl-banner-amount {
      font-family: 'JetBrains Mono', monospace;
      font-size: 2.25rem;
      font-weight: 800;
      color: #fff;
      letter-spacing: -0.04em;
      line-height: 1;
    }
    .sl-kpi-row {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-top: 0.875rem;
      flex-wrap: wrap;
    }
    .sl-kpi {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      background: rgba(255,255,255,0.12);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255,255,255,0.18);
      font-size: 0.72rem;
      font-weight: 700;
      color: rgba(255,255,255,0.9);
    }
    .sl-banner-right { display: flex; gap: 1.5rem; flex-shrink: 0; }
    .sl-banner-stat { text-align: center; }
    .sl-banner-stat-label { font-size: 0.6rem; font-weight: 600; color: rgba(255,255,255,0.6); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 2px; }
    .sl-banner-stat-val { font-family: 'JetBrains Mono', monospace; font-size: 1.125rem; font-weight: 800; color: #fff; }

    /* ── KPI Cards ───────────────────────────────────────────── */
    .sl-kpi-cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; }
    .sl-kpi-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sl-kpi-card:hover { transform: translateY(-3px); box-shadow: 0 10px 32px rgba(0,0,0,0.14); }
    .sl-kpi-icon {
      width: 2.25rem;
      height: 2.25rem;
      border-radius: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .sl-kpi-val {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.375rem;
      font-weight: 900;
      letter-spacing: -0.04em;
      color: var(--color-text-primary);
    }
    .sl-kpi-lbl {
      font-size: 0.625rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--color-text-muted);
      margin-top: 0.125rem;
    }

    /* ── Upcoming renewals ────────────────────────────────────── */
    .sl-renewal-card {
      background: rgba(245,158,11,0.07);
      border: 1px solid rgba(245,158,11,0.25);
      border-radius: 1.25rem;
      padding: 1.125rem 1.25rem;
    }
    .sl-renewal-header {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-bottom: 0.875rem;
    }
    .sl-renewal-icon {
      width: 1.75rem;
      height: 1.75rem;
      border-radius: 0.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(245,158,11,0.15);
      flex-shrink: 0;
    }
    .sl-renewal-title { font-size: 0.8125rem; font-weight: 700; color: #B45309; }
    .sl-renewal-pill {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      padding: 0.5rem 0.75rem;
      border-radius: 0.75rem;
      background: var(--color-surface);
      border: 1px solid rgba(245,158,11,0.2);
      font-size: 0.8125rem;
      transition: transform 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sl-renewal-pill:hover { transform: translateY(-1px); }

    /* ── Subscription Cards ───────────────────────────────────── */
    .sl-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sl-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 36px rgba(0,0,0,0.15);
      border-color: rgba(255,92,92,0.2);
    }
    .sl-card.paused { opacity: 0.55; }
    .sl-sub-icon {
      width: 2.75rem;
      height: 2.75rem;
      border-radius: 0.875rem;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      background: var(--color-bg-secondary);
      flex-shrink: 0;
      transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sl-card:hover .sl-sub-icon { transform: scale(1.08) rotate(-5deg); }
    .sl-sub-amount {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.5rem;
      font-weight: 900;
      letter-spacing: -0.04em;
      color: var(--color-text-primary);
    }
    .sl-status-badge {
      font-size: 0.6rem;
      font-weight: 700;
      padding: 0.2rem 0.5rem;
      border-radius: 99px;
      cursor: pointer;
      transition: all 0.18s ease;
      flex-shrink: 0;
    }
    .sl-status-badge.active { background: rgba(16,185,129,0.12); color: #10B981; border: 1px solid rgba(16,185,129,0.25); }
    .sl-status-badge.active:hover { background: rgba(16,185,129,0.22); }
    .sl-status-badge.paused-badge { background: rgba(107,114,128,0.12); color: #6B7280; border: 1px solid rgba(107,114,128,0.2); }
    .sl-card-actions {
      display: flex;
      gap: 0.5rem;
      padding-top: 0.875rem;
      margin-top: auto;
      border-top: 1px solid var(--color-border);
    }
    .sl-edit-btn {
      flex: 1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.375rem;
      padding: 0.4rem 0.75rem;
      border-radius: 0.625rem;
      border: 1px solid var(--color-border);
      background: var(--color-bg-secondary);
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      text-decoration: none;
      transition: all 0.18s ease;
    }
    .sl-edit-btn:hover { border-color: rgba(255,92,92,0.3); color: #FF5C5C; }
    .sl-delete-btn {
      width: 2rem;
      height: 2rem;
      border-radius: 0.625rem;
      border: 1px solid var(--color-border);
      background: var(--color-bg-secondary);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--color-text-muted);
      cursor: pointer;
      transition: all 0.18s ease;
      flex-shrink: 0;
    }
    .sl-delete-btn:hover { border-color: rgba(239,68,68,0.35); color: #EF4444; background: rgba(239,68,68,0.07); }

    /* ── Add button ──────────────────────────────────────────── */
    .sl-add-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1.25rem;
      border-radius: 2rem;
      background: linear-gradient(135deg, #FF5C5C 0%, #C0392B 100%);
      color: #fff;
      font-size: 0.875rem;
      font-weight: 700;
      text-decoration: none;
      border: none;
      box-shadow: 0 4px 16px rgba(255,92,92,0.35);
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sl-add-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(255,92,92,0.45); }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Transactions</span>
          <h1 class="ft-page-title">Subscriptions</h1>
          <p style="font-size: 0.8125rem; color: var(--color-text-muted); margin-top: 0.2rem;">Track your recurring payments</p>
        </div>
        <a routerLink="new" class="sl-add-btn">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Subscription
        </a>
      </div>

      <!-- Coral banner -->
      @if (!isLoading() && subscriptions().length > 0) {
        <div class="sl-banner-wrap">
          <div class="sl-banner-bg">
            <div class="sl-banner-texture"></div>
            <div class="sl-banner-ring sl-ring-1"></div>
            <div class="sl-banner-ring sl-ring-2"></div>
            <div class="sl-banner-ring sl-ring-3"></div>
          </div>
          <div class="sl-banner-content">
            <div>
              <span class="sl-banner-label">Monthly Recurring Cost</span>
              <div class="sl-banner-amount">{{ monthlyTotal() | currencyFormat }}</div>
              <div class="sl-kpi-row">
                <span class="sl-kpi">🔁 {{ activeCount() }} active</span>
                <span class="sl-kpi">📅 {{ yearlyTotal() | currencyFormat }}/yr</span>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- KPI cards -->
      @if (!isLoading()) {
        <div class="sl-kpi-cards">
          <div class="sl-kpi-card">
            <div class="flex items-center justify-between">
              <div class="sl-kpi-icon" style="background: rgba(255,92,92,0.1);">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" stroke-width="2" stroke-linecap="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              </div>
              <span class="badge badge-red" style="font-size: 0.6rem;">Monthly</span>
            </div>
            <div>
              <div class="sl-kpi-val">{{ monthlyTotal() | currencyFormat }}</div>
              <div class="sl-kpi-lbl">Monthly Cost</div>
            </div>
          </div>

          <div class="sl-kpi-card">
            <div class="flex items-center justify-between">
              <div class="sl-kpi-icon" style="background: rgba(99,102,241,0.1);">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
              <span class="badge badge-purple" style="font-size: 0.6rem;">Yearly</span>
            </div>
            <div>
              <div class="sl-kpi-val">{{ yearlyTotal() | currencyFormat }}</div>
              <div class="sl-kpi-lbl">Yearly Cost</div>
            </div>
          </div>

          <div class="sl-kpi-card">
            <div class="flex items-center justify-between">
              <div class="sl-kpi-icon" style="background: rgba(22,163,74,0.1);">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#16A34A" stroke-width="2" stroke-linecap="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>
              </div>
              <span class="badge badge-green" style="font-size: 0.6rem;">Active</span>
            </div>
            <div>
              <div class="sl-kpi-val" style="color: #10B981;">{{ activeCount() }}</div>
              <div class="sl-kpi-lbl">Active Subscriptions</div>
            </div>
          </div>
        </div>
      }

      <!-- Upcoming renewals -->
      @if (!isLoading() && upcomingRenewals().length > 0) {
        <div class="sl-renewal-card">
          <div class="sl-renewal-header">
            <div class="sl-renewal-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
            <h3 class="sl-renewal-title">Renewals in the next 7 days</h3>
          </div>
          <div class="flex flex-wrap gap-2">
            @for (sub of upcomingRenewals(); track sub._id) {
              <div class="sl-renewal-pill">
                <span style="font-size: 1.125rem;">{{ sub.icon || '📦' }}</span>
                <span style="font-weight: 600; color: var(--color-text-primary);">{{ sub.name }}</span>
                <span style="font-weight: 700; color: #D97706; font-family: 'JetBrains Mono', monospace; font-size: 0.875rem;">{{ sub.amount | currencyFormat }}</span>
                <span style="font-size: 0.6875rem; color: var(--color-text-muted);">{{ sub.nextBillingDate | dateFormat:'short' }}</span>
              </div>
            }
          </div>
        </div>
      }

      <!-- Grid -->
      @if (isLoading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          @for (i of [1,2,3,4]; track i) { <app-skeleton variant="card" /> }
        </div>
      } @else if (subscriptions().length === 0) {
        <div class="ft-card">
          <app-empty-state
            icon="🔄"
            title="No subscriptions tracked"
            description="Add your recurring subscriptions to track monthly spend"
          >
            <a routerLink="new" class="sl-add-btn">Add First Subscription</a>
          </app-empty-state>
        </div>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          @for (sub of subscriptions(); track sub._id) {
            <div class="sl-card" [class.paused]="!sub.isActive">

              <!-- Header row -->
              <div class="flex items-start justify-between mb-3">
                <div class="flex items-center gap-2.5">
                  <div class="sl-sub-icon">{{ sub.icon || '📦' }}</div>
                  <div class="min-w-0">
                    <div style="font-size: 0.9375rem; font-weight: 700; color: var(--color-text-primary);" class="truncate">{{ sub.name }}</div>
                    @if (sub.website) {
                      <a [href]="sub.website" target="_blank" style="font-size: 0.6875rem; font-weight: 600; color: #FF5C5C; text-decoration: none;" class="hover:underline">
                        {{ formatWebsite(sub.website) }}
                      </a>
                    }
                  </div>
                </div>
                <span
                  class="sl-status-badge"
                  [class.active]="sub.isActive"
                  [class.paused-badge]="!sub.isActive"
                  (click)="toggleActive(sub)"
                  [title]="sub.isActive ? 'Click to pause' : 'Click to activate'">
                  {{ sub.isActive ? 'Active' : 'Paused' }}
                </span>
              </div>

              <!-- Amount + billing -->
              <div class="flex items-end justify-between mb-2.5">
                <div>
                  <div class="sl-sub-amount">{{ sub.amount | currencyFormat }}</div>
                  <div style="font-size: 0.72rem; font-weight: 500; color: var(--color-text-muted); margin-top: 1px;" class="capitalize">per {{ sub.billingCycle }}</div>
                </div>
                <div style="text-align: right;">
                  <div style="font-size: 0.625rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 2px;">Next billing</div>
                  <div style="font-size: 0.875rem; font-weight: 700;"
                    [style.color]="daysUntilRenewal(sub.nextBillingDate) <= 7 ? '#D97706' : 'var(--color-text-primary)'">
                    {{ sub.nextBillingDate | dateFormat:'short' }}
                  </div>
                  <div style="font-size: 0.6875rem; font-weight: 600; margin-top: 2px;"
                    [style.color]="daysUntilRenewal(sub.nextBillingDate) <= 3 ? '#DC2626' : 'var(--color-text-muted)'">
                    @if (daysUntilRenewal(sub.nextBillingDate) === 0) { Today! }
                    @else if (daysUntilRenewal(sub.nextBillingDate) > 0) { in {{ daysUntilRenewal(sub.nextBillingDate) }}d }
                    @else { Overdue }
                  </div>
                </div>
              </div>

              <!-- Category -->
              <div style="display: flex; align-items: center; gap: 0.375rem; margin-bottom: 0.875rem;">
                <span style="font-size: 0.875rem;">{{ getCategoryIcon(sub.categoryId) }}</span>
                <span style="font-size: 0.6875rem; font-weight: 600; color: var(--color-text-muted);">{{ getCategoryName(sub.categoryId) }}</span>
              </div>

              <!-- Actions -->
              <div class="sl-card-actions">
                <a [routerLink]="[sub._id, 'edit']" class="sl-edit-btn">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                  Edit
                </a>
                <button class="sl-delete-btn" (click)="confirmDelete(sub._id)">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
                    <path d="M10 11v6"/><path d="M14 11v6"/>
                  </svg>
                </button>
              </div>
            </div>
          }
        </div>
      }
    </div>

    @if (showDeleteConfirm()) {
      <app-confirm-dialog
        [config]="deleteConfig"
        (confirmed)="deleteSubscription()"
        (cancelled)="showDeleteConfirm.set(false)"
      />
    }
  `,
})
export class SubscriptionsListComponent implements OnInit {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toast = inject(ToastService);

  readonly subscriptions = signal<Subscription[]>([]);
  readonly isLoading = signal(false);
  readonly showDeleteConfirm = signal(false);

  private deleteId: string | null = null;

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Subscription',
    message: 'Remove this subscription from tracking?',
    confirmLabel: 'Delete',
    isDanger: true,
  };

  readonly monthlyTotal = computed(() =>
    this.subscriptions().filter(s => s.isActive).reduce((sum, s) => {
      if (s.billingCycle === 'monthly') return sum + s.amount;
      if (s.billingCycle === 'quarterly') return sum + s.amount / 3;
      if (s.billingCycle === 'yearly') return sum + s.amount / 12;
      return sum;
    }, 0)
  );

  readonly yearlyTotal = computed(() => this.monthlyTotal() * 12);
  readonly activeCount = computed(() => this.subscriptions().filter(s => s.isActive).length);

  readonly upcomingRenewals = computed(() =>
    this.subscriptions().filter(s => s.isActive && this.daysUntilRenewal(s.nextBillingDate) <= 7)
  );

  ngOnInit(): void {
    this.loadSubscriptions();
  }

  loadSubscriptions(): void {
    this.isLoading.set(true);
    this.subscriptionService.getSubscriptions().subscribe({
      next: data => {
        this.subscriptions.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load subscriptions');
      },
    });
  }

  toggleActive(sub: Subscription): void {
    this.subscriptionService.toggleActive(sub._id, !sub.isActive).subscribe({
      next: updated => {
        this.subscriptions.update(subs => subs.map(s => s._id === updated._id ? updated : s));
        this.toast.info(`Subscription ${updated.isActive ? 'activated' : 'paused'}`);
      },
      error: () => this.toast.error('Failed to update subscription'),
    });
  }

  confirmDelete(id: string): void {
    this.deleteId = id;
    this.showDeleteConfirm.set(true);
  }

  deleteSubscription(): void {
    if (!this.deleteId) return;
    this.showDeleteConfirm.set(false);
    this.subscriptionService.delete(this.deleteId).subscribe({
      next: () => {
        this.toast.success('Subscription deleted');
        this.loadSubscriptions();
      },
      error: () => this.toast.error('Failed to delete subscription'),
    });
    this.deleteId = null;
  }

  daysUntilRenewal(date: string): number {
    const diff = new Date(date).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  formatWebsite(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return url;
    }
  }

  getCategoryName(id: string): string {
    return getCategoryById(id)?.name ?? 'Other';
  }

  getCategoryIcon(id: string): string {
    return getCategoryById(id)?.icon ?? '📦';
  }
}

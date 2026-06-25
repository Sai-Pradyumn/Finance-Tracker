import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, switchMap, tap, catchError } from 'rxjs';
import { SubscriptionService } from '../services/subscription.service';
import { ToastService } from '../../../core/services/toast.service';
import { createListQuery } from '../../../core/services/list-query.controller';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ListToolbarComponent, SortOption } from '../../../shared/components/list-toolbar/list-toolbar.component';
import { SelectDropdownComponent, SelectOption } from '../../../shared/components/select-dropdown/select-dropdown.component';
import { TooltipDirective } from '../../../shared/directives/tooltip.directive';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { DateFormatPipe } from '../../../shared/pipes/date-format.pipe';
import { Subscription, ListResult, ListSummary, PaginationMeta, ConfirmDialogConfig, getCategoryById } from '../../../shared/types/index';

const EMPTY: ListResult<Subscription> = {
  items: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 }, summary: { sum: 0, count: 0, avg: 0, min: 0, max: 0 },
};

@Component({
  selector: 'app-subscriptions-list',
  standalone: true,
  imports: [
    RouterLink, FormsModule,
    SkeletonComponent, ConfirmDialogComponent,
    ListToolbarComponent, SelectDropdownComponent, TooltipDirective,
    CurrencyFormatPipe, DateFormatPipe,
  ],
  styles: [`
    .sl-banner-wrap { position: relative; border-radius: 1.5rem; z-index: 2; overflow: hidden; }
    .sl-banner-bg { position: absolute; inset: 0; border-radius: 1.5rem; overflow: hidden; z-index: 0; background: linear-gradient(135deg, #C0392B 0%, #FF5C5C 45%, #E53E3E 100%); }
    .sl-banner-texture { position: absolute; inset: 0; background-image: radial-gradient(circle, rgba(255,255,255,0.055) 1px, transparent 1px); background-size: 22px 22px; pointer-events: none; }
    .sl-banner-ring { position: absolute; border-radius: 50%; pointer-events: none; border: 1.5px solid rgba(255,255,255,0.13); }
    .sl-ring-1 { width: 300px; height: 300px; top: -80px; right: -80px; }
    .sl-ring-2 { width: 195px; height: 195px; top: -20px; right: -10px; }
    .sl-banner-content { position: relative; z-index: 10; padding: 1.75rem 2rem; display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; flex-wrap: wrap; }
    .sl-banner-label { font-size: 0.625rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: rgba(255,255,255,0.65); margin-bottom: 0.375rem; display: block; }
    .sl-banner-amount { font-family: 'JetBrains Mono', monospace; font-size: 2.25rem; font-weight: 800; color: #fff; letter-spacing: -0.04em; line-height: 1; }
    .sl-kpi-row { display: flex; align-items: center; gap: 0.625rem; margin-top: 0.875rem; flex-wrap: wrap; }
    .sl-kpi { display: flex; align-items: center; gap: 0.375rem; padding: 0.3rem 0.75rem; border-radius: 99px; background: rgba(255,255,255,0.12); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.18); font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.9); }
    .sl-renewal-card { background: rgba(245,158,11,0.07); border: 1px solid rgba(245,158,11,0.25); border-radius: 1.25rem; padding: 1.125rem 1.25rem; }
    .sl-renewal-header { display: flex; align-items: center; gap: 0.625rem; margin-bottom: 0.875rem; }
    .sl-renewal-icon { width: 1.75rem; height: 1.75rem; border-radius: 0.5rem; display: flex; align-items: center; justify-content: center; background: rgba(245,158,11,0.15); flex-shrink: 0; }
    .sl-renewal-title { font-size: 0.8125rem; font-weight: 700; color: #B45309; }
    .sl-renewal-pill { display: flex; align-items: center; gap: 0.625rem; padding: 0.5rem 0.75rem; border-radius: 0.75rem; background: var(--color-surface); border: 1px solid rgba(245,158,11,0.2); font-size: 0.8125rem; transition: transform 0.18s cubic-bezier(0.34,1.56,0.64,1); }
    .sl-renewal-pill:hover { transform: translateY(-1px); }
    .sl-card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 1.25rem; padding: 1.25rem; display: flex; flex-direction: column; transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1); }
    .sl-card:hover { transform: translateY(-3px); box-shadow: 0 12px 36px rgba(0,0,0,0.15); border-color: rgba(255,92,92,0.2); }
    .sl-card.paused { opacity: 0.62; }
    .sl-sub-icon { width: 2.75rem; height: 2.75rem; border-radius: 0.875rem; display: flex; align-items: center; justify-content: center; font-size: 1.5rem; background: var(--color-bg-secondary); flex-shrink: 0; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
    .sl-card:hover .sl-sub-icon { transform: scale(1.08) rotate(-5deg); }
    .sl-sub-amount { font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 900; letter-spacing: -0.04em; color: var(--color-text-primary); }
    .sl-status-badge { font-size: 0.6rem; font-weight: 700; padding: 0.2rem 0.5rem; border-radius: 99px; cursor: pointer; transition: all 0.18s ease; flex-shrink: 0; }
    .sl-status-badge.active { background: rgba(16,185,129,0.12); color: #10B981; border: 1px solid rgba(16,185,129,0.25); }
    .sl-status-badge.active:hover { background: rgba(16,185,129,0.22); }
    .sl-status-badge.paused-badge { background: rgba(107,114,128,0.12); color: #6B7280; border: 1px solid rgba(107,114,128,0.2); }
    .sl-card-actions { display: flex; gap: 0.5rem; padding-top: 0.875rem; margin-top: auto; border-top: 1px solid var(--color-border); }
    .sl-edit-btn { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 0.375rem; padding: 0.4rem 0.75rem; border-radius: 0.625rem; border: 1px solid var(--color-border); background: var(--color-bg-secondary); font-size: 0.75rem; font-weight: 600; color: var(--color-text-secondary); text-decoration: none; transition: all 0.18s ease; cursor: pointer; }
    .sl-edit-btn:hover { border-color: rgba(255,92,92,0.3); color: #FF5C5C; transform: translateY(-1px); }
    .sl-icon-btn { width: 2rem; height: 2rem; border-radius: 0.625rem; border: 1px solid var(--color-border); background: var(--color-bg-secondary); display: flex; align-items: center; justify-content: center; color: var(--color-text-muted); cursor: pointer; transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1); flex-shrink: 0; }
    .sl-icon-btn:hover { transform: translateY(-1px) scale(1.05); }
    .sl-icon-btn.del:hover { border-color: rgba(239,68,68,0.35); color: #EF4444; background: rgba(239,68,68,0.07); }
    .sl-add-btn { display: inline-flex; align-items: center; gap: 0.375rem; padding: 0.5rem 1.25rem; border-radius: 2rem; background: linear-gradient(135deg, #FF5C5C 0%, #C0392B 100%); color: #fff; font-size: 0.875rem; font-weight: 700; text-decoration: none; border: none; box-shadow: 0 4px 16px rgba(255,92,92,0.35); transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1); }
    .sl-add-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(255,92,92,0.45); }
  `],
  template: `
    <div class="ft-page stagger">

      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Money In &amp; Out</span>
          <h1 class="ft-page-title">Subscriptions</h1>
          <p style="font-size: 0.8125rem; color: var(--color-text-muted); margin-top: 0.2rem;">{{ summary().count }} tracked · {{ activeCount() }} active</p>
        </div>
        <a routerLink="new" class="sl-add-btn">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Subscription
        </a>
      </div>

      <!-- Run-rate banner (accurate across all active subs) -->
      <div class="sl-banner-wrap">
        <div class="sl-banner-bg">
          <div class="sl-banner-texture"></div>
          <div class="sl-banner-ring sl-ring-1"></div>
          <div class="sl-banner-ring sl-ring-2"></div>
        </div>
        <div class="sl-banner-content">
          <div>
            <span class="sl-banner-label">Monthly recurring cost</span>
            <div class="sl-banner-amount">{{ monthlyTotal() | currencyFormat }}</div>
            <div class="sl-kpi-row">
              <span class="sl-kpi">🔁 {{ activeCount() }} active</span>
              <span class="sl-kpi">📅 {{ yearlyTotal() | currencyFormat }}/yr</span>
              <span class="sl-kpi">⏳ {{ upcoming().length }} due in 30d</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Upcoming renewals -->
      @if (upcoming().length > 0) {
        <div class="sl-renewal-card">
          <div class="sl-renewal-header">
            <div class="sl-renewal-icon">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
            <h3 class="sl-renewal-title">Renewing in the next 30 days</h3>
          </div>
          <div class="flex flex-wrap gap-2">
            @for (sub of upcoming(); track sub.name + sub.nextBillingDate) {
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

      <!-- Toolbar -->
      <div class="ft-card" style="padding:1rem;display:flex;flex-direction:column;gap:0.75rem;">
        <span style="font-size:0.75rem;font-weight:700;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.07em;">Find &amp; filter</span>
        <app-list-toolbar [lq]="lq" [sorts]="sorts" [accent]="accent" searchPlaceholder="Search name, category, website…">
          <div style="width:11rem;">
            <app-select-dropdown [accent]="accent" [options]="cycleOptions" placeholder="All cycles"
              [ngModel]="lq.getFilter('billingCycle') ?? ''" (changed)="lq.setFilter('billingCycle', $event)" />
          </div>
          <div style="width:10rem;">
            <app-select-dropdown [accent]="accent" [options]="statusOptions" placeholder="All statuses"
              [ngModel]="lq.getFilter('isActive') ?? ''" (changed)="lq.setFilter('isActive', $event)" />
          </div>
          <input type="number" class="ft-input" style="width:6.5rem;padding:0.5rem 0.625rem;font-size:0.82rem;" placeholder="Min ₹"
                 [ngModel]="lq.getFilter('minAmount') ?? ''" (ngModelChange)="lq.setFilter('minAmount', $event)" aria-label="Minimum amount" />
          <input type="number" class="ft-input" style="width:6.5rem;padding:0.5rem 0.625rem;font-size:0.82rem;" placeholder="Max ₹"
                 [ngModel]="lq.getFilter('maxAmount') ?? ''" (ngModelChange)="lq.setFilter('maxAmount', $event)" aria-label="Maximum amount" />
        </app-list-toolbar>
      </div>

      <!-- Grid -->
      @if (loading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          @for (i of [1,2,3,4,5,6]; track i) { <app-skeleton variant="card" /> }
        </div>
      } @else if (subscriptions().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">🔄</div>
            <p class="ft-empty-title">No subscriptions found</p>
            <p class="ft-empty-sub">{{ lq.hasActiveFilters() ? 'Try adjusting your filters' : 'Add your recurring subscriptions to track monthly spend' }}</p>
            @if (!lq.hasActiveFilters()) { <a routerLink="new" class="sl-add-btn" style="margin-top:0.5rem;">Add First Subscription</a> }
            @else { <button class="btn btn-ghost btn-sm" style="margin-top:0.5rem;" (click)="lq.clearAll()">Clear filters</button> }
          </div>
        </div>
      } @else {
        <div style="font-size:0.78rem;color:var(--color-text-muted);padding:0 0.25rem;">Showing {{ subscriptions().length }} of {{ pagination().total }} · sorted by {{ activeSortLabel() }} {{ lq.sortOrder() === 'asc' ? '↑' : '↓' }}</div>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          @for (sub of subscriptions(); track sub._id) {
            <div class="sl-card" [class.paused]="!sub.isActive">
              <div class="flex items-start justify-between mb-3">
                <div class="flex items-center gap-2.5">
                  <div class="sl-sub-icon">{{ sub.icon || '📦' }}</div>
                  <div class="min-w-0">
                    <div style="font-size: 0.9375rem; font-weight: 700; color: var(--color-text-primary);" class="truncate">{{ sub.name }}</div>
                    @if (sub.website) {
                      <a [href]="sub.website" target="_blank" rel="noopener" style="font-size: 0.6875rem; font-weight: 600; color: #FF5C5C; text-decoration: none;" class="hover:underline">{{ formatWebsite(sub.website) }}</a>
                    }
                  </div>
                </div>
                <span class="sl-status-badge" [class.active]="sub.isActive" [class.paused-badge]="!sub.isActive"
                  (click)="toggleActive(sub)" [ftTip]="sub.isActive ? 'Click to pause' : 'Click to activate'">
                  {{ sub.isActive ? 'Active' : 'Paused' }}
                </span>
              </div>

              <div class="flex items-end justify-between mb-2.5">
                <div>
                  <div class="sl-sub-amount">{{ sub.amount | currencyFormat }}</div>
                  <div style="font-size: 0.72rem; font-weight: 500; color: var(--color-text-muted); margin-top: 1px;" class="capitalize">per {{ sub.billingCycle }} · {{ monthlyEquivalent(sub) | currencyFormat }}/mo</div>
                </div>
                <div style="text-align: right;">
                  <div style="font-size: 0.625rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 2px;">Next billing</div>
                  <div style="font-size: 0.875rem; font-weight: 700;" [style.color]="daysUntilRenewal(sub.nextBillingDate) <= 7 ? '#D97706' : 'var(--color-text-primary)'">{{ sub.nextBillingDate | dateFormat:'short' }}</div>
                  <div style="font-size: 0.6875rem; font-weight: 600; margin-top: 2px;" [style.color]="daysUntilRenewal(sub.nextBillingDate) <= 3 ? '#DC2626' : 'var(--color-text-muted)'">
                    @if (daysUntilRenewal(sub.nextBillingDate) === 0) { Today! }
                    @else if (daysUntilRenewal(sub.nextBillingDate) > 0) { in {{ daysUntilRenewal(sub.nextBillingDate) }}d }
                    @else { Overdue }
                  </div>
                </div>
              </div>

              <div style="display: flex; align-items: center; gap: 0.375rem; margin-bottom: 0.875rem;">
                <span style="font-size: 0.875rem;">{{ getCategoryIcon(sub.categoryId) }}</span>
                <span style="font-size: 0.6875rem; font-weight: 600; color: var(--color-text-muted);">{{ getCategoryName(sub.categoryId) }}</span>
              </div>

              <div class="sl-card-actions">
                <a [routerLink]="[sub._id, 'edit']" class="sl-edit-btn">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  Edit
                </a>
                <button class="sl-icon-btn" (click)="duplicate(sub)" ftTip="Duplicate" aria-label="Duplicate">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                </button>
                <button class="sl-icon-btn del" (click)="confirmDelete(sub._id)" ftTip="Delete" aria-label="Delete">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                </button>
              </div>
            </div>
          }
        </div>

        @if (pagination().pages > 1) {
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium" style="color: var(--color-text-muted);">{{ (lq.page() - 1) * lq.limit() + 1 }}–{{ Math.min(lq.page() * lq.limit(), pagination().total) }} of {{ pagination().total }}</span>
            <div class="flex items-center gap-1">
              <button class="btn btn-secondary btn-sm" [disabled]="lq.page() === 1" (click)="lq.prevPage()">‹ Prev</button>
              <span class="text-sm" style="padding:0 0.5rem;color:var(--color-text-secondary);">{{ lq.page() }} / {{ pagination().pages }}</span>
              <button class="btn btn-secondary btn-sm" [disabled]="lq.page() >= pagination().pages" (click)="lq.nextPage()">Next ›</button>
            </div>
          </div>
        }
      }
    </div>

    @if (showDeleteConfirm()) {
      <app-confirm-dialog [config]="deleteConfig" (confirmed)="deleteSubscription()" (cancelled)="showDeleteConfirm.set(false)" />
    }
  `,
})
export class SubscriptionsListComponent {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toast = inject(ToastService);

  readonly accent = '#FF5C5C';
  readonly Math = Math;

  readonly cycleOptions: SelectOption[] = [
    { value: 'monthly', label: 'Monthly' }, { value: 'quarterly', label: 'Quarterly' }, { value: 'yearly', label: 'Yearly' },
  ];
  readonly statusOptions: SelectOption[] = [{ value: 'true', label: '🟢 Active' }, { value: 'false', label: '⏸ Paused' }];

  readonly sorts: SortOption[] = [
    { value: 'nextBillingDate', label: 'Next billing' },
    { value: 'amount', label: 'Amount' },
    { value: 'name', label: 'Name' },
    { value: 'createdAt', label: 'Recently added' },
  ];

  readonly lq = createListQuery({
    defaultSort: 'nextBillingDate',
    defaultOrder: 'asc',
    defaultPeriod: 'all',
    pageSize: 12,
    filterKeys: ['billingCycle', 'isActive', 'minAmount', 'maxAmount'],
    labelFor: (key, value) => {
      switch (key) {
        case 'billingCycle': return value.charAt(0).toUpperCase() + value.slice(1);
        case 'isActive': return value === 'true' ? 'Active' : 'Paused';
        case 'minAmount': return `≥ ${value}`;
        case 'maxAmount': return `≤ ${value}`;
        default: return `${key}: ${value}`;
      }
    },
  });

  private readonly result = signal<ListResult<Subscription>>(EMPTY);
  readonly loading = signal(false);
  readonly upcoming = signal<Subscription[]>([]);
  private readonly monthly = signal<{ totalMonthly: number; totalYearly: number; count: number }>({ totalMonthly: 0, totalYearly: 0, count: 0 });
  readonly showDeleteConfirm = signal(false);
  private readonly reloadTick = signal(0);
  private deleteId: string | null = null;

  readonly subscriptions = computed(() => this.result().items);
  readonly summary = computed<ListSummary>(() => this.result().summary);
  readonly pagination = computed<PaginationMeta>(() => this.result().pagination);
  readonly monthlyTotal = computed(() => this.monthly().totalMonthly);
  readonly yearlyTotal = computed(() => this.monthly().totalYearly);
  readonly activeCount = computed(() => this.monthly().count);
  readonly activeSortLabel = computed(() => this.sorts.find(s => s.value === this.lq.sortBy())?.label ?? 'next billing');

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Subscription', message: 'Remove this subscription from tracking? It will be moved to Trash.',
    confirmLabel: 'Delete', cancelLabel: 'Cancel', isDanger: true,
  };

  constructor() {
    toObservable(computed(() => ({ params: this.lq.params(), _tick: this.reloadTick() }))).pipe(
      tap(() => this.loading.set(true)),
      switchMap(({ params }) => this.subscriptionService.list(params).pipe(
        catchError(() => { this.toast.error('Failed to load subscriptions'); return of(EMPTY); }))),
      takeUntilDestroyed(),
    ).subscribe(res => { this.result.set(res); this.loading.set(false); });
    this.loadMeta();
  }

  private reload(): void { this.reloadTick.update(n => n + 1); this.loadMeta(); }

  private loadMeta(): void {
    this.subscriptionService.getMonthlySpend().subscribe({
      next: d => this.monthly.set({ totalMonthly: d.totalMonthly, totalYearly: d.totalYearly, count: (d.items ?? []).length }),
      error: () => {},
    });
    this.subscriptionService.getUpcomingRenewals(30).subscribe({
      next: subs => this.upcoming.set(subs),
      error: () => {},
    });
  }

  toggleActive(sub: Subscription): void {
    this.subscriptionService.toggleActive(sub._id, !sub.isActive).subscribe({
      next: updated => {
        this.result.update(r => ({ ...r, items: r.items.map(s => s._id === updated._id ? updated : s) }));
        this.toast.info(`Subscription ${updated.isActive ? 'activated' : 'paused'}`);
        this.loadMeta();
      },
      error: () => this.toast.error('Failed to update subscription'),
    });
  }

  duplicate(sub: Subscription): void {
    const copy: Partial<Subscription> = {
      name: `${sub.name} (copy)`, amount: sub.amount, billingCycle: sub.billingCycle, nextBillingDate: sub.nextBillingDate,
      categoryId: sub.categoryId, icon: sub.icon, website: sub.website, isActive: sub.isActive,
    };
    this.subscriptionService.create(copy).subscribe({
      next: () => { this.toast.success('Subscription duplicated'); this.reload(); },
      error: () => this.toast.error('Failed to duplicate'),
    });
  }

  confirmDelete(id: string): void { this.deleteId = id; this.showDeleteConfirm.set(true); }

  deleteSubscription(): void {
    if (!this.deleteId) return;
    this.showDeleteConfirm.set(false);
    const id = this.deleteId; this.deleteId = null;
    this.subscriptionService.delete(id).subscribe({
      next: () => { this.toast.success('Subscription deleted'); this.reload(); },
      error: () => this.toast.error('Failed to delete subscription'),
    });
  }

  monthlyEquivalent(sub: Subscription): number {
    if (sub.billingCycle === 'quarterly') return sub.amount / 3;
    if (sub.billingCycle === 'yearly') return sub.amount / 12;
    return sub.amount;
  }
  daysUntilRenewal(date: string): number { return Math.ceil((new Date(date).getTime() - Date.now()) / 86400000); }
  formatWebsite(url: string): string { try { return new URL(url).hostname; } catch { return url; } }
  getCategoryName(id: string): string { return getCategoryById(id)?.name ?? 'Other'; }
  getCategoryIcon(id: string): string { return getCategoryById(id)?.icon ?? '📦'; }
}

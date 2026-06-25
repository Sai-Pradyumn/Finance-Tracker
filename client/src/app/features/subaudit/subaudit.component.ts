import { Component, signal, computed, inject, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DecimalPipe, DatePipe, TitleCasePipe } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { UserStateService } from '../../core/services/user-state.service';
import { SubscriptionService } from '../subscriptions/services/subscription.service';
import { Subscription } from '../../shared/types/index';

/** Generic-state-store key for the per-subscription monthly usage map. */
const USAGE_KEY = 'sub_usage';

type ValueRating = 'excellent' | 'okay' | 'poor' | 'none';

interface SubWithUsage {
  sub: Subscription;
  monthlyCost: number;
  usesPerMonth: number;
  costPerUse: number;
  rating: ValueRating;
}

const RATING_META: Record<ValueRating, { label: string; color: string; bg: string; desc: string }> = {
  excellent: { label: 'Excellent',  color: '#10b981', bg: 'rgba(16,185,129,0.12)',  desc: '< ₹50/use' },
  okay:      { label: 'Okay',       color: '#f59e0b', bg: 'rgba(245,158,11,0.12)',  desc: '₹50–200/use' },
  poor:      { label: 'Poor Value', color: '#f97316', bg: 'rgba(249,115,22,0.12)',  desc: '> ₹200/use' },
  none:      { label: 'No Data',    color: '#94a3b8', bg: 'rgba(148,163,184,0.12)', desc: 'Enter usage' },
};

function toMonthlyCost(sub: Subscription): number {
  switch (sub.billingCycle) {
    case 'monthly':   return sub.amount;
    case 'yearly':    return sub.amount / 12;
    case 'quarterly': return sub.amount / 3;
    default:          return sub.amount;
  }
}

function getRating(costPerUse: number, uses: number): ValueRating {
  if (uses === 0) return 'none';
  if (costPerUse < 50)  return 'excellent';
  if (costPerUse < 200) return 'okay';
  return 'poor';
}

@Component({
  selector: 'app-subaudit',
  standalone: true,
  imports: [FormsModule, DecimalPipe, DatePipe, TitleCasePipe, CurrencyFormatPipe, TooltipDirective],
  styles: [`
    /* ── Banner ──────────────────────────────────────────────── */
    .sa-banner-wrap { position: relative; border-radius: 1.5rem; z-index: 2; }
    .sa-banner-bg {
      position: absolute;
      inset: 0;
      border-radius: 1.5rem;
      overflow: hidden;
      z-index: 0;
      background: linear-gradient(135deg, #5B21B6 0%, #7C3AED 50%, #4C1D95 100%);
    }
    .sa-banner-texture {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(255,255,255,0.05) 1px, transparent 1px);
      background-size: 22px 22px;
      pointer-events: none;
    }
    .sa-banner-ring {
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      border: 1.5px solid rgba(255,255,255,0.1);
      animation: saFloat 12s ease-in-out infinite;
    }
    .sa-ring-1 { width: 320px; height: 320px; top: -90px; right: -90px; animation-duration: 13s; }
    .sa-ring-2 { width: 200px; height: 200px; top: -25px; right: -15px; animation-duration: 9s; animation-delay: -4s; }
    .sa-ring-3 { width: 140px; height: 140px; bottom: -55px; left: -45px; border-color: rgba(255,255,255,0.06); animation-duration: 15s; animation-delay: -7s; }
    @keyframes saFloat {
      0%,100% { transform: translate(0,0) rotate(0deg); }
      33% { transform: translate(5px,-8px) rotate(5deg); }
      66% { transform: translate(-4px,5px) rotate(-4deg); }
    }
    .sa-banner-content {
      position: relative;
      z-index: 10;
      padding: 1.75rem 2rem;
    }
    .sa-banner-stats {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1.25rem;
    }
    @media (max-width: 640px) { .sa-banner-stats { grid-template-columns: repeat(2,1fr); } }
    .sa-banner-stat-label {
      font-size: 0.6rem;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.6);
      margin-bottom: 0.25rem;
      display: block;
    }
    .sa-banner-stat-val {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.75rem;
      font-weight: 800;
      color: #fff;
      line-height: 1;
    }
    .sa-banner-stat-sub { font-size: 0.72rem; color: rgba(255,255,255,0.6); margin-top: 3px; }
    .sa-banner-insight {
      border-top: 1px solid rgba(255,255,255,0.15);
      margin-top: 1.25rem;
      padding-top: 1rem;
      font-size: 0.875rem;
      font-weight: 500;
      color: rgba(255,255,255,0.85);
    }

    /* ── Rating Legend ───────────────────────────────────────── */
    .sa-legend-pill {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.375rem 0.875rem;
      border-radius: 99px;
      font-size: 0.72rem;
      font-weight: 700;
    }
    .sa-legend-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }

    /* ── Sub Item Cards ───────────────────────────────────────── */
    .sa-sub-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.25rem 1.375rem;
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sa-sub-card:hover { transform: translateY(-2px); box-shadow: 0 8px 28px rgba(0,0,0,0.12); }
    .sa-rating-badge {
      font-size: 0.625rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      padding: 0.175rem 0.5rem;
      border-radius: 99px;
      flex-shrink: 0;
    }
    .sa-cpu-val {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 800;
      font-size: 1.125rem;
    }
    .sa-crosslink {
      font-size: 0.7rem;
      font-weight: 600;
      color: #7C3AED;
      background: rgba(124,58,237,0.08);
      border: 1px solid rgba(124,58,237,0.18);
      border-radius: 99px;
      padding: 0.1rem 0.5rem;
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .sa-crosslink:hover { background: rgba(124,58,237,0.16); border-color: rgba(124,58,237,0.4); }

    /* ── Usage controls ──────────────────────────────────────── */
    .sa-usage-row {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      border-top: 1px solid var(--color-border);
      padding-top: 0.75rem;
      margin-top: 0.875rem;
    }
    .sa-usage-label { font-size: 0.72rem; font-weight: 600; color: var(--color-text-muted); flex-shrink: 0; }
    .sa-usage-controls { display: flex; align-items: center; gap: 0.5rem; }
    .sa-adj-btn {
      width: 1.75rem;
      height: 1.75rem;
      border-radius: 0.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.9rem;
      font-weight: 700;
      border: 1.5px solid var(--color-border);
      background: var(--color-bg-secondary);
      color: var(--color-text-primary);
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .sa-adj-btn:hover { border-color: rgba(124,58,237,0.4); color: #7C3AED; background: rgba(124,58,237,0.08); }
    .sa-usage-input {
      width: 4.5rem;
      padding: 0.3rem 0.5rem;
      border-radius: 0.5rem;
      border: 1.5px solid var(--color-border);
      background: var(--color-bg-secondary);
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.875rem;
      font-weight: 700;
      text-align: center;
      color: var(--color-text-primary);
      outline: none;
      transition: border-color 0.18s ease;
    }
    .sa-usage-input:focus { border-color: rgba(124,58,237,0.45); }
    .sa-cpu-inline { font-size: 0.72rem; color: var(--color-text-muted); flex-shrink: 0; font-family: 'JetBrains Mono', monospace; font-weight: 600; }

    /* ── Cancel candidates ───────────────────────────────────── */
    .sa-cancel-card {
      border-radius: 1.25rem;
      overflow: hidden;
      border: 1.5px solid rgba(255,92,92,0.25);
      background: rgba(255,92,92,0.04);
    }
    .sa-cancel-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.875rem 1.125rem;
      border-bottom: 1px solid rgba(255,92,92,0.1);
    }
    .sa-cancel-row:last-child { border-bottom: none; }
    .sa-cancel-savings { font-size: 0.72rem; color: var(--color-text-muted); margin-top: 0.375rem; }

    /* ── Comparison card ─────────────────────────────────────── */
    .sa-compare-card {
      background: linear-gradient(135deg, rgba(99,102,241,0.07), rgba(99,102,241,0.02));
      border: 1px solid rgba(99,102,241,0.2);
      border-radius: 1.25rem;
      padding: 1.375rem 1.5rem;
    }
    .sa-compare-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      padding: 0.375rem 0;
    }
    .sa-compare-row + .sa-compare-row { border-top: 1px solid var(--color-border); }
    .sa-compare-val { font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.875rem; }
    .sa-compare-title {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.875rem;
    }
    .sa-compare-title-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #6366f1;
      box-shadow: 0 0 6px rgba(99,102,241,0.5);
    }
    .sa-compare-title-label {
      font-size: 0.625rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #7C3AED;">Value Audit</span>
          <h1 class="ft-page-title">Subscription Cost-Per-Use</h1>
          <p style="font-size: 0.8125rem; color: var(--color-text-muted); margin-top: 0.2rem;">Measure whether your subscriptions are actually earning their keep.</p>
        </div>
      </div>

      @if (loading()) {
        <div class="ft-card" style="text-align: center; padding: 2.5rem;">
          <div class="shimmer mx-auto mb-3 rounded-xl" style="width:180px;height:20px;"></div>
          <div class="shimmer mx-auto rounded-xl" style="width:120px;height:16px;"></div>
        </div>
      }

      @if (!loading() && subs().length === 0) {
        <div class="ft-card" style="text-align: center; padding: 4rem 2rem;">
          <div style="font-size: 3rem; margin-bottom: 1rem;">📭</div>
          <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:0.5rem;">No active subscriptions found</h3>
          <p style="font-size: 0.875rem; color: var(--color-text-muted);">Add some subscriptions first, then come back for your audit.</p>
        </div>
      }

      @if (!loading() && subs().length > 0) {

        <!-- Deep violet banner -->
        <div class="sa-banner-wrap">
          <div class="sa-banner-bg">
            <div class="sa-banner-texture"></div>
            <div class="sa-banner-ring sa-ring-1"></div>
            <div class="sa-banner-ring sa-ring-2"></div>
            <div class="sa-banner-ring sa-ring-3"></div>
          </div>
          <div class="sa-banner-content">
            <div class="sa-banner-stats">
              <div>
                <span class="sa-banner-stat-label">Monthly Cost</span>
                <div class="sa-banner-stat-val">{{ totalMonthlyCost() | currencyFormat }}</div>
              </div>
              <div>
                <span class="sa-banner-stat-label">Active Subs</span>
                <div class="sa-banner-stat-val">{{ subs().length }}</div>
              </div>
              <div>
                <span class="sa-banner-stat-label">Poor Value</span>
                <div class="sa-banner-stat-val" style="color: #fca5a5;">{{ poorCount() }}</div>
                <div class="sa-banner-stat-sub">of {{ subs().length }} subs</div>
              </div>
              <div>
                <span class="sa-banner-stat-label">Excellent</span>
                <div class="sa-banner-stat-val" style="color: #86efac;">{{ excellentCount() }}</div>
                <div class="sa-banner-stat-sub">of {{ subs().length }} subs</div>
              </div>
            </div>
            <div class="sa-banner-insight">
              @if (poorCount() > 0) {
                ⚠️ {{ poorCount() }} of your {{ subs().length }} subscriptions are poor value. Consider cancelling them.
              } @else if (excellentCount() === subs().length) {
                🎉 All your subscriptions are delivering excellent value. Keep it up!
              } @else {
                💡 Enter your usage below to see which subscriptions are worth keeping.
              }
            </div>
          </div>
        </div>

        <!-- Rating legend -->
        <div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">
          @for (r of ratingKeys; track r) {
            <div class="sa-legend-pill" [style.background]="RATING_META[r].bg" [style.color]="RATING_META[r].color">
              <span class="sa-legend-dot" [style.background]="RATING_META[r].color"></span>
              {{ RATING_META[r].label }} — {{ RATING_META[r].desc }}
            </div>
          }
        </div>

        <!-- Subscription items -->
        <div style="display: flex; flex-direction: column; gap: 0.75rem;">
          @for (item of sortedSubs(); track item.sub._id) {
            <div class="sa-sub-card" [style.border-color]="RATING_META[item.rating].color + '30'">
              <div style="display: flex; align-items: flex-start; gap: 1rem;">
                <div style="flex: 1; min-width: 0;">
                  <div style="display: flex; align-items: center; gap: 0.625rem; flex-wrap: wrap;">
                    <h3 style="font-size: 0.9375rem; font-weight: 700; color: var(--color-text-primary);">{{ item.sub.name }}</h3>
                    <span class="sa-rating-badge" [style.background]="RATING_META[item.rating].bg" [style.color]="RATING_META[item.rating].color">
                      {{ RATING_META[item.rating].label }}
                    </span>
                  </div>
                  <div style="display: flex; align-items: center; gap: 0.75rem; margin-top: 0.25rem; flex-wrap: wrap;">
                    <span style="font-size: 0.72rem; color: var(--color-text-muted);">{{ item.monthlyCost | currencyFormat }}/mo</span>
                    <span style="font-size: 0.72rem; color: var(--color-text-muted);">{{ item.sub.billingCycle | titlecase }} billing</span>
                    @if (item.sub.nextBillingDate) {
                      <span style="font-size: 0.72rem; color: var(--color-text-muted);">Next: {{ item.sub.nextBillingDate | date:'d MMM' }}</span>
                    }
                    <button class="sa-crosslink" (click)="openInSubscriptions(item.sub)" ftTip="Open this subscription in the Subscriptions workspace">
                      ↗ Subscription
                    </button>
                  </div>
                </div>

                <div style="text-align: right; flex-shrink: 0;">
                  @if (item.usesPerMonth > 0) {
                    <div class="sa-cpu-val" [style.color]="RATING_META[item.rating].color">
                      {{ item.costPerUse | currencyFormat }}/use
                    </div>
                    <div style="font-size: 0.72rem; color: var(--color-text-muted);">{{ item.usesPerMonth }}× per month</div>
                  } @else {
                    <div style="font-size: 0.8rem; font-weight: 600; color: var(--color-text-muted);">No usage entered</div>
                  }
                </div>
              </div>

              <!-- Usage input row -->
              <div class="sa-usage-row">
                <span class="sa-usage-label">Times used per month</span>
                <div class="sa-usage-controls">
                  <button class="sa-adj-btn" (click)="adjustUsage(item.sub._id, -1)">−</button>
                  <input
                    class="sa-usage-input"
                    [ngModel]="item.usesPerMonth"
                    (ngModelChange)="setUsage(item.sub._id, $event)"
                    type="number" min="0" max="999"
                  />
                  <button class="sa-adj-btn" (click)="adjustUsage(item.sub._id, 1)">+</button>
                </div>
                @if (item.usesPerMonth > 0) {
                  <span class="sa-cpu-inline">= {{ (item.monthlyCost / item.usesPerMonth) | currencyFormat }}/use</span>
                }
              </div>
            </div>
          }
        </div>

        <!-- Cancel candidates -->
        @if (cancelCandidates().length > 0) {
          <div>
            <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:0.75rem;">
              🗑️ Cancel Candidates
              <span style="display: inline-flex; align-items: center; font-size: 0.7rem; font-weight: 700; padding: 0.125rem 0.5rem; border-radius: 99px; background: rgba(255,92,92,0.12); color: #FF5C5C; margin-left: 0.5rem;">{{ cancelCandidates().length }}</span>
            </h2>
            <div class="sa-cancel-card">
              @for (item of cancelCandidates(); track item.sub._id) {
                <div class="sa-cancel-row">
                  <div>
                    <p style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);">{{ item.sub.name }}</p>
                    <p style="font-size: 0.72rem; margin-top: 2px; color: #FF5C5C;">
                      {{ item.usesPerMonth === 0 ? 'Never used this month' : ('₹' + (item.costPerUse | number:'1.0-0') + '/use — very poor value') }}
                    </p>
                  </div>
                  <div style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:0.875rem;color:#FF5C5C;flex-shrink:0;">
                    {{ item.monthlyCost | currencyFormat }}/mo
                  </div>
                </div>
              }
            </div>
            <p class="sa-cancel-savings">
              Cancelling these could save you {{ cancelSavings() | currencyFormat }}/month ({{ (cancelSavings() * 12) | currencyFormat }}/year).
            </p>
          </div>
        }

        <!-- Value perspective comparison -->
        <div class="sa-compare-card">
          <div class="sa-compare-title">
            <span class="sa-compare-title-dot"></span>
            <span class="sa-compare-title-label">💡 Value Perspective</span>
          </div>
          <div>
            @for (comp of COMPARISONS; track comp.label) {
              <div class="sa-compare-row">
                <div style="display: flex; align-items: center; gap: 0.625rem;">
                  <span style="font-size: 1.125rem;">{{ comp.icon }}</span>
                  <span style="font-size: 0.8125rem; color: var(--color-text-secondary);">{{ comp.label }}</span>
                </div>
                <span class="sa-compare-val" [style.color]="comp.costPerHr < 100 ? '#10b981' : '#f97316'">
                  ₹{{ comp.costPerHr }}/hr
                </span>
              </div>
            }
          </div>
          <p style="margin-top: 1rem; font-size: 0.72rem; font-style: italic; color: var(--color-text-muted);">
            Netflix at ~₹19/hr vs a movie ticket at ~₹250/hr — streaming clearly wins on cost-per-entertainment-hour.
          </p>
        </div>

      }

    </div>
  `,
})
export class SubauditComponent implements OnInit, OnDestroy {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toast               = inject(ToastService);
  private readonly userState           = inject(UserStateService);
  private readonly router              = inject(Router);

  private persistTimer: ReturnType<typeof setTimeout> | null = null;

  readonly RATING_META = RATING_META;
  readonly ratingKeys  = Object.keys(RATING_META) as ValueRating[];

  readonly COMPARISONS = [
    { icon: '🎬', label: 'Netflix (₹649/mo, ~35hrs/mo)',  costPerHr: 19 },
    { icon: '🎵', label: 'Spotify (₹119/mo, ~40hrs/mo)',  costPerHr: 3 },
    { icon: '🎟️', label: 'Movie ticket (₹250, 2.5hrs)',   costPerHr: 100 },
    { icon: '☕', label: 'Café coffee (₹180, 30min)',     costPerHr: 360 },
    { icon: '📚', label: 'Book (₹300, ~8hrs)',            costPerHr: 38 },
  ];

  readonly subs    = signal<Subscription[]>([]);
  readonly loading = signal(true);
  readonly usage   = signal<Record<string, number>>({});

  readonly sortedSubs = computed((): SubWithUsage[] => {
    const usageMap = this.usage();
    return this.subs()
      .map(sub => {
        const monthlyCost = toMonthlyCost(sub);
        const uses        = usageMap[sub._id] ?? 0;
        const costPerUse  = uses > 0 ? monthlyCost / uses : Infinity;
        const rating      = getRating(costPerUse, uses);
        return { sub, monthlyCost, usesPerMonth: uses, costPerUse: uses > 0 ? costPerUse : 0, rating };
      })
      .sort((a, b) => {
        if (a.usesPerMonth === 0 && b.usesPerMonth === 0) return 0;
        if (a.usesPerMonth === 0) return 1;
        if (b.usesPerMonth === 0) return -1;
        return b.costPerUse - a.costPerUse;
      });
  });

  readonly totalMonthlyCost = computed(() =>
    this.subs().reduce((s, sub) => s + toMonthlyCost(sub), 0)
  );

  readonly poorCount = computed(() =>
    this.sortedSubs().filter(i => i.rating === 'poor').length
  );

  readonly excellentCount = computed(() =>
    this.sortedSubs().filter(i => i.rating === 'excellent').length
  );

  readonly cancelCandidates = computed(() =>
    this.sortedSubs().filter(i => i.usesPerMonth === 0 || i.costPerUse > 500)
  );

  readonly cancelSavings = computed(() =>
    this.cancelCandidates().reduce((s, i) => s + i.monthlyCost, 0)
  );

  ngOnInit(): void {
    this.loadUsage();
    this.subscriptionService.getSubscriptions().subscribe({
      next: (all) => {
        this.subs.set(all.filter(s => s.isActive));
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.toast.error('Could not load subscriptions.');
      },
    });
  }

  setUsage(subId: string, value: number | string): void {
    const parsed = Math.max(0, Math.floor(Number(value) || 0));
    this.usage.update(u => ({ ...u, [subId]: parsed }));
    this.persistUsage();
  }

  adjustUsage(subId: string, delta: number): void {
    const current = this.usage()[subId] ?? 0;
    this.setUsage(subId, Math.max(0, current + delta));
  }

  /** Cross-link: open this subscription pre-filtered in the Subscriptions list. */
  openInSubscriptions(sub: Subscription): void {
    this.router.navigate(['/subscriptions'], { queryParams: { q: sub.name } });
  }

  /** Debounce rapid +/- and keystroke edits into a single backend write. */
  private persistUsage(): void {
    if (this.persistTimer) clearTimeout(this.persistTimer);
    this.persistTimer = setTimeout(() => this.flushUsage(), 600);
  }

  private flushUsage(): void {
    this.persistTimer = null;
    this.userState.save(USAGE_KEY, this.usage()).subscribe({
      error: () => this.toast.error('Could not save usage — please retry.'),
    });
  }

  private loadUsage(): void {
    this.userState.get<Record<string, number>>(USAGE_KEY).subscribe({
      next: (map) => { if (map) this.usage.set(map); },
      error: () => { /* first-run / offline: keep empty map */ },
    });
  }

  ngOnDestroy(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.flushUsage();
    }
  }
}

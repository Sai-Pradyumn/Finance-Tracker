import {
  Component, OnInit, signal, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of, map, Observable } from 'rxjs';
import { ExpenseService } from '../expenses/services/expense.service';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { SubscriptionService } from '../subscriptions/services/subscription.service';
import { BudgetService } from '../budgets/services/budget.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { Expense, BudgetStatus, Subscription, DashboardAnalytics, ListResult, getCategoryById } from '../../shared/types/index';
import { BannerHeroComponent, BannerKpi } from '../../shared/components/banner-hero/banner-hero.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'date' };
const DRILL_SORTS = [{ value: 'date', label: 'Date' }, { value: 'amount', label: 'Amount' }];
const TXN_SORTS = [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }];

type FinancialState = 'stable' | 'pressure' | 'overspending';

interface BlindSpot {
  icon: string;
  title: string;
  description: string;
  amount: number;
  severity: 'low' | 'medium' | 'high';
}

interface PressureItem {
  name: string;
  amount: number;
  daysLeft: number;
  icon: string;
}

interface RecoverySuggestion {
  icon: string;
  title: string;
  description: string;
  potentialSaving: number;
}

interface FrictionCategory {
  name: string;
  amount: number;
  frictionScore: number;
  label: string;
  color: string;
}

const HIGH_FRICTION_CATEGORIES = new Set([
  'emi', 'rent', 'utilities', 'internet', 'subscriptions',
]);
const LOW_VALUE_CATEGORIES = new Set([
  'food_delivery', 'coffee', 'entertainment', 'shopping', 'dining_out',
]);

const CAT_ICONS: Record<string, string> = {
  food_dining: '🍽️', food_delivery: '🛵', groceries: '🛒', dining_out: '🍽️',
  coffee: '☕', transport: '🚗', cab: '🚕', fuel: '⛽', entertainment: '🎬',
  streaming: '📺', shopping: '📦', clothing: '👗', health: '🏥', gym: '🏋️',
  rent: '🏠', utilities: '⚡', internet: '📶', subscriptions: '📱', emi: '💳',
  other: '💰',
};

@Component({
  selector: 'app-pulse',
  standalone: true,
  imports: [CommonModule, RouterLink, BannerHeroComponent, ProgressBarComponent, ClickableDirective],
  styles: [`
    .pu-eyebrow { font-size: 0.75rem; font-weight: 700; color: rgba(255,255,255,0.7); letter-spacing: 0.07em; text-transform: uppercase; margin-bottom: 0.375rem; }
    .pu-state-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 2rem; letter-spacing: -0.03em; color: #fff; line-height: 1.15; }
    .pu-state-sub { font-size: 0.9375rem; color: rgba(255,255,255,0.8); margin-top: 0.375rem; max-width: 480px; }
    .pu-state-indicator { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.75rem; }
    .pu-pulse-dot { width: 10px; height: 10px; border-radius: 50%; animation: puPulse 2s ease-in-out infinite; }
    @keyframes puPulse { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.6; transform: scale(1.3); } }
    .pu-tag { padding: 0.375rem 0.75rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 600; color: rgba(255,255,255,0.9); background: rgba(255,255,255,0.15); backdrop-filter: blur(4px); }
    .pu-tags { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1rem; }

    /* Metric cards */
    .pu-metric-card {
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: 1rem; padding: 1.25rem;
      transition: transform 220ms cubic-bezier(0.34,1.56,0.64,1), box-shadow 200ms ease;
    }
    .pu-metric-card:hover { transform: translateY(-3px); box-shadow: 0 10px 28px rgba(0,0,0,0.1); }
    .pu-metric-lbl { font-size: 0.6875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-text-muted); margin-bottom: 0.5rem; }
    .pu-metric-val { font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 800; letter-spacing: -0.03em; }
    .pu-metric-note { font-size: 0.75rem; margin-top: 0.25rem; color: var(--color-text-muted); }
    .pu-tag-pill { font-size: 0.75rem; font-weight: 600; padding: 0.25rem 0.5rem; border-radius: 0.5rem; }

    /* Cards */
    .pu-card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 1rem; padding: 1.25rem 1.5rem; }
    .pu-section-lbl { display: flex; align-items: center; gap: 0.5rem; }
    .pu-dot { width: 7px; height: 7px; border-radius: 50%; background: #8B5CF6; box-shadow: 0 0 6px rgba(139,92,246,0.5); flex-shrink: 0; }
    .pu-section-title { font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary); }

    /* Recovery card */
    .pu-recovery { border-radius: 1rem; padding: 1.25rem; background: linear-gradient(135deg, rgba(255,92,92,0.08), rgba(255,92,92,0.04)); border: 1.5px solid rgba(255,92,92,0.25); }
    .pu-recovery-item { display: flex; align-items: flex-start; gap: 0.75rem; padding: 0.75rem; border-radius: 0.875rem; background: var(--color-surface); border: 1px solid var(--color-border); transition: box-shadow 200ms; }
    .pu-recovery-item:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.08); }

    /* Pressure rows */
    .pu-pressure-row { display: flex; align-items: center; gap: 0.75rem; padding: 0.375rem 0; }
    .pu-pressure-icon { width: 2rem; height: 2rem; border-radius: 0.5rem; display: flex; align-items: center; justify-content: center; font-size: 1rem; background: var(--color-bg); flex-shrink: 0; }

    /* Quick action cards */
    .pu-action-card {
      display: flex; flex-direction: column; align-items: center; gap: 0.5rem;
      text-align: center; text-decoration: none;
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: 1rem; padding: 1.125rem;
      transition: transform 220ms cubic-bezier(0.34,1.56,0.64,1), border-color 200ms, box-shadow 200ms;
    }
    .pu-action-card:hover { transform: translateY(-3px); box-shadow: 0 8px 20px rgba(0,0,0,0.08); }
    .pu-action-icon { font-size: 1.5rem; transition: transform 220ms cubic-bezier(0.34,1.56,0.64,1); }
    .pu-action-card:hover .pu-action-icon { transform: scale(1.15); }
    .pu-action-lbl { font-size: 0.75rem; font-weight: 600; color: var(--color-text-primary); }

    .pu-friction-row { border-radius: 0.625rem; padding: 0.4rem 0.5rem; margin: 0 -0.5rem; cursor: pointer; transition: background 150ms; }
    .pu-friction-row:hover { background: var(--color-bg); }
    .pu-friction-row:focus-visible { outline: 2px solid #8B5CF6; outline-offset: 1px; }
  `],
  template: `
    <div class="ft-page stagger">

      @if (loading()) {
        <div class="space-y-4">
          @for (i of [1,2,3]; track i) { <div class="ft-card h-28 shimmer"></div> }
        </div>
      } @else {

        <!-- ══ STATE BANNER ══ -->
        <app-banner-hero [gradient]="stateBg()" [hasCustomLeft]="true">
          <ng-container bannerLeft>
            <div class="pu-eyebrow">Intelligence · Financial Pulse</div>
            <div class="pu-state-indicator">
              <div class="pu-pulse-dot" [style.background]="stateAccent()"></div>
              <span style="font-size:0.75rem;font-weight:700;color:rgba(255,255,255,0.7);text-transform:uppercase;letter-spacing:0.07em;">Financial State</span>
            </div>
            <h1 class="pu-state-title">{{ stateLabel() }}</h1>
            <p class="pu-state-sub">{{ stateDescription() }}</p>
            <div class="pu-tags">
              @for (tag of stateFocusTags(); track tag) {
                <span class="pu-tag">{{ tag }}</span>
              }
            </div>
          </ng-container>
          <ng-container bannerRight>
            <div style="font-size:3.5rem;line-height:1;">{{ stateEmoji() }}</div>
          </ng-container>
        </app-banner-hero>

        <!-- ══ METRICS ROW ══ -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 stagger">

          <div class="pu-metric-card" ftClickable style="cursor:pointer;"
            (click)="openBurnDrill()" aria-label="View money-burn transactions">
            <div class="pu-metric-lbl">Money Burn Speed →</div>
            <div class="pu-metric-val" [style.color]="velocityColor()">₹{{ dailyBurnRate() | number:'1.0-0' }}/day</div>
            <div style="font-size:0.75rem;font-weight:600;margin-top:0.25rem;" [style.color]="velocityColor()">{{ velocityLabel() }}</div>
            <div class="pu-metric-note">At this rate: ₹{{ projectedMonthly() | number:'1.0-0' }} this month</div>
            <app-progress-bar class="mt-2" [percentage]="velocityPct()" [color]="velocityColor()" [showLabel]="false"></app-progress-bar>
          </div>

          <div class="pu-metric-card">
            <div class="pu-metric-lbl">Financial Momentum</div>
            <div class="pu-metric-val" [style.color]="momentumColor()">{{ momentumIcon() }} {{ momentumLabel() }}</div>
            <div class="pu-metric-note">{{ momentumDescription() }}</div>
            <div style="display:flex;align-items:center;gap:0.5rem;margin-top:0.75rem;">
              <div class="pu-tag-pill" [style.background]="momentumColor() + '18'" [style.color]="momentumColor()">
                Last 7d: ₹{{ last7DaysTotal() | number:'1.0-0' }}
              </div>
              <div class="pu-tag-pill" style="background:var(--color-bg);color:var(--color-text-muted);">
                Prev: ₹{{ prev7DaysTotal() | number:'1.0-0' }}
              </div>
            </div>
          </div>

          <div class="pu-metric-card">
            <div class="pu-metric-lbl">Safe Runway</div>
            <div class="pu-metric-val" [style.color]="runwayColor()">{{ safeRunway() }} days</div>
            <div style="font-size:0.75rem;font-weight:600;margin-top:0.25rem;" [style.color]="runwayColor()">{{ runwayLabel() }}</div>
            <div class="pu-metric-note">Before budgets exhaust at current burn</div>
            <div style="display:flex;gap:3px;margin-top:0.5rem;">
              @for (i of runwayDots(); track i.index) {
                <div style="flex:1;height:6px;border-radius:9999px;transition:all 500ms;"
                  [style.background]="i.filled ? runwayColor() : 'var(--color-border)'">
                </div>
              }
            </div>
          </div>

        </div>

        <!-- ══ RECOVERY MODE ══ -->
        @if (financialState() === 'overspending') {
          <div class="pu-recovery">
            <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:1rem;">
              <span style="font-size:1.125rem;">🔴</span>
              <div class="pu-section-lbl">
                <div class="pu-dot" style="background:#FF5C5C;box-shadow:0 0 6px rgba(255,92,92,0.5);"></div>
                <span class="pu-section-title">Recovery Mode — Suggested Actions</span>
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              @for (r of recoverySuggestions(); track r.title) {
                <div class="pu-recovery-item">
                  <span style="font-size:1.25rem;flex-shrink:0;">{{ r.icon }}</span>
                  <div style="flex:1;min-width:0;">
                    <div style="font-size:0.875rem;font-weight:600;color:var(--color-text-primary);">{{ r.title }}</div>
                    <div style="font-size:0.75rem;margin-top:2px;color:var(--color-text-muted);">{{ r.description }}</div>
                    @if (r.potentialSaving > 0) {
                      <div style="font-size:0.75rem;font-weight:700;margin-top:0.25rem;color:#10b981;">Save ~₹{{ r.potentialSaving | number:'1.0-0' }}</div>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ══ PRESSURE FORECAST ══ -->
        @if (pressureItems().length > 0) {
          <div class="pu-card">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1rem;">
              <div class="pu-section-lbl">
                <span style="font-size:1.125rem;">🌦️</span>
                <div class="pu-dot"></div>
                <span class="pu-section-title">Financial Weather — Next 14 Days</span>
              </div>
              <div style="padding:0.25rem 0.75rem;border-radius:0.75rem;font-size:0.75rem;font-weight:700;"
                [style.background]="pressureLevel() === 'high' ? 'rgba(255,92,92,0.12)' : pressureLevel() === 'medium' ? 'rgba(245,158,11,0.12)' : 'rgba(16,185,129,0.12)'"
                [style.color]="pressureLevel() === 'high' ? '#FF5C5C' : pressureLevel() === 'medium' ? '#f59e0b' : '#10b981'">
                {{ pressureLevel() === 'high' ? '⛈ HIGH' : pressureLevel() === 'medium' ? '🌧 MEDIUM' : '☀️ LOW' }} PRESSURE
              </div>
            </div>

            <div class="space-y-2">
              @for (item of pressureItems(); track item.name) {
                <div class="pu-pressure-row">
                  <div class="pu-pressure-icon">{{ item.icon }}</div>
                  <div style="flex:1;min-width:0;">
                    <div style="font-size:0.875rem;font-weight:500;color:var(--color-text-primary);">{{ item.name }}</div>
                    <div style="font-size:0.75rem;" [style.color]="item.daysLeft <= 3 ? '#FF5C5C' : 'var(--color-text-muted)'">
                      {{ item.daysLeft === 0 ? 'Due today' : item.daysLeft === 1 ? 'Tomorrow' : 'In ' + item.daysLeft + ' days' }}
                    </div>
                  </div>
                  <div class="hidden sm:flex items-center gap-1 flex-1 max-w-32">
                    <div style="flex:1;height:2px;border-radius:9999px;background:var(--color-border);">
                      <div style="height:100%;border-radius:9999px;transition:all 700ms;"
                        [style.width]="((14 - item.daysLeft) / 14 * 100) + '%'"
                        [style.background]="item.daysLeft <= 3 ? '#FF5C5C' : '#f59e0b'">
                      </div>
                    </div>
                  </div>
                  <div style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:700;flex-shrink:0;"
                    [style.color]="item.daysLeft <= 3 ? '#FF5C5C' : 'var(--color-text-primary)'">
                    ₹{{ item.amount | number:'1.0-0' }}
                  </div>
                </div>
              }
            </div>

            <div style="margin-top:1rem;padding-top:1rem;display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--color-border);">
              <span style="font-size:0.75rem;color:var(--color-text-muted);">Total upcoming</span>
              <span style="font-size:0.875rem;font-weight:700;font-family:'JetBrains Mono',monospace;color:var(--color-text-primary);">
                ₹{{ totalUpcoming() | number:'1.0-0' }}
                <span style="font-size:0.75rem;font-weight:400;color:var(--color-text-muted);">= {{ totalUpcomingDays() }} days of spending</span>
              </span>
            </div>
          </div>
        }

        <!-- ══ FRICTION SCORING ══ -->
        @if (frictionCategories().length > 0) {
          <div class="pu-card">
            <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.5rem;">
              <span style="font-size:1.125rem;">⚡</span>
              <div class="pu-section-lbl">
                <div class="pu-dot"></div>
                <span class="pu-section-title">Financial Friction Analysis</span>
              </div>
            </div>
            <p style="font-size:0.75rem;color:var(--color-text-muted);margin-bottom:1rem;">
              High-friction spending creates stress and instability. Low-friction spending creates growth.
            </p>
            <div class="space-y-3">
              @for (cat of frictionCategories(); track cat.name) {
                <div class="pu-friction-row" ftClickable
                  (click)="openCategoryDrill(cat.name)" [attr.aria-label]="'View ' + cat.name.replace('_', ' ') + ' transactions'">
                  <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
                    <div style="display:flex;align-items:center;gap:0.5rem;">
                      <span style="font-size:0.875rem;">{{ catIcon(cat.name) }}</span>
                      <span style="font-size:0.875rem;font-weight:500;color:var(--color-text-secondary);text-transform:capitalize;">{{ cat.name.replace('_', ' ') }}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:0.5rem;">
                      <span style="font-size:0.625rem;font-weight:700;padding:0.125rem 0.5rem;border-radius:9999px;"
                        [style.background]="cat.color + '18'" [style.color]="cat.color">{{ cat.label }}</span>
                      <span style="font-size:0.75rem;font-family:'JetBrains Mono',monospace;color:var(--color-text-muted);">₹{{ cat.amount | number:'1.0-0' }}</span>
                    </div>
                  </div>
                  <app-progress-bar [percentage]="cat.frictionScore" [color]="cat.color" [showLabel]="false"></app-progress-bar>
                </div>
              }
            </div>
          </div>
        }

        <!-- ══ FINANCIAL BLINDSPOTS ══ -->
        @if (blindSpots().length > 0) {
          <div class="pu-card">
            <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.25rem;">
              <span style="font-size:1.125rem;">🔍</span>
              <div class="pu-section-lbl">
                <div class="pu-dot"></div>
                <span class="pu-section-title">Financial Blindspots</span>
              </div>
            </div>
            <p style="font-size:0.75rem;color:var(--color-text-muted);margin-bottom:1rem;">Patterns you might not have noticed</p>

            <div class="space-y-3">
              @for (spot of blindSpots(); track spot.title) {
                <div style="display:flex;align-items:flex-start;gap:0.75rem;padding:0.75rem;border-radius:0.875rem;position:relative;"
                  [style.background]="spot.severity === 'high' ? 'rgba(255,92,92,0.06)' : spot.severity === 'medium' ? 'rgba(245,158,11,0.06)' : 'var(--color-bg)'"
                  [style.border]="'1px solid ' + (spot.severity === 'high' ? 'rgba(255,92,92,0.2)' : spot.severity === 'medium' ? 'rgba(245,158,11,0.2)' : 'var(--color-border)')">
                  <span style="font-size:1.25rem;flex-shrink:0;">{{ spot.icon }}</span>
                  <div style="flex:1;min-width:0;">
                    <div style="font-size:0.875rem;font-weight:600;color:var(--color-text-primary);">{{ spot.title }}</div>
                    <div style="font-size:0.75rem;margin-top:2px;color:var(--color-text-muted);">{{ spot.description }}</div>
                    @if (spot.amount > 0) {
                      <div style="font-size:0.75rem;font-weight:700;margin-top:0.25rem;"
                        [style.color]="spot.severity === 'high' ? '#FF5C5C' : '#f59e0b'">
                        ₹{{ spot.amount | number:'1.0-0' }} involved
                      </div>
                    }
                  </div>
                  <div style="width:8px;height:8px;border-radius:50%;margin-top:4px;flex-shrink:0;"
                    [style.background]="spot.severity === 'high' ? '#FF5C5C' : spot.severity === 'medium' ? '#f59e0b' : '#10b981'">
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ══ QUICK ACTIONS ══ -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <a routerLink="/afford" class="pu-action-card" style="--hover-color:#FF5C5C;">
            <div class="pu-action-icon">🤔</div>
            <span class="pu-action-lbl">Can I Afford This?</span>
          </a>
          <a routerLink="/focus" class="pu-action-card">
            <div class="pu-action-icon">🧘</div>
            <span class="pu-action-lbl">Focus Session</span>
          </a>
          <a routerLink="/behavioral" class="pu-action-card">
            <div class="pu-action-icon">🧠</div>
            <span class="pu-action-lbl">Behavioral</span>
          </a>
          <a routerLink="/simulator" class="pu-action-card">
            <div class="pu-action-icon">🔮</div>
            <span class="pu-action-lbl">Simulator</span>
          </a>
        </div>

      }
    </div>
  `,
})
export class PulseComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly budgetService = inject(BudgetService);
  private readonly drill = inject(DrillDownService);

  readonly loading = signal(true);
  private readonly _dashboard = signal<DashboardAnalytics | null>(null);
  private readonly _recentExpenses = signal<Expense[]>([]);
  private readonly _prevExpenses = signal<Expense[]>([]);
  private readonly _upcomingBills = signal<Subscription[]>([]);
  private readonly _budgets = signal<BudgetStatus[]>([]);

  last7DaysTotal = computed(() => {
    const now = Date.now();
    const cutoff = now - 7 * 86400000;
    return this._recentExpenses()
      .filter(e => new Date(e.transactionDate).getTime() >= cutoff)
      .reduce((s, e) => s + e.amount, 0);
  });

  prev7DaysTotal = computed(() =>
    this._prevExpenses().reduce((s, e) => s + e.amount, 0)
  );

  dailyBurnRate = computed(() => Math.round(this.last7DaysTotal() / 7));
  projectedMonthly = computed(() => this.dailyBurnRate() * 30);

  velocityPct = computed(() => {
    const d = this._dashboard();
    if (!d || !d.monthlyIncome) return 50;
    const dailyBudget = d.monthlyIncome / 30;
    return Math.min(100, Math.round((this.dailyBurnRate() / dailyBudget) * 100));
  });

  velocityLabel = computed((): string => {
    const pct = this.velocityPct();
    if (pct > 120) return '🔥 Burning Fast';
    if (pct > 85) return '⚡ High Velocity';
    if (pct > 55) return '➡️ Moderate';
    return '🐢 Low Velocity';
  });

  velocityColor = computed((): string => {
    const pct = this.velocityPct();
    if (pct > 120) return '#FF5C5C';
    if (pct > 85) return '#f59e0b';
    if (pct > 55) return '#06b6d4';
    return '#10b981';
  });

  momentumPct = computed(() => {
    const prev = this.prev7DaysTotal();
    if (!prev) return 0;
    return ((this.last7DaysTotal() - prev) / prev) * 100;
  });

  momentumLabel = computed((): string => {
    const pct = this.momentumPct();
    if (pct < -15) return 'Improving';
    if (pct > 15) return 'Slipping';
    return 'Stable';
  });

  momentumIcon = computed((): string => {
    const pct = this.momentumPct();
    if (pct < -15) return '📉';
    if (pct > 15) return '📈';
    return '➡️';
  });

  momentumColor = computed((): string => {
    const pct = this.momentumPct();
    if (pct < -15) return '#10b981';
    if (pct > 15) return '#FF5C5C';
    return '#06b6d4';
  });

  momentumDescription = computed((): string => {
    const pct = Math.abs(this.momentumPct());
    const dir = this.momentumPct() < 0 ? 'down' : 'up';
    return `Spending ${dir} ${pct.toFixed(0)}% vs last 7 days`;
  });

  safeRunway = computed(() => {
    const d = this._dashboard();
    const burn = this.dailyBurnRate();
    if (!d || !burn) return 30;
    const upcoming = this._upcomingBills()
      .filter(s => {
        const due = new Date(s.nextBillingDate);
        const now = new Date();
        return (due.getTime() - now.getTime()) <= 14 * 86400000;
      })
      .reduce((s, sub) => s + sub.amount, 0);
    const available = Math.max(0, d.remainingBudget - upcoming);
    return Math.min(60, Math.max(0, Math.round(available / burn)));
  });

  runwayLabel = computed((): string => {
    const r = this.safeRunway();
    if (r <= 5) return 'Critical — take action now';
    if (r <= 10) return 'Low — watch spending';
    if (r <= 20) return 'Moderate — stay mindful';
    return 'Healthy — keep it up';
  });

  runwayColor = computed((): string => {
    const r = this.safeRunway();
    if (r <= 5) return '#FF5C5C';
    if (r <= 10) return '#f59e0b';
    if (r <= 20) return '#06b6d4';
    return '#10b981';
  });

  runwayDots = computed(() =>
    Array.from({ length: 10 }, (_, i) => ({
      index: i,
      filled: i < Math.ceil(this.safeRunway() / 6),
    }))
  );

  financialState = computed((): FinancialState => {
    const d = this._dashboard();
    if (!d) return 'stable';
    const overBudget = (d.budgetUtilization ?? []).filter(b => b.isOverBudget).length;
    const savingsRate = d.savingsRate ?? 0;
    const velPct = this.velocityPct();
    if (overBudget >= 3 || savingsRate < 0 || velPct > 130) return 'overspending';
    if (overBudget >= 1 || savingsRate < 15 || velPct > 90) return 'pressure';
    return 'stable';
  });

  stateLabel = computed((): string => ({
    stable: 'Financially Stable',
    pressure: 'Under Pressure',
    overspending: 'Overspending',
  })[this.financialState()]);

  stateEmoji = computed((): string => ({
    stable: '✅',
    pressure: '⚠️',
    overspending: '🚨',
  })[this.financialState()]);

  stateDescription = computed((): string => ({
    stable: 'Your finances are in a healthy rhythm. Focus on growing your savings and accelerating goals.',
    pressure: 'Spending is elevated. Stay mindful of daily decisions. Small reductions now create big relief.',
    overspending: 'You are spending faster than income allows. Recovery actions are recommended below.',
  })[this.financialState()]);

  stateFocusTags = computed((): string[] => ({
    stable: ['Grow savings', 'Accelerate goals', 'Invest surplus'],
    pressure: ['Essential spending only', 'Check upcoming bills', 'Reduce velocity'],
    overspending: ['Pause non-essentials', 'Review subscriptions', 'Set daily limit'],
  })[this.financialState()]);

  stateBg = computed((): string => ({
    stable: 'linear-gradient(135deg, #064e3b, #065f46)',
    pressure: 'linear-gradient(135deg, #78350f, #92400e)',
    overspending: 'linear-gradient(135deg, #7f1d1d, #991b1b)',
  })[this.financialState()]);

  stateAccent = computed((): string => ({
    stable: '#34d399',
    pressure: '#fbbf24',
    overspending: '#f87171',
  })[this.financialState()]);

  pressureItems = computed<PressureItem[]>(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return this._upcomingBills()
      .map(s => {
        const due = new Date(s.nextBillingDate);
        const daysLeft = Math.max(0, Math.ceil((due.getTime() - now.getTime()) / 86400000));
        return {
          name: s.name,
          amount: s.amount,
          daysLeft,
          icon: CAT_ICONS[s.categoryId] ?? '📅',
        };
      })
      .filter(p => p.daysLeft <= 14)
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 6);
  });

  totalUpcoming = computed(() => this.pressureItems().reduce((s, p) => s + p.amount, 0));

  totalUpcomingDays = computed(() => {
    const burn = this.dailyBurnRate();
    if (!burn) return 0;
    return Math.round(this.totalUpcoming() / burn);
  });

  pressureLevel = computed((): 'high' | 'medium' | 'low' => {
    const days = this.totalUpcomingDays();
    if (days > 10) return 'high';
    if (days > 5) return 'medium';
    return 'low';
  });

  recoverySuggestions = computed<RecoverySuggestion[]>(() => {
    const d = this._dashboard();
    if (!d) return [];
    const suggestions: RecoverySuggestion[] = [];
    const topCats = d.topCategories ?? [];

    const deliveryCat = topCats.find(c => c.categoryId === 'food_delivery');
    if (deliveryCat && deliveryCat.total > 1000) {
      suggestions.push({
        icon: '🛵',
        title: 'Reduce food delivery by 30%',
        description: 'Cook 2 more meals per week to cut delivery costs.',
        potentialSaving: deliveryCat.total * 0.3,
      });
    }

    const subsBudget = this._budgets().find(b => b.categoryId === 'subscriptions');
    if (subsBudget && subsBudget.isOverBudget) {
      suggestions.push({
        icon: '📱',
        title: 'Audit subscriptions',
        description: 'Pause or cancel one streaming service temporarily.',
        potentialSaving: subsBudget.spentAmount * 0.25,
      });
    }

    const shoppingCat = topCats.find(c => c.categoryId === 'shopping');
    if (shoppingCat && shoppingCat.total > 2000) {
      suggestions.push({
        icon: '🛑',
        title: 'Shopping freeze for 7 days',
        description: 'Delay non-essential purchases by one week.',
        potentialSaving: shoppingCat.total * 0.4,
      });
    }

    suggestions.push({
      icon: '⚡',
      title: 'Set a daily spending cap',
      description: `Aim for under ₹${Math.round(this.dailyBurnRate() * 0.7)} per day this week.`,
      potentialSaving: 0,
    });

    return suggestions.slice(0, 4);
  });

  frictionCategories = computed<FrictionCategory[]>(() => {
    const d = this._dashboard();
    if (!d) return [];
    return (d.topCategories ?? []).slice(0, 6).map(cat => {
      const isHighFriction = HIGH_FRICTION_CATEGORIES.has(cat.categoryId);
      const isLowValue = LOW_VALUE_CATEGORIES.has(cat.categoryId);
      let frictionScore = 40;
      let label = 'Neutral';
      let color = '#06b6d4';
      if (isHighFriction) { frictionScore = 85; label = 'High Friction'; color = '#f59e0b'; }
      else if (isLowValue) { frictionScore = 65; label = 'Dopamine'; color = '#FF5C5C'; }
      else if (cat.categoryId === 'education' || cat.categoryId === 'gym') {
        frictionScore = 15; label = 'Low Friction'; color = '#10b981';
      }
      return {
        name: cat.categoryId,
        amount: cat.total,
        frictionScore,
        label,
        color,
      };
    });
  });

  blindSpots = computed<BlindSpot[]>(() => {
    const expenses = this._recentExpenses();
    const d = this._dashboard();
    if (!d || !expenses.length) return [];
    const spots: BlindSpot[] = [];

    const smallByCategory: Record<string, { count: number; total: number }> = {};
    for (const e of expenses) {
      if (e.amount < 300) {
        if (!smallByCategory[e.categoryId]) smallByCategory[e.categoryId] = { count: 0, total: 0 };
        smallByCategory[e.categoryId].count++;
        smallByCategory[e.categoryId].total += e.amount;
      }
    }
    for (const [cat, data] of Object.entries(smallByCategory)) {
      if (data.count >= 5 && data.total > 500) {
        spots.push({
          icon: CAT_ICONS[cat] ?? '💰',
          title: `${data.count} small ${cat.replace('_', ' ')} spends`,
          description: `Individually small, but adds up to ₹${Math.round(data.total)} unnoticed.`,
          amount: data.total,
          severity: data.total > 2000 ? 'high' : 'medium',
        });
      }
    }

    let weekendTotal = 0, weekdayTotal = 0, weekendDays = 0, weekdayDays = 0;
    const seenDays = new Set<string>();
    for (const e of expenses) {
      const dateObj = new Date(e.transactionDate);
      const ds = dateObj.toDateString();
      const dow = dateObj.getDay();
      const isWeekend = dow === 0 || dow === 6;
      if (!seenDays.has(ds)) {
        seenDays.add(ds);
        if (isWeekend) weekendDays++; else weekdayDays++;
      }
      if (isWeekend) weekendTotal += e.amount; else weekdayTotal += e.amount;
    }
    const weekendAvg = weekendDays > 0 ? weekendTotal / weekendDays : 0;
    const weekdayAvg = weekdayDays > 0 ? weekdayTotal / weekdayDays : 0;
    if (weekendAvg > weekdayAvg * 1.5 && weekendTotal > 1000) {
      spots.push({
        icon: '📅',
        title: 'Weekend spending spike',
        description: `You spend ${((weekendAvg / weekdayAvg - 1) * 100).toFixed(0)}% more per day on weekends.`,
        amount: weekendTotal,
        severity: weekendAvg > weekdayAvg * 2 ? 'high' : 'medium',
      });
    }

    const topCats = d.topCategories ?? [];
    const delivery = topCats.find(c => c.categoryId === 'food_delivery')?.total ?? 0;
    const grocery = topCats.find(c => c.categoryId === 'groceries')?.total ?? 0;
    if (delivery > grocery && delivery > 1500) {
      spots.push({
        icon: '🛵',
        title: 'Delivery > Groceries',
        description: 'You spend more on food delivery than groceries this month.',
        amount: delivery - grocery,
        severity: 'medium',
      });
    }

    const subs = topCats.find(c => c.categoryId === 'subscriptions')?.total ?? 0;
    const streaming = topCats.find(c => c.categoryId === 'streaming')?.total ?? 0;
    const subTotal = subs + streaming;
    if (subTotal > 2000) {
      spots.push({
        icon: '📺',
        title: 'Subscription creep detected',
        description: `₹${Math.round(subTotal)} in subscriptions/streaming — check for unused services.`,
        amount: subTotal,
        severity: subTotal > 4000 ? 'high' : 'low',
      });
    }

    return spots.slice(0, 4);
  });

  catIcon(catId: string): string {
    return CAT_ICONS[catId] ?? '💰';
  }

  // ── Drill-downs: vital signs → the records behind them ──────────────────────
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name, glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });
  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }
  private fetchCategory = (params: Record<string, string | number | boolean | undefined>) =>
    this.expenseService.list(params).pipe(map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary })));

  /** Money Burn Speed → the actual expenses of the trailing 7 days that set it. */
  openBurnDrill(): void {
    const cutoff = Date.now() - 7 * 86400000;
    const rows = this._recentExpenses()
      .filter(e => new Date(e.transactionDate).getTime() >= cutoff)
      .map(this.expenseRow);
    this.drill.open({
      title: 'Last 7 days · spending', subtitle: 'The burn driving your daily rate',
      tone: 'coral', totalLabel: 'Spent (7d)', hasPeriod: false,
      sorts: DRILL_SORTS, defaultSort: 'date', fetch: this.inMemoryFetch(rows),
      emptyText: 'No spending in the last 7 days',
    });
  }

  /** A friction category → every expense in it. */
  openCategoryDrill(categoryId: string): void {
    const name = getCategoryById(categoryId)?.name ?? categoryId.replace('_', ' ');
    this.drill.open({
      title: `${name} · expenses`, subtitle: 'All time',
      tone: 'coral', totalLabel: 'Total spent', hasPeriod: false, initialParams: { categoryId },
      sorts: TXN_SORTS, defaultSort: 'amount', fetch: this.fetchCategory,
      fullView: { route: '/expenses', queryParams: { categoryId } },
      emptyText: 'No expenses in this category',
    });
  }

  ngOnInit(): void {
    const now = new Date();
    const start14 = new Date(now.getTime() - 14 * 86400000).toISOString().split('T')[0];
    const start7prev = new Date(now.getTime() - 14 * 86400000).toISOString().split('T')[0];
    const end7prev = new Date(now.getTime() - 7 * 86400000).toISOString().split('T')[0];

    forkJoin({
      dashboard: this.analyticsService.getDashboard(),
      recent: this.expenseService.getExpenses({ startDate: start14, limit: 300 }),
      prev: this.expenseService.getExpenses({ startDate: start7prev, endDate: end7prev, limit: 300 }),
      bills: this.subscriptionService.getUpcomingRenewals(14),
      budgets: this.budgetService.getBudgetStatus(now.getFullYear(), now.getMonth() + 1),
    }).subscribe({
      next: ({ dashboard, recent, prev, bills, budgets }) => {
        this._dashboard.set(dashboard);
        this._recentExpenses.set(recent.items);
        this._prevExpenses.set(prev.items);
        this._upcomingBills.set(bills);
        this._budgets.set(budgets);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}

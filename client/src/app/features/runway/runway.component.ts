import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { forkJoin, map } from 'rxjs';

import { AnalyticsService } from '../analytics/services/analytics.service';
import { NetworthService, NetworthSummary } from '../networth/networth.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics, Expense, getCategoryById } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

const TXN_SORTS = [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }];

interface RunwayData {
  dashboard: DashboardAnalytics;
  networth: NetworthSummary;
}

interface DrainMonth {
  month: number;
  label: string;
  balance: number;
  pct: number;
}

interface ScenarioCard {
  label: string;
  icon: string;
  months: number;
  color: string;
}

@Component({
  selector: 'app-runway',
  standalone: true,
  imports: [DecimalPipe, CurrencyFormatPipe, ProgressBarComponent],
  styles: [`
    .rw-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; margin-top: 1rem; }
    .rw-link {
      padding: 0.4rem 0.9rem; border-radius: 9999px; border: 1px solid var(--color-border);
      background: var(--color-bg); color: var(--color-text-secondary); font-size: 0.78rem; font-weight: 700;
      cursor: pointer; transition: border-color 150ms, color 150ms, transform 150ms cubic-bezier(0.34,1.56,0.64,1);
    }
    .rw-link:hover { border-color: #FF5C5C; color: #FF5C5C; transform: translateY(-1px); }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Emergency Planning</span>
          <h1 class="ft-page-title">Emergency Runway</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">How long can your savings sustain you if income stops today?</p>
        </div>
      </div>

      @if (isLoading()) {
        <!-- Skeleton -->
        <div class="ft-card" style="text-align:center;">
          <div class="shimmer" style="width:140px; height:140px; border-radius:50%; margin:0 auto 24px;"></div>
          <div class="shimmer" style="width:200px; height:40px; border-radius:8px; margin:0 auto 12px;"></div>
          <div class="shimmer" style="width:140px; height:20px; border-radius:6px; margin:0 auto;"></div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          @for (i of [1,2,3]; track i) {
            <div class="ft-card"><div class="shimmer" style="height:80px; border-radius:8px;"></div></div>
          }
        </div>
      } @else if (error()) {
        <div class="ft-card text-center">
          <div class="text-4xl mb-3">⚠️</div>
          <p style="color: var(--color-text-muted);" class="text-sm">Failed to load runway data.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      } @else {

        <!-- ── Hero: Fuel Gauge ── -->
        <div class="ft-card text-center" style="position:relative; overflow:hidden;">
          <!-- Accent glow -->
          <div style="position:absolute; top:-60px; left:50%; transform:translateX(-50%); width:300px; height:300px; background:radial-gradient(circle, {{ gaugeColor() }}22 0%, transparent 70%); pointer-events:none;"></div>

          <p class="text-xs font-bold uppercase tracking-widest mb-4" style="color: var(--color-text-muted);">Emergency Fund Runway</p>

          <!-- SVG Fuel Gauge (Semicircle) -->
          <div style="display:flex; justify-content:center; margin-bottom:8px;">
            <svg viewBox="0 0 200 110" style="width:220px; height:120px; overflow:visible;">
              <!-- Track -->
              <path
                d="M 10,100 A 90,90 0 0,1 190,100"
                fill="none"
                stroke="var(--color-border)"
                stroke-width="16"
                stroke-linecap="round"
              />
              <!-- Fill arc -->
              <path
                d="M 10,100 A 90,90 0 0,1 190,100"
                fill="none"
                [attr.stroke]="gaugeColor()"
                stroke-width="16"
                stroke-linecap="round"
                [attr.stroke-dasharray]="gaugeDashArray()"
                [attr.stroke-dashoffset]="gaugeDashOffset()"
                style="transition: stroke-dashoffset 1s ease, stroke 0.5s ease;"
              />
              <!-- Tick marks at 1, 3, 6 months -->
              @for (tick of gaugeTicks; track tick.label) {
                <line
                  [attr.x1]="tick.x1" [attr.y1]="tick.y1"
                  [attr.x2]="tick.x2" [attr.y2]="tick.y2"
                  stroke="var(--color-border)" stroke-width="2"
                />
                <text
                  [attr.x]="tick.tx" [attr.y]="tick.ty"
                  text-anchor="middle"
                  style="font-size:9px; fill: var(--color-text-muted); font-family: 'JetBrains Mono', monospace;"
                >{{ tick.label }}</text>
              }
              <!-- Needle -->
              <line
                x1="100" y1="100"
                [attr.x2]="needleX()"
                [attr.y2]="needleY()"
                [attr.stroke]="gaugeColor()"
                stroke-width="3"
                stroke-linecap="round"
                style="transition: x2 1s ease, y2 1s ease;"
              />
              <circle cx="100" cy="100" r="6" [attr.fill]="gaugeColor()" />
              <!-- Center labels -->
              <text x="100" y="68" text-anchor="middle"
                style="font-size:22px; font-weight:800; font-family:'JetBrains Mono',monospace;"
                [attr.fill]="gaugeColor()"
              >{{ runwayMonths() | number:'1.1-1' }}</text>
              <text x="100" y="82" text-anchor="middle"
                style="font-size:9px; font-weight:600; font-family:'Inter',sans-serif; fill: var(--color-text-muted); letter-spacing:0.05em; text-transform:uppercase;"
              >months</text>
            </svg>
          </div>

          <!-- Status Badge -->
          <div style="display:inline-flex; align-items:center; gap:6px; padding:6px 16px; border-radius:20px; border:1px solid {{ gaugeColor() }}44; background:{{ gaugeColor() }}11; margin-bottom:16px;">
            <span style="font-size:1rem;">{{ statusIcon() }}</span>
            <span style="font-size:0.875rem; font-weight:700; color:{{ gaugeColor() }};">{{ statusLabel() }}</span>
          </div>

          <p class="text-sm" style="color: var(--color-text-secondary);">
            Your fund of <strong>{{ totalAssets() | currencyFormat }}</strong> covers
            <strong>{{ runwayMonths() | number:'1.1-1' }} months</strong> of
            <strong>{{ monthlyExpenses() | currencyFormat }}/mo</strong> expenses
          </p>

          <!-- Cross-link / drill to the records behind the runway -->
          <div class="rw-actions">
            <button type="button" class="rw-link" (click)="goAssets()">View emergency fund →</button>
            <button type="button" class="rw-link" (click)="openExpenseDrill()">View this month's expenses →</button>
          </div>

          @if (totalAssets() === 0) {
            <div class="mt-6 p-4" style="background:#FF5C5C11; border:1px solid #FF5C5C44; border-radius:12px;">
              <p style="font-size:0.875rem; font-weight:700; color:#FF5C5C; margin-bottom:4px;">No Emergency Fund Detected</p>
              <p class="text-xs" style="color: var(--color-text-muted);">Building even 1 month of expenses as a buffer is the highest-ROI financial move you can make right now.</p>
            </div>
          }
        </div>

        <!-- ── Target Progress Bar ── -->
        <div class="ft-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted);">Target: 6-Month Emergency Fund</p>
              <p class="text-sm font-semibold mt-1" style="color: var(--color-text-primary);">
                {{ totalAssets() | currencyFormat }} of {{ targetAmount() | currencyFormat }}
              </p>
            </div>
            <span class="badge" [style.background]="gaugeColor() + '22'" [style.color]="gaugeColor()">
              {{ (runwayPct() * 100) | number:'1.0-0' }}% there
            </span>
          </div>
          <app-progress-bar [percentage]="runwayPct() * 100" [color]="gaugeColor()" [showLabel]="false"></app-progress-bar>
          <div style="display:flex; justify-content:space-between; margin-top:8px;">
            <span class="text-xs" style="color: var(--color-text-muted);">0 months</span>
            <span class="text-xs font-bold" style="color:#FF5C5C;">3 months (min)</span>
            <span class="text-xs" style="color: var(--color-text-muted);">6 months (target)</span>
          </div>
        </div>

        <!-- ── 3 Scenario Cards ── -->
        <div>
          <h3 class="text-xs font-bold uppercase tracking-widest mb-3" style="color: var(--color-text-muted);">Scenario Analysis</h3>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            @for (sc of scenarios(); track sc.label) {
              <div class="ft-card" style="position:relative;">
                <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + sc.color + ';box-shadow:0 0 0 3px ' + sc.color + '2e,0 0 10px ' + sc.color + '99;pointer-events:none;'"></div>
                <div style="font-size:1.5rem; margin-bottom:8px;">{{ sc.icon }}</div>
                <p class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted); margin-bottom:4px;">{{ sc.label }}</p>
                <p style="font-family:'JetBrains Mono',monospace; font-size:1.5rem; font-weight:800;" [style.color]="sc.color">
                  {{ sc.months | number:'1.1-1' }}
                </p>
                <p class="text-xs mt-1" style="color: var(--color-text-muted);">months of runway</p>
              </div>
            }
          </div>
        </div>

        <!-- ── Month-by-Month Drain ── -->
        <div class="ft-card">
          <div class="ft-section-head">
            <div>
              <h3 class="ft-section-title">Month-by-Month Drain</h3>
              <p class="ft-section-sub">Balance remaining if income stops today</p>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            @for (dm of drainMonths(); track dm.month) {
              <div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                  <span class="text-xs font-semibold" style="color: var(--color-text-secondary);">{{ dm.label }}</span>
                  <span style="font-family:'JetBrains Mono',monospace; font-size:0.75rem; font-weight:700;"
                    [style.color]="dm.balance <= 0 ? '#FF5C5C' : 'var(--color-text-primary)'">
                    {{ dm.balance <= 0 ? 'Depleted' : (dm.balance | currencyFormat) }}
                  </span>
                </div>
                <app-progress-bar [percentage]="dm.pct" [color]="dm.balance <= 0 ? '#FF5C5C' : (dm.pct > 50 ? '#10B981' : '#F59E0B')" [showLabel]="false"></app-progress-bar>
              </div>
            }
          </div>
        </div>

        <!-- ── How to Extend Runway Tips ── -->
        <div class="ft-card">
          <div class="ft-section-head">
            <div>
              <h3 class="ft-section-title">How to Extend Your Runway</h3>
              <p class="ft-section-sub">Reducing expenses or increasing savings directly adds months</p>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            @for (tip of runwayTips(); track tip.pct) {
              <div class="ft-card" style="background: var(--color-surface);">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <div>
                    <p class="text-xs font-semibold" style="color: var(--color-text-primary);">
                      Cut expenses by {{ tip.pct }}%
                    </p>
                    <p class="text-xs" style="color: var(--color-text-muted);">
                      Save {{ tip.savingsPerMonth | currencyFormat }}/mo more
                    </p>
                  </div>
                  <div style="text-align:right;">
                    <p style="font-family:'JetBrains Mono',monospace; font-size:1rem; font-weight:800; color:#10B981;">
                      +{{ tip.addedMonths | number:'1.1-1' }} mo
                    </p>
                    <p class="text-xs" style="color: var(--color-text-muted);">added to runway</p>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>

      } <!-- /else -->

    </div>
  `,
})
export class RunwayComponent implements OnInit, OnDestroy {
  private readonly analytics = inject(AnalyticsService);
  private readonly networthSvc = inject(NetworthService);
  private readonly expenseService = inject(ExpenseService);
  private readonly drill = inject(DrillDownService);
  private readonly router = inject(Router);

  readonly isLoading = signal(true);
  readonly error = signal(false);

  private dashboard = signal<DashboardAnalytics | null>(null);
  private networth = signal<NetworthSummary | null>(null);

  // ── Derived values ──
  readonly totalAssets = computed(() => this.networth()?.totalAssets ?? 0);
  readonly monthlyExpenses = computed(() => this.dashboard()?.monthlyExpenses ?? 1);

  readonly runwayMonths = computed(() => {
    const exp = this.monthlyExpenses();
    if (exp <= 0) return 0;
    return Math.min(this.totalAssets() / exp, 24);
  });

  readonly targetAmount = computed(() => this.monthlyExpenses() * 6);

  readonly runwayPct = computed(() =>
    Math.min(this.runwayMonths() / 6, 1)
  );

  readonly gaugeColor = computed(() => {
    const m = this.runwayMonths();
    if (m < 1) return '#FF5C5C';
    if (m < 3) return '#F97316';
    if (m < 6) return '#F59E0B';
    return '#10B981';
  });

  readonly statusLabel = computed(() => {
    const m = this.runwayMonths();
    if (m < 1) return 'Critical ⚠️';
    if (m < 3) return 'Vulnerable';
    if (m < 6) return 'Building';
    return 'Protected ✓';
  });

  readonly statusIcon = computed(() => {
    const m = this.runwayMonths();
    if (m < 1) return '🔴';
    if (m < 3) return '🟠';
    if (m < 6) return '🟡';
    return '🟢';
  });

  // SVG arc math: semicircle path length ≈ π × r = π × 90 ≈ 282.74
  private readonly ARC_LENGTH = Math.PI * 90;

  readonly gaugeDashArray = computed(() => `${this.ARC_LENGTH} ${this.ARC_LENGTH}`);
  readonly gaugeDashOffset = computed(() => {
    const pct = this.runwayPct();
    return this.ARC_LENGTH - pct * this.ARC_LENGTH;
  });

  // Needle: angle 0° = left end (9 o'clock), 180° = right end (3 o'clock)
  readonly needleX = computed(() => {
    const angle = Math.PI * this.runwayPct(); // 0 → π (left to right)
    return 100 - Math.cos(angle) * 75;
  });
  readonly needleY = computed(() => {
    const angle = Math.PI * this.runwayPct();
    return 100 - Math.sin(angle) * 75;
  });

  // Tick marks at 1, 3, 6 months → angles
  readonly gaugeTicks = this.buildTicks();

  private buildTicks() {
    const targets = [
      { label: '1mo', mo: 1 },
      { label: '3mo', mo: 3 },
      { label: '6mo', mo: 6 },
    ];
    return targets.map(t => {
      const pct = Math.min(t.mo / 6, 1);
      const angle = Math.PI * pct;
      const r = 90;
      const cx = 100, cy = 100;
      const x = cx - Math.cos(angle) * r;
      const y = cy - Math.sin(angle) * r;
      const x2 = cx - Math.cos(angle) * (r - 14);
      const y2 = cy - Math.sin(angle) * (r - 14);
      // text slightly outward
      const tx = cx - Math.cos(angle) * (r + 10);
      const ty = cy - Math.sin(angle) * (r + 10);
      return { label: t.label, x1: x, y1: y, x2, y2, tx, ty };
    });
  }

  readonly scenarios = computed<ScenarioCard[]>(() => {
    const assets = this.totalAssets();
    const exp = this.monthlyExpenses();
    const emergencyHit = 200000; // ₹2L
    const halfIncome = (this.dashboard()?.monthlyIncome ?? 0) * 0.5;

    return [
      {
        label: 'Worst Case (Job Loss)',
        icon: '💼',
        months: exp > 0 ? Math.min(assets / exp, 24) : 0,
        color: '#FF5C5C',
      },
      {
        label: 'Medical Emergency',
        icon: '🏥',
        months: exp > 0 ? Math.min(Math.max(assets - emergencyHit, 0) / exp, 24) : 0,
        color: '#F97316',
      },
      {
        label: 'Salary Cut 50%',
        icon: '📉',
        months: (exp - halfIncome) > 0
          ? Math.min(assets / (exp - halfIncome), 24)
          : 99,
        color: '#F59E0B',
      },
    ];
  });

  readonly drainMonths = computed<DrainMonth[]>(() => {
    const months = [];
    const exp = this.monthlyExpenses();
    const assets = this.totalAssets();
    const now = new Date();
    for (let i = 1; i <= 6; i++) {
      const balance = Math.max(assets - exp * i, 0);
      const pct = assets > 0 ? (balance / assets) * 100 : 0;
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      months.push({
        month: i,
        label: d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
        balance,
        pct,
      });
    }
    return months;
  });

  readonly runwayTips = computed(() => {
    const exp = this.monthlyExpenses();
    const assets = this.totalAssets();
    return [10, 20, 30].map(pct => {
      const savingsPerMonth = exp * (pct / 100);
      // New runway = (assets + savings over time) effectively monthly savings extend corpus
      // Simplified: months added = (assets_new - assets_old) / exp
      // After 1 year of saving: assets + savingsPerMonth*12; new runway gain
      const addedMonths = assets > 0 ? savingsPerMonth / exp : 0; // each extra month saved = 1 mo added
      return { pct, savingsPerMonth, addedMonths };
    });
  });

  // ── Cross-link / drill to the records behind the runway ─────────────────────
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name, glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });
  private fetchExpenses = (params: Record<string, string | number | boolean | undefined>) =>
    this.expenseService.list(params).pipe(map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary })));

  goAssets(): void { void this.router.navigate(['/networth']); }

  openExpenseDrill(): void {
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const endDate = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).toISOString();
    this.drill.open({
      title: 'This month · spending', subtitle: 'The burn rate that sets your runway',
      tone: 'coral', totalLabel: 'Spent this month', hasPeriod: true, initialParams: { startDate, endDate },
      sorts: TXN_SORTS, defaultSort: 'transactionDate', fetch: this.fetchExpenses,
      fullView: { route: '/expenses' }, emptyText: 'No expenses this month',
    });
  }

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {}

  load(): void {
    this.isLoading.set(true);
    this.error.set(false);
    forkJoin({
      dashboard: this.analytics.getDashboard(),
      networth: this.networthSvc.getSummary(),
    }).subscribe({
      next: ({ dashboard, networth }) => {
        this.dashboard.set(dashboard);
        this.networth.set(networth);
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.isLoading.set(false);
      },
    });
  }
}

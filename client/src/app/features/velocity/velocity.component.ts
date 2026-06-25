import {
  Component, OnInit, OnDestroy, AfterViewInit,
  ViewChild, ElementRef, inject, signal, computed,
} from '@angular/core';
import { forkJoin, map } from 'rxjs';
import { Chart, registerables } from 'chart.js';

import { AnalyticsService } from '../analytics/services/analytics.service';
import { NetworthService } from '../networth/networth.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics, Expense, getCategoryById } from '../../shared/types/index';
import { NetworthSummary } from '../networth/networth.service';

Chart.register(...registerables);

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TXN_SORTS = [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }];

interface VelocityPoint {
  label: string;
  netSavings: number;
  income: number;
  expenses: number;
  year: number;
  month: number;
}

@Component({
  selector: 'app-velocity',
  standalone: true,
  imports: [CurrencyFormatPipe],
  styles: [`
    .ft-vel-drill { cursor: pointer; transition: transform 150ms cubic-bezier(0.34,1.56,0.64,1), box-shadow 150ms, border-color 150ms; }
    .ft-vel-drill:hover { transform: translateY(-2px); box-shadow: 0 10px 28px rgba(0,0,0,0.08); border-color: #FF5C5C; }
    .ft-vel-drill:focus-visible { outline: 2px solid #FF5C5C; outline-offset: 2px; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Wealth Intelligence</span>
          <h1 class="ft-page-title">Wealth Velocity</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">How fast are you building wealth? Track the rate of change, not just the number.</p>
        </div>
      </div>

      @if (loading()) {
        <!-- Shimmer skeleton -->
        <div class="ft-card shimmer" style="height: 160px;"></div>
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div class="ft-card shimmer" style="height: 100px;"></div>
          <div class="ft-card shimmer" style="height: 100px;"></div>
          <div class="ft-card shimmer" style="height: 100px;"></div>
        </div>
        <div class="ft-card shimmer" style="height: 280px;"></div>
      } @else {

        <!-- ── Hero: Current Velocity ── -->
        <div class="ft-card relative overflow-hidden"
          style="background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%); border: none;">

          <!-- Decorative ring -->
          <div class="absolute pointer-events-none"
            style="top: -60px; right: -60px; width: 220px; height: 220px; border: 1.5px solid rgba(255,255,255,0.06); border-radius: 9999px;"></div>
          <div class="absolute pointer-events-none"
            style="bottom: -80px; left: -40px; width: 240px; height: 240px; border: 1px solid rgba(255,255,255,0.04); border-radius: 9999px;"></div>

          <div class="relative z-10">
            <div class="flex items-start justify-between mb-4">
              <div>
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(255,255,255,0.5); margin-bottom: 6px;">
                  This Month's Velocity
                </p>
                <div class="flex items-baseline gap-3">
                  <span style="font-family: 'JetBrains Mono', monospace; font-size: 2.75rem; font-weight: 800; color: white; line-height: 1; letter-spacing: -0.02em;">
                    {{ currentVelocity() | currencyFormat }}
                  </span>
                  <span style="font-size: 1.25rem; font-weight: 700;"
                    [style.color]="currentVelocity() >= 0 ? '#10b981' : '#FF5C5C'">
                    {{ currentVelocity() >= 0 ? '↑' : '↓' }}
                  </span>
                </div>
                <p style="font-size: 0.8125rem; color: rgba(255,255,255,0.55); margin-top: 6px;">
                  net savings · income minus expenses
                </p>
              </div>

              <!-- Classification badge -->
              <div class="flex flex-col items-end gap-2">
                <span class="badge"
                  [style.background]="classificationColor() + '25'"
                  [style.color]="classificationColor()"
                  [style.border]="'1px solid ' + classificationColor() + '50'"
                  style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase;">
                  {{ classification() }}
                </span>
                <div style="font-size: 0.75rem; color: rgba(255,255,255,0.45); text-align: right;">
                  vs last month:
                  <span style="font-family: 'JetBrains Mono', monospace; font-weight: 700;"
                    [style.color]="velocityDelta() >= 0 ? '#10b981' : '#FF5C5C'">
                    {{ velocityDelta() >= 0 ? '+' : '' }}{{ velocityDelta() | currencyFormat }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Mini stat row -->
            <div class="grid grid-cols-3 gap-3 mt-2">
              <div class="rounded-xl p-3" style="background: rgba(255,255,255,0.06);">
                <p style="font-size: 0.625rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: rgba(255,255,255,0.4); margin-bottom: 4px;">Net Worth</p>
                <p style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.9375rem; color: white;">
                  {{ netWorth() | currencyFormat }}
                </p>
              </div>
              <div class="rounded-xl p-3" style="background: rgba(255,255,255,0.06);">
                <p style="font-size: 0.625rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: rgba(255,255,255,0.4); margin-bottom: 4px;">Avg Velocity</p>
                <p style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.9375rem; color: white;">
                  {{ avgVelocity() | currencyFormat }}
                </p>
              </div>
              <div class="rounded-xl p-3" style="background: rgba(255,255,255,0.06);">
                <p style="font-size: 0.625rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: rgba(255,255,255,0.4); margin-bottom: 4px;">1-Yr Projection</p>
                <p style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 0.9375rem; color: white;">
                  {{ projection1Yr() | currencyFormat }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- ── Best / Worst / Momentum stats ── -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">

          <button type="button" class="ft-card ft-vel-drill flex items-center gap-4" style="text-align:left;width:100%;" (click)="openMonth(bestMonth())">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style="background: rgba(16,185,129,0.12);">
              <span style="font-size: 1.25rem;">🚀</span>
            </div>
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 2px;">Best Month →</p>
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1rem; color: #10b981;">
                {{ bestMonth()?.netSavings | currencyFormat }}
              </p>
              <p style="font-size: 0.6875rem; color: var(--color-text-muted);">{{ bestMonth()?.label }}</p>
            </div>
          </button>

          <button type="button" class="ft-card ft-vel-drill flex items-center gap-4" style="text-align:left;width:100%;" (click)="openMonth(worstMonth())">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style="background: rgba(255,92,92,0.12);">
              <span style="font-size: 1.25rem;">📉</span>
            </div>
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 2px;">Worst Month →</p>
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1rem; color: #FF5C5C;">
                {{ worstMonth()?.netSavings | currencyFormat }}
              </p>
              <p style="font-size: 0.6875rem; color: var(--color-text-muted);">{{ worstMonth()?.label }}</p>
            </div>
          </button>

          <div class="ft-card flex items-center gap-4"
            [style.border]="'1.5px solid ' + classificationColor() + '40'">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              [style.background]="classificationColor() + '15'">
              <span style="font-size: 1.25rem;">{{ classificationIcon() }}</span>
            </div>
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 2px;">Momentum</p>
              <p style="font-weight: 700; font-size: 1rem;" [style.color]="classificationColor()">
                {{ classification() }}
              </p>
              <p style="font-size: 0.6875rem; color: var(--color-text-muted);">{{ classificationSubtext() }}</p>
            </div>
          </div>
        </div>

        <!-- ── Velocity Chart ── -->
        <div class="ft-card">
          <div class="ft-section-head">
            <div>
              <h3 class="ft-section-title">Monthly Net Savings Velocity</h3>
              <p class="ft-section-sub">12-month trend · bars above zero = wealth gained</p>
            </div>
            <div class="flex items-center gap-3 text-xs font-semibold" style="color: var(--color-text-muted);">
              <span class="flex items-center gap-1.5">
                <span style="display: inline-block; width: 10px; height: 10px; border-radius: 3px; background: #10b981;"></span>
                Positive
              </span>
              <span class="flex items-center gap-1.5">
                <span style="display: inline-block; width: 10px; height: 10px; border-radius: 3px; background: #FF5C5C;"></span>
                Negative
              </span>
            </div>
          </div>
          <canvas #velocityChart height="200"></canvas>
        </div>

        <!-- ── Momentum Insight ── -->
        <div class="ft-card" style="border: 1.5px solid rgba(99,102,241,0.25); background: rgba(99,102,241,0.04);">
          <div class="flex items-start gap-4">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style="background: rgba(99,102,241,0.12);">
              <span style="font-size: 1.25rem;">⚡</span>
            </div>
            <div>
              <h4 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); margin-bottom: 6px;">
                Momentum Insight
              </h4>
              <p style="font-size: 0.875rem; color: var(--color-text-secondary); line-height: 1.6;">
                {{ momentumInsight() }}
              </p>
              <div class="mt-3 flex items-center gap-2">
                <span style="font-size: 0.75rem; font-weight: 600; color: #6366F1;">At current velocity →</span>
                <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary);">
                  {{ projection1Yr() | currencyFormat }} net worth in 12 months
                </span>
              </div>
            </div>
          </div>
        </div>

      }
    </div>
  `,
})
export class VelocityComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('velocityChart') velocityChartRef!: ElementRef<HTMLCanvasElement>;

  private readonly analyticsService = inject(AnalyticsService);
  private readonly networthService = inject(NetworthService);
  private readonly expenseService = inject(ExpenseService);
  private readonly drill = inject(DrillDownService);

  readonly loading = signal(true);
  private readonly dashboard = signal<DashboardAnalytics | null>(null);
  private readonly networthSummary = signal<NetworthSummary | null>(null);
  private chart: Chart | null = null;
  private dataReady = false;

  // ── Computed velocity points from monthlyTrends ──────────────────────────

  readonly velocityPoints = computed<VelocityPoint[]>(() => {
    const d = this.dashboard();
    if (!d?.monthlyTrends?.length) return [];

    // monthlyTrends gives expenses per month. We approximate income from dashboard monthly income.
    // Build 12 months of data — use dashboard monthlyIncome as a stable reference for income,
    // and trends as actual expense data.
    const sorted = [...d.monthlyTrends]
      .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
      .slice(-12);

    const income = d.monthlyIncome || 0;

    return sorted.map(t => ({
      label: `${MONTH_LABELS[t.month - 1]} '${String(t.year).slice(-2)}`,
      netSavings: income - t.total,
      income,
      expenses: t.total,
      year: t.year,
      month: t.month,
    }));
  });

  readonly currentVelocity = computed(() => {
    const pts = this.velocityPoints();
    return pts.length ? pts[pts.length - 1].netSavings : 0;
  });

  readonly velocityDelta = computed(() => {
    const pts = this.velocityPoints();
    if (pts.length < 2) return 0;
    return pts[pts.length - 1].netSavings - pts[pts.length - 2].netSavings;
  });

  readonly avgVelocity = computed(() => {
    const pts = this.velocityPoints();
    if (!pts.length) return 0;
    return Math.round(pts.reduce((s, p) => s + p.netSavings, 0) / pts.length);
  });

  readonly netWorth = computed(() => this.networthSummary()?.netWorth ?? 0);

  readonly projection1Yr = computed(() => this.netWorth() + this.avgVelocity() * 12);

  readonly bestMonth = computed(() => {
    const pts = this.velocityPoints();
    if (!pts.length) return null;
    return pts.reduce((best, p) => p.netSavings > best.netSavings ? p : best, pts[0]);
  });

  readonly worstMonth = computed(() => {
    const pts = this.velocityPoints();
    if (!pts.length) return null;
    return pts.reduce((worst, p) => p.netSavings < worst.netSavings ? p : worst, pts[0]);
  });

  readonly classification = computed<'Accelerating' | 'Stable' | 'Decelerating'>(() => {
    const pts = this.velocityPoints();
    if (pts.length < 6) return 'Stable';
    const first3 = pts.slice(0, 3).reduce((s, p) => s + p.netSavings, 0) / 3;
    const last3 = pts.slice(-3).reduce((s, p) => s + p.netSavings, 0) / 3;
    const delta = last3 - first3;
    if (delta > Math.abs(first3) * 0.1) return 'Accelerating';
    if (delta < -Math.abs(first3) * 0.1) return 'Decelerating';
    return 'Stable';
  });

  readonly classificationColor = computed(() => {
    const c = this.classification();
    if (c === 'Accelerating') return '#10b981';
    if (c === 'Stable') return '#6366F1';
    return '#FF5C5C';
  });

  readonly classificationIcon = computed(() => {
    const c = this.classification();
    if (c === 'Accelerating') return '🔥';
    if (c === 'Stable') return '⚖️';
    return '🌊';
  });

  readonly classificationSubtext = computed(() => {
    const c = this.classification();
    if (c === 'Accelerating') return 'Savings trending up';
    if (c === 'Stable') return 'Consistent savings';
    return 'Savings trending down';
  });

  readonly momentumInsight = computed(() => {
    const c = this.classification();
    const avg = this.avgVelocity();
    const curr = this.currentVelocity();
    const best = this.bestMonth();
    const delta = this.velocityDelta();

    if (c === 'Accelerating') {
      return `Your wealth velocity is accelerating — your last 3-month average savings is ₹${Math.round(
        this.velocityPoints().slice(-3).reduce((s, p) => s + p.netSavings, 0) / 3
      ).toLocaleString('en-IN')}/mo, up from the earlier average. Keep this trajectory and compounding does the heavy lifting.`;
    }
    if (c === 'Decelerating') {
      return `Your savings rate has been declining over the last 6 months. Your current monthly savings of ₹${curr.toLocaleString('en-IN')} is ${delta < 0 ? '₹' + Math.abs(delta).toLocaleString('en-IN') + ' less' : 'similar'} compared to last month. Review your largest expense categories to find recovery levers.`;
    }
    return `Your wealth velocity is stable at ₹${avg.toLocaleString('en-IN')}/month on average. Your best month was ₹${best?.netSavings?.toLocaleString('en-IN') ?? '—'} — identifying what drove that month can help you replicate it.`;
  });

  // ── Drill-down: a month's velocity → the expenses that drove it ─────────────
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name, glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });
  private fetchExpenses = (params: Record<string, string | number | boolean | undefined>) =>
    this.expenseService.list(params).pipe(map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary })));

  openMonth(pt: VelocityPoint | null | undefined): void {
    if (!pt) return;
    const startDate = new Date(pt.year, pt.month - 1, 1).toISOString();
    const endDate = new Date(pt.year, pt.month, 0, 23, 59, 59, 999).toISOString();
    this.drill.open({
      title: `${pt.label} · spending`, subtitle: `Drivers of this month's velocity`,
      tone: 'coral', totalLabel: 'Spent', hasPeriod: true, initialParams: { startDate, endDate },
      sorts: TXN_SORTS, defaultSort: 'transactionDate', fetch: this.fetchExpenses,
      fullView: { route: '/expenses', queryParams: { period: 'custom', from: startDate, to: endDate } },
      emptyText: 'No expenses this month',
    });
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit(): void {
    forkJoin({
      dashboard: this.analyticsService.getDashboard(),
      networth: this.networthService.getSummary(),
    }).subscribe({
      next: ({ dashboard, networth }) => {
        this.dashboard.set(dashboard);
        this.networthSummary.set(networth);
        this.loading.set(false);
        this.dataReady = true;
        setTimeout(() => this.renderChart(), 60);
      },
      error: () => this.loading.set(false),
    });
  }

  ngAfterViewInit(): void {
    if (this.dataReady) {
      setTimeout(() => this.renderChart(), 60);
    }
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  // ── Chart ─────────────────────────────────────────────────────────────────

  private renderChart(): void {
    const canvas = this.velocityChartRef?.nativeElement;
    if (!canvas) return;
    this.chart?.destroy();

    const pts = this.velocityPoints();
    if (!pts.length) return;

    const positiveColor = '#10b981';
    const negativeColor = '#FF5C5C';

    this.chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: pts.map(p => p.label),
        datasets: [
          {
            label: 'Net Savings',
            data: pts.map(p => p.netSavings),
            backgroundColor: pts.map(p => p.netSavings >= 0 ? positiveColor + '90' : negativeColor + '90'),
            borderColor: pts.map(p => p.netSavings >= 0 ? positiveColor : negativeColor),
            borderWidth: 2,
            borderRadius: 6,
          },
          {
            label: 'Trend',
            data: pts.map(p => p.netSavings),
            type: 'line',
            borderColor: '#6366F1',
            borderWidth: 2,
            pointBackgroundColor: '#6366F1',
            pointRadius: 3,
            tension: 0.4,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        onClick: (_evt, els) => {
          if (els.length) this.openMonth(this.velocityPoints()[els[0].index]);
        },
        onHover: (evt, els) => {
          const t = evt.native?.target as HTMLElement | undefined;
          if (t) t.style.cursor = els.length ? 'pointer' : 'default';
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => {
                const v = ctx.parsed.y ?? 0;
                return ` ${ctx.dataset.label}: ₹${Math.round(v).toLocaleString('en-IN')}`;
              },
            },
          },
        },
        scales: {
          y: {
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: {
              callback: val => '₹' + Number(val).toLocaleString('en-IN'),
              font: { size: 11 },
            },
          },
          x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    });
  }
}

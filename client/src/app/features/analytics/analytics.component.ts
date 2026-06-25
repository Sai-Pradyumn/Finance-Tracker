import { Component, inject, signal, computed, OnInit, OnDestroy, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { map } from 'rxjs';
import { Chart, registerables } from 'chart.js';
import { AnalyticsService } from './services/analytics.service';
import { ToastService } from '../../core/services/toast.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics, CashFlowData, SpendingTrend, FinancialScore, Expense, getCategoryById, formatCurrency } from '../../shared/types/index';
import { BannerHeroComponent, BannerKpi } from '../../shared/components/banner-hero/banner-hero.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

Chart.register(...registerables);

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [DecimalPipe, SkeletonComponent, CurrencyFormatPipe, BannerHeroComponent, ProgressBarComponent],
  styles: [`
    .an-dot { width: 7px; height: 7px; border-radius: 50%; background: #6366F1; box-shadow: 0 0 6px rgba(99,102,241,0.5); flex-shrink: 0; }

    .an-period-wrap { display: flex; align-items: center; gap: 0.25rem; padding: 0.25rem; border-radius: 0.875rem; background: var(--color-bg-secondary); }
    .an-period-btn { padding: 0.375rem 0.75rem; border-radius: 0.625rem; font-size: 0.75rem; font-weight: 600; background: transparent; border: none; cursor: pointer; color: var(--color-text-muted); transition: all 150ms; }
    .an-period-btn.active { background: #6366F1; color: #fff; box-shadow: 0 2px 8px rgba(99,102,241,0.3); }
    .an-period-btn:not(.active):hover { background: var(--color-bg); color: var(--color-text-secondary); }

    .an-card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 1rem; padding: 1.25rem 1.5rem; transition: box-shadow 200ms ease; }
    .an-card:hover { box-shadow: 0 8px 24px rgba(0,0,0,0.08); }

    .an-rec-item { display: flex; align-items: flex-start; gap: 0.5rem; font-size: 0.75rem; color: var(--color-text-secondary); }
    .an-rec-arrow { color: #6366F1; margin-top: 1px; flex-shrink: 0; font-weight: 700; }

    .an-cat-row { display: flex; align-items: center; gap: 0.75rem; transition: background 150ms; border-radius: 0.5rem; padding: 0.25rem; }
    .an-cat-row--click { cursor: pointer; }
    .an-cat-row--click:hover { background: var(--color-bg-secondary); }
    .an-cat-row--click:focus-visible { outline: 2px solid #6366F1; outline-offset: 2px; }
    .an-cat-icon { width: 2.25rem; height: 2.25rem; border-radius: 0.75rem; display: flex; align-items: center; justify-content: center; font-size: 1rem; flex-shrink: 0; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Banner ── -->
      <app-banner-hero
        gradient="indigo"
        eyebrow="Intelligence"
        title="Analytics"
        subtitle="Deep insights into your financial health"
        [kpis]="bannerKpis()">
      </app-banner-hero>

      <!-- ── Financial Score + Cash Flow ── -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">

        <div class="an-card flex flex-col">
          <div class="ft-section-head">
            <div style="display:flex;align-items:center;gap:0.625rem;">
              <div class="an-dot"></div>
              <div class="ft-section-title">Financial Health Score</div>
            </div>
            @if (financialScore()) {
              <span class="badge flex-shrink-0"
                [style.background]="scoreColor() + '18'"
                [style.color]="scoreColor()"
                [style.border]="'1px solid ' + scoreColor() + '30'">
                Grade {{ financialScore()!.grade }}
              </span>
            }
          </div>

          @if (isLoadingScore()) {
            <app-skeleton variant="text" [lines]="6" />
          } @else if (financialScore()) {
            <div class="flex flex-col items-center">
              <div class="relative flex items-center justify-center" style="width:9rem;height:9rem;">
                <svg style="width:9rem;height:9rem;transform:rotate(-90deg);" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="50" fill="none" stroke="var(--color-border)" stroke-width="8"/>
                  <circle cx="60" cy="60" r="50" fill="none"
                    [attr.stroke]="scoreColor()"
                    stroke-width="8" stroke-linecap="round"
                    [attr.stroke-dasharray]="314"
                    [attr.stroke-dashoffset]="314 - (314 * (financialScore()!.score / 100))"
                    style="transition:stroke-dashoffset 1s ease;"/>
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center">
                  <span style="font-family:'JetBrains Mono',monospace;font-size:2.25rem;font-weight:800;color:var(--color-text-primary);line-height:1;">{{ financialScore()!.score }}</span>
                  <span style="font-size:0.6875rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;margin-top:2px;" [style.color]="scoreColor()">{{ financialScore()!.grade }}</span>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2 mt-5 w-full">
                <div class="rounded-xl p-3 text-center" style="background:var(--color-bg-secondary);">
                  <div style="font-size:0.6875rem;color:var(--color-text-muted);margin-bottom:0.25rem;">Savings Rate</div>
                  <div style="font-weight:700;color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;">{{ financialScore()!.breakdown.savingsRate | number:'1.0-0' }}%</div>
                </div>
                <div class="rounded-xl p-3 text-center" style="background:var(--color-bg-secondary);">
                  <div style="font-size:0.6875rem;color:var(--color-text-muted);margin-bottom:0.25rem;">Budget Adherence</div>
                  <div style="font-weight:700;color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;">{{ financialScore()!.breakdown.budgetAdherence | number:'1.0-0' }}%</div>
                </div>
                <div class="rounded-xl p-3 text-center" style="background:var(--color-bg-secondary);">
                  <div style="font-size:0.6875rem;color:var(--color-text-muted);margin-bottom:0.25rem;">Expense Growth</div>
                  <div style="font-weight:700;color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;">{{ financialScore()!.breakdown.expenseGrowth | number:'1.0-0' }}%</div>
                </div>
                <div class="rounded-xl p-3 text-center" style="background:var(--color-bg-secondary);">
                  <div style="font-size:0.6875rem;color:var(--color-text-muted);margin-bottom:0.25rem;">Income Stability</div>
                  <div style="font-weight:700;color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;">{{ financialScore()!.breakdown.incomeStability | number:'1.0-0' }}%</div>
                </div>
              </div>

              @if (financialScore()!.recommendations.length > 0) {
                <div class="mt-4 w-full">
                  <div style="font-size:0.6875rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--color-text-muted);margin-bottom:0.5rem;">Recommendations</div>
                  <div style="display:flex;flex-direction:column;gap:0.5rem;">
                    @for (rec of financialScore()!.recommendations.slice(0, 3); track rec) {
                      <div class="an-rec-item">
                        <span class="an-rec-arrow">→</span>
                        <span>{{ rec }}</span>
                      </div>
                    }
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <!-- Cash Flow Chart -->
        <div class="an-card col-span-2">
          <div class="ft-section-head">
            <div>
              <div style="display:flex;align-items:center;gap:0.625rem;margin-bottom:0.25rem;">
                <div class="an-dot"></div>
                <div class="ft-section-title">Cash Flow</div>
              </div>
              <div class="ft-section-sub">Last 6 months · income vs expenses</div>
            </div>
            <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:rgba(99,102,241,0.1);">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
                <line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
              </svg>
            </div>
          </div>
          @if (isLoadingCashFlow()) {
            <app-skeleton variant="chart" />
          } @else {
            <canvas #cashFlowChart height="200"></canvas>
          }
        </div>
      </div>

      <!-- ── Spending Trends ── -->
      <div class="an-card">
        <div class="ft-section-head">
          <div>
            <div style="display:flex;align-items:center;gap:0.625rem;margin-bottom:0.25rem;">
              <div class="an-dot"></div>
              <div class="ft-section-title">Spending Trends</div>
            </div>
            <div class="ft-section-sub">Daily spending pattern</div>
          </div>
          <div class="an-period-wrap">
            @for (period of periods; track period.value) {
              <button class="an-period-btn"
                [class.active]="selectedPeriod() === period.value"
                (click)="loadSpendingTrends(period.value)">
                {{ period.label }}
              </button>
            }
          </div>
        </div>
        @if (isLoadingTrends()) {
          <app-skeleton variant="chart" />
        } @else {
          <canvas #spendingTrendsChart height="150"></canvas>
        }
      </div>

      <!-- ── Category Breakdown ── -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">

        <div class="an-card">
          <div class="ft-section-head">
            <div>
              <div style="display:flex;align-items:center;gap:0.625rem;margin-bottom:0.25rem;">
                <div class="an-dot"></div>
                <div class="ft-section-title">Spending by Category</div>
              </div>
              <div class="ft-section-sub">Distribution overview</div>
            </div>
          </div>
          @if (isLoadingDashboard()) {
            <app-skeleton variant="chart" />
          } @else if (dashboardData()) {
            <canvas #categoryPieChart height="250"></canvas>
          }
        </div>

        <div class="an-card">
          <div class="ft-section-head">
            <div>
              <div style="display:flex;align-items:center;gap:0.625rem;margin-bottom:0.25rem;">
                <div class="an-dot"></div>
                <div class="ft-section-title">Category Breakdown</div>
              </div>
              <div class="ft-section-sub">Top spending categories</div>
            </div>
          </div>
          @if (isLoadingDashboard()) {
            <app-skeleton variant="text" [lines]="6" />
          } @else if (dashboardData()) {
            <div class="space-y-3">
              @for (cat of dashboardData()!.topCategories.slice(0, 8); track cat.categoryId) {
                <div class="an-cat-row an-cat-row--click" role="button" tabindex="0"
                  (click)="openCategoryDrill(cat.categoryId, cat.categoryName)"
                  (keydown.enter)="openCategoryDrill(cat.categoryId, cat.categoryName)">
                  <div class="an-cat-icon" [style.background]="getCategoryColor(cat.categoryId) + '18'">{{ getCategoryIcon(cat.categoryId) }}</div>
                  <div class="flex-1 min-w-0">
                    <div class="flex justify-between items-baseline mb-1.5">
                      <span style="font-size:0.8125rem;font-weight:600;color:var(--color-text-primary);">{{ cat.categoryName }}</span>
                      <span style="font-size:0.75rem;font-weight:600;font-family:'JetBrains Mono',monospace;color:var(--color-text-secondary);white-space:nowrap;">
                        {{ cat.total | currencyFormat }} · {{ cat.percentage | number:'1.0-0' }}%
                      </span>
                    </div>
                    <app-progress-bar [percentage]="cat.percentage" [color]="getCategoryColor(cat.categoryId)" [showLabel]="false"></app-progress-bar>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class AnalyticsComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('cashFlowChart') cashFlowChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('spendingTrendsChart') spendingTrendsChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('categoryPieChart') categoryPieChartRef!: ElementRef<HTMLCanvasElement>;

  private readonly analyticsService = inject(AnalyticsService);
  private readonly toast = inject(ToastService);
  private readonly drill = inject(DrillDownService);
  private readonly expenseService = inject(ExpenseService);

  readonly dashboardData = signal<DashboardAnalytics | null>(null);
  readonly financialScore = signal<FinancialScore | null>(null);
  readonly cashFlowData = signal<CashFlowData[]>([]);
  readonly spendingTrends = signal<SpendingTrend[]>([]);
  readonly selectedPeriod = signal<'7d' | '30d' | '90d' | '1y'>('30d');

  readonly isLoadingDashboard = signal(true);
  readonly isLoadingScore = signal(true);
  readonly isLoadingCashFlow = signal(true);
  readonly isLoadingTrends = signal(true);

  readonly periods = [
    { value: '7d' as const, label: '7D' },
    { value: '30d' as const, label: '30D' },
    { value: '90d' as const, label: '90D' },
    { value: '1y' as const, label: '1Y' },
  ];

  readonly bannerKpis = computed<BannerKpi[]>(() => {
    const score = this.financialScore();
    if (!score) return [];
    return [
      { label: 'Financial Score', value: score.score + '/100' },
      { label: 'Grade', value: score.grade },
      { label: 'Savings Rate', value: score.breakdown.savingsRate.toFixed(0) + '%' },
    ];
  });

  private chartInstances: Chart[] = [];

  ngOnInit(): void {
    this.loadAllData();
  }

  ngAfterViewInit(): void {}

  ngOnDestroy(): void {
    this.chartInstances.forEach(c => c.destroy());
  }

  private loadAllData(): void {
    this.analyticsService.getDashboard().subscribe({
      next: data => {
        this.dashboardData.set(data);
        this.isLoadingDashboard.set(false);
        setTimeout(() => this.renderCategoryPieChart(data), 50);
      },
      error: () => {
        this.isLoadingDashboard.set(false);
        this.toast.error('Failed to load analytics data');
      },
    });

    this.analyticsService.getFinancialScore().subscribe({
      next: score => {
        this.financialScore.set(score);
        this.isLoadingScore.set(false);
      },
      error: () => {
        this.isLoadingScore.set(false);
        this.toast.error('Failed to load financial score');
      },
    });

    this.analyticsService.getCashFlow(6).subscribe({
      next: data => {
        this.cashFlowData.set(data);
        this.isLoadingCashFlow.set(false);
        setTimeout(() => this.renderCashFlowChart(data), 50);
      },
      error: () => {
        this.isLoadingCashFlow.set(false);
        this.toast.error('Failed to load cash flow data');
      },
    });

    this.loadSpendingTrends('30d');
  }

  loadSpendingTrends(period: '7d' | '30d' | '90d' | '1y'): void {
    this.selectedPeriod.set(period);
    this.isLoadingTrends.set(true);
    this.analyticsService.getSpendingTrends(period).subscribe({
      next: data => {
        this.spendingTrends.set(data);
        this.isLoadingTrends.set(false);
        setTimeout(() => this.renderSpendingTrendsChart(data), 50);
      },
      error: () => {
        this.isLoadingTrends.set(false);
        this.toast.error('Failed to load spending trends');
      },
    });
  }

  // ── Drill-downs: every chart segment / category row opens its records ──
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id,
    title: e.title,
    amount: e.amount,
    date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name,
    glyph: getCategoryById(e.categoryId)?.icon ?? '📦',
    tone: '#FF4757',
  });

  private fetchExpenses = (params: Record<string, string | number | boolean | undefined>) =>
    this.expenseService.list(params).pipe(
      map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary })));

  openCategoryDrill(categoryId: string, name: string): void {
    this.drill.open({
      title: `${name} · expenses`,
      subtitle: 'All time',
      tone: 'coral',
      totalLabel: 'Total spent',
      hasPeriod: false,
      initialParams: { categoryId },
      sorts: [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }],
      defaultSort: 'amount',
      fetch: this.fetchExpenses,
      fullView: { route: '/expenses', queryParams: { categoryId } },
      emptyText: 'No expenses in this category',
    });
  }

  openMonthDrill(year: number, month: number): void {
    const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0).toISOString();
    const endDate = new Date(year, month, 0, 23, 59, 59, 999).toISOString();
    this.drill.open({
      title: `${MONTH_NAMES[month - 1]} ${year} · expenses`,
      tone: 'coral',
      totalLabel: 'Total spent',
      hasPeriod: true,
      initialParams: { startDate, endDate },
      sorts: [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }],
      defaultSort: 'transactionDate',
      fetch: this.fetchExpenses,
      fullView: { route: '/expenses', queryParams: { period: 'custom', from: startDate, to: endDate } },
      emptyText: 'No expenses this month',
    });
  }

  openDayDrill(dateStr: string): void {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (!y || !m || !d) return;
    const startDate = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
    const endDate = new Date(y, m - 1, d, 23, 59, 59, 999).toISOString();
    this.drill.open({
      title: `${d} ${MONTH_NAMES[m - 1]} ${y} · expenses`,
      tone: 'coral',
      totalLabel: 'Spent that day',
      hasPeriod: false,
      initialParams: { startDate, endDate },
      sorts: [{ value: 'amount', label: 'Amount' }, { value: 'transactionDate', label: 'Time' }],
      defaultSort: 'amount',
      fetch: this.fetchExpenses,
      emptyText: 'No expenses on this day',
    });
  }

  /** Resolve a spending-trend label to a drill: YYYY-MM-DD → day, YYYY-MM → month (weeks not drillable). */
  private drillTrendLabel(label: string): void {
    if (/^\d{4}-\d{2}-\d{2}$/.test(label)) { this.openDayDrill(label); return; }
    if (/^\d{4}-\d{2}$/.test(label)) {
      const [y, m] = label.split('-').map(Number);
      this.openMonthDrill(y!, m!);
    }
  }

  /** Cash-flow returns the last N chronological months ending this month. */
  private monthFromCashFlowIndex(index: number, total: number): { year: number; month: number } {
    const now = new Date();
    const offset = (total - 1) - index;
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  }

  private cursorOnHover(evt: { native?: Event | null }, els: unknown[]): void {
    const t = evt.native?.target as HTMLElement | undefined;
    if (t) t.style.cursor = els.length ? 'pointer' : 'default';
  }

  scoreColor(): string {
    const score = this.financialScore()?.score ?? 0;
    if (score >= 80) return '#10b981';
    if (score >= 60) return '#0ea5e9';
    if (score >= 40) return '#f59e0b';
    return '#ef4444';
  }

  getCategoryColor(id: string): string {
    return getCategoryById(id)?.color ?? '#6B7280';
  }

  getCategoryIcon(id: string): string {
    return getCategoryById(id)?.icon ?? '📦';
  }

  private renderCategoryPieChart(data: DashboardAnalytics): void {
    const canvas = this.categoryPieChartRef?.nativeElement;
    if (!canvas || !data.topCategories?.length) return;

    const chart = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: data.topCategories.map(c => c.categoryName),
        datasets: [{
          data: data.topCategories.map(c => c.total),
          backgroundColor: data.topCategories.map(c => getCategoryById(c.categoryId)?.color ?? '#6B7280'),
          borderWidth: 2,
          borderColor: 'transparent',
        }],
      },
      options: {
        responsive: true,
        cutout: '62%',
        onHover: (e, els) => this.cursorOnHover(e, els),
        onClick: (_e, els) => {
          if (!els.length) return;
          const cat = data.topCategories[els[0]!.index];
          if (cat) this.openCategoryDrill(cat.categoryId, cat.categoryName);
        },
        plugins: {
          legend: { position: 'right', labels: { boxWidth: 10, font: { size: 11 }, padding: 12 } },
          tooltip: {
            callbacks: {
              label: ctx => ` ${formatCurrency(ctx.parsed as number)}`,
            },
          },
        },
      },
    });
    this.chartInstances.push(chart);
  }

  private renderCashFlowChart(data: CashFlowData[]): void {
    const canvas = this.cashFlowChartRef?.nativeElement;
    if (!canvas) return;

    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: data.map(d => d.month),
        datasets: [
          {
            label: 'Income',
            data: data.map(d => d.income),
            backgroundColor: '#10b98130',
            borderColor: '#10b981',
            borderWidth: 2,
            borderRadius: 6,
          },
          {
            label: 'Expenses',
            data: data.map(d => d.expenses),
            backgroundColor: '#FF5C5C30',
            borderColor: '#FF5C5C',
            borderWidth: 2,
            borderRadius: 6,
          },
          {
            label: 'Net Flow',
            data: data.map(d => d.netFlow),
            type: 'line',
            borderColor: '#6366F1',
            borderWidth: 2,
            pointBackgroundColor: '#6366F1',
            pointRadius: 4,
            tension: 0.4,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        onHover: (e, els) => this.cursorOnHover(e, els),
        onClick: (_e, els) => {
          if (!els.length) return;
          const { year, month } = this.monthFromCashFlowIndex(els[0]!.index, data.length);
          this.openMonthDrill(year, month);
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { callback: val => '₹' + Number(val).toLocaleString('en-IN'), font: { size: 11 } },
          },
          x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
        plugins: {
          legend: { position: 'top', labels: { boxWidth: 10, font: { size: 11 }, padding: 16 } },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y ?? 0)}`,
            },
          },
        },
      },
    });
    this.chartInstances.push(chart);
  }

  private renderSpendingTrendsChart(data: SpendingTrend[]): void {
    const canvas = this.spendingTrendsChartRef?.nativeElement;
    if (!canvas) return;

    const existingIdx = this.chartInstances.findIndex(c => c.canvas === canvas);
    if (existingIdx !== -1) {
      this.chartInstances[existingIdx].destroy();
      this.chartInstances.splice(existingIdx, 1);
    }

    const chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: data.map(d => d.date),
        datasets: [{
          label: 'Daily Spending',
          data: data.map(d => d.amount),
          borderColor: '#6366F1',
          backgroundColor: '#6366F115',
          borderWidth: 2,
          pointRadius: 3,
          tension: 0.4,
          fill: true,
        }],
      },
      options: {
        responsive: true,
        onHover: (e, els) => this.cursorOnHover(e, els),
        onClick: (_e, els) => {
          if (!els.length) return;
          const label = data[els[0]!.index]?.date;
          if (label) this.drillTrendLabel(label);
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: { callback: val => '₹' + Number(val).toLocaleString('en-IN'), font: { size: 11 } },
          },
          x: { grid: { display: false }, ticks: { maxTicksLimit: 12, font: { size: 11 } } },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => ` ${formatCurrency(ctx.parsed.y ?? 0)}`,
            },
          },
        },
      },
    });
    this.chartInstances.push(chart);
  }
}

import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, map } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { IncomeService } from '../income/services/income.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { ToastService } from '../../core/services/toast.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { Income, Expense, MonthlyTrend, getCategoryById } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

const TXN_SORTS = [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }];

// ─── Types ───────────────────────────────────────────────────────────────────

interface MonthData {
  key: string;         // "YYYY-MM"
  label: string;       // "Jan 25"
  month: number;
  year: number;
  income: number;
  expense: number;
  savingsRatio: number;
}

// ─── Component ───────────────────────────────────────────────────────────────

@Component({
  selector: 'app-parkinson',
  standalone: true,
  imports: [DecimalPipe, FormsModule, ProgressBarComponent, ClickableDirective],
  styles: [`
    .ft-savings-row { border-radius: 0.5rem; padding: 0.25rem 0.4rem; margin: 0 -0.4rem; cursor: pointer; transition: background 150ms; }
    .ft-savings-row:hover { background: var(--color-bg-secondary); }
    .ft-savings-row:focus-visible { outline: 2px solid #FF5C5C; outline-offset: 1px; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Parkinson's Law</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">"Spending expands to meet income." — See if that's true for you.</p>
        </div>
      </div>

      <!-- Loading -->
      @if (isLoading()) {
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          @for (i of [1,2,3]; track i) {
            <div class="ft-card shimmer" style="height: 110px;"></div>
          }
        </div>
        <div class="ft-card shimmer" style="height: 280px;"></div>
      }

      <!-- Error -->
      @else if (error()) {
        <div class="ft-card text-center">
          <div class="text-4xl mb-3">⚠️</div>
          <p class="text-sm" style="color: var(--color-text-muted);">Failed to load data. Please try again.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      }

      <!-- Main content -->
      @else if (monthData().length > 0) {

        <!-- Hero: lifestyle inflation rate -->
        <div class="ft-card" style="position:relative; background: linear-gradient(135deg, var(--color-surface) 0%, var(--color-bg) 100%);">
          <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + heroColor() + ';box-shadow:0 0 0 3px ' + heroColor() + '2e,0 0 10px ' + heroColor() + '99;pointer-events:none;'"></div>
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Lifestyle Inflation Rate</p>
              <div class="flex items-end gap-2">
                <span style="font-family: 'JetBrains Mono', monospace; font-size: 3rem; font-weight: 700; line-height: 1;"
                  [style]="'color: ' + heroColor()">
                  {{ lifestyleInflationRate() > 0 ? '+' : '' }}{{ lifestyleInflationRate() | number:'1.1-1' }}%
                </span>
              </div>
              <p class="text-sm mt-1 font-semibold" [style]="'color: ' + heroColor()">
                {{ heroLabel() }}
              </p>
            </div>
            <div class="text-right">
              <p class="text-xs mb-1" style="color: var(--color-text-muted);">Parkinson's Score</p>
              <div class="text-3xl font-bold" style="font-family: 'JetBrains Mono', monospace;"
                [style]="'color: ' + parkinsonScoreColor()">
                {{ parkinsonScore() | number:'1.0-0' }}<span class="text-base font-normal" style="color: var(--color-text-muted);">/100</span>
              </div>
              <p class="text-xs mt-1" style="color: var(--color-text-muted);">100 = fully inflated, 0 = disciplined</p>
            </div>
          </div>

          <!-- Parkinson score bar -->
          <app-progress-bar class="mt-4" [percentage]="parkinsonScore()" [color]="parkinsonScoreColor()" [showLabel]="false"></app-progress-bar>
        </div>

        <!-- Income vs Expense growth stats -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="ft-card" style="position:relative;">
            <div style="position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:#10B981;box-shadow:0 0 0 3px #10B9812e,0 0 10px #10B98199;pointer-events:none;"></div>
            <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Income Grew</p>
            <p class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #10B981;">
              {{ incomeGrowthPct() > 0 ? '+' : '' }}{{ incomeGrowthPct() | number:'1.1-1' }}%
            </p>
            <p class="text-xs mt-1" style="color: var(--color-text-muted);">First 6 months vs last 6 months</p>
          </div>

          <div class="ft-card" style="position:relative;">
            <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + (expenseGrowthPct() > incomeGrowthPct() ? '#FF5C5C' : '#F59E0B') + ';box-shadow:0 0 0 3px ' + (expenseGrowthPct() > incomeGrowthPct() ? '#FF5C5C' : '#F59E0B') + '2e,0 0 10px ' + (expenseGrowthPct() > incomeGrowthPct() ? '#FF5C5C' : '#F59E0B') + '99;pointer-events:none;'"></div>
            <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Spending Grew</p>
            <p class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace;"
              [style]="'color: ' + (expenseGrowthPct() > incomeGrowthPct() ? '#FF5C5C' : '#F59E0B')">
              {{ expenseGrowthPct() > 0 ? '+' : '' }}{{ expenseGrowthPct() | number:'1.1-1' }}%
            </p>
            <p class="text-xs mt-1" style="color: var(--color-text-muted);">First 6 months vs last 6 months</p>
          </div>

          <div class="ft-card" style="position:relative;">
            <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + savingsTrendColor() + ';box-shadow:0 0 0 3px ' + savingsTrendColor() + '2e,0 0 10px ' + savingsTrendColor() + '99;pointer-events:none;'"></div>
            <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Savings Ratio Trend</p>
            <p class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace;"
              [style]="'color: ' + savingsTrendColor()">
              {{ savingsTrendLabel() }}
            </p>
            <p class="text-xs mt-1" style="color: var(--color-text-muted);">
              Latest: {{ latestSavingsRatio() | number:'1.1-1' }}% saved
            </p>
          </div>
        </div>

        <!-- Month-by-month bar chart -->
        <div class="ft-card">
          <h3 class="font-bold mb-2" style="font-family: 'Syne', sans-serif; font-weight: 700; color: var(--color-text-primary);">
            Income vs Spending — Month by Month
          </h3>
          <p class="text-xs mb-5" style="color: var(--color-text-muted);">
            <span style="display:inline-block; width:10px; height:10px; border-radius:2px; background:#10B981; margin-right:4px;"></span>Income
            <span style="display:inline-block; width:10px; height:10px; border-radius:2px; background:#FF5C5C; margin:0 4px 0 12px;"></span>Spending
          </p>

          <div class="flex items-end gap-2" style="height: 180px; overflow-x: auto;">
            @for (m of monthData(); track m.key) {
              <div class="flex flex-col items-center gap-1 flex-shrink-0" style="min-width: 40px;">

                <!-- Bars side by side -->
                <div class="flex items-end gap-0.5" style="height: 150px;">
                  <!-- Income bar -->
                  <div class="rounded-t transition-all duration-700 hover:brightness-110"
                    style="width: 14px; background: #10B981; cursor: pointer;"
                    [style.height.%]="barHeightPct(m.income)"
                    ftClickable (click)="openMonthIncome(m)"
                    [attr.aria-label]="m.label + ' income — view'"
                    [title]="m.label + ' income — click to view'">
                  </div>
                  <!-- Expense bar -->
                  <div class="rounded-t transition-all duration-700 hover:brightness-110"
                    [style]="'width: 14px; cursor: pointer; background: ' + (m.expense > m.income ? '#FF5C5C' : '#F59E0B') + '; height: ' + barHeightPct(m.expense) + '%;'"
                    ftClickable (click)="openMonthExpenses(m)"
                    [attr.aria-label]="m.label + ' spending — view'"
                    [title]="m.label + ' spending — click to view'">
                  </div>
                </div>

                <!-- Month label -->
                <span class="text-xs" style="color: var(--color-text-muted); writing-mode: initial;">{{ m.label }}</span>

                <!-- Highlight dot if expense > income -->
                @if (m.expense > m.income) {
                  <span style="font-size: 8px; color: #FF5C5C;">●</span>
                }
              </div>
            }
          </div>

          <!-- Overspent months note -->
          @if (overspentMonths().length > 0) {
            <div class="mt-4 p-3 rounded-lg" style="background: #FF5C5C10; border: 1px solid #FF5C5C30;">
              <p class="text-xs font-semibold" style="color: #FF5C5C;">
                ● Expense exceeded income in {{ overspentMonths().length }} month{{ overspentMonths().length > 1 ? 's' : '' }}:
                {{ overspentMonths().join(', ') }}
              </p>
            </div>
          }
        </div>

        <!-- Savings ratio trend -->
        <div class="ft-card">
          <h3 class="font-bold mb-4" style="font-family: 'Syne', sans-serif; font-weight: 700; color: var(--color-text-primary);">
            Savings Ratio by Month
          </h3>
          <div class="space-y-2.5">
            @for (m of monthData(); track m.key) {
              <div class="flex items-center gap-3 ft-savings-row" ftClickable
                (click)="openMonthExpenses(m)"
                [attr.aria-label]="m.label + ' — view spending'"
                [title]="m.label + ' — view spending'">
                <span class="text-xs w-12 flex-shrink-0" style="color: var(--color-text-muted);">{{ m.label }}</span>
                <app-progress-bar class="flex-1" [percentage]="clamp(m.savingsRatio, 0, 100)" [color]="m.savingsRatio < 0 ? '#FF5C5C' : m.savingsRatio < 10 ? '#F59E0B' : '#10B981'" [showLabel]="false"></app-progress-bar>
                <span class="text-xs w-14 text-right flex-shrink-0" style="font-family: 'JetBrains Mono', monospace;"
                  [style]="'color: ' + (m.savingsRatio < 0 ? '#FF5C5C' : m.savingsRatio < 10 ? '#F59E0B' : '#10B981')">
                  {{ m.savingsRatio | number:'1.0-0' }}%
                </span>
              </div>
            }
          </div>
        </div>

        <!-- Insight cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="ft-card" style="border: 1px solid #6366F130; background: #6366F108;">
            <div class="flex gap-3">
              <span class="text-2xl flex-shrink-0">📖</span>
              <div>
                <p class="font-semibold text-sm mb-1" style="color: var(--color-text-primary);">What is Parkinson's Law?</p>
                <p class="text-xs" style="color: var(--color-text-secondary);">
                  Cyril Parkinson observed that work expands to fill the time available. In finance, spending expands to match income. As you earn more, lifestyle upgrades quietly absorb the gains — leaving savings unchanged.
                </p>
              </div>
            </div>
          </div>

          <div class="ft-card" style="border: 1px solid #10B98130; background: #10B98108;">
            <div class="flex gap-3">
              <span class="text-2xl flex-shrink-0">🛡️</span>
              <div>
                <p class="font-semibold text-sm mb-1" style="color: var(--color-text-primary);">Fight Lifestyle Inflation</p>
                <p class="text-xs" style="color: var(--color-text-secondary);">
                  Auto-save every raise before you see it. Set your savings rate as a percentage, not a fixed amount. Each time income rises, let only 50% flow to lifestyle — route the rest to investments.
                </p>
              </div>
            </div>
          </div>
        </div>

      }

      <!-- Empty state -->
      @else if (!isLoading() && !error()) {
        <div class="ft-card text-center">
          <div class="text-4xl mb-3">📊</div>
          <p class="text-sm" style="color: var(--color-text-muted);">Not enough monthly data yet. Keep tracking for a few months to see your pattern.</p>
        </div>
      }
    </div>
  `,
})
export class ParkinsonComponent implements OnInit {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly incomeService = inject(IncomeService);
  private readonly expenseService = inject(ExpenseService);
  private readonly drill = inject(DrillDownService);
  private readonly toast = inject(ToastService);

  // ── Signals ──────────────────────────────────────────────────────────────
  readonly isLoading = signal(false);
  readonly error = signal(false);
  readonly expenseTrends = signal<MonthlyTrend[]>([]);
  readonly incomes = signal<Income[]>([]);

  // ── Computed ─────────────────────────────────────────────────────────────
  readonly monthData = computed<MonthData[]>(() => {
    const trends = this.expenseTrends();
    const incomes = this.incomes();
    if (trends.length === 0) return [];

    // Group incomes by YYYY-MM
    const incomeMap = new Map<string, number>();
    for (const inc of incomes) {
      const d = new Date(inc.transactionDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      incomeMap.set(key, (incomeMap.get(key) ?? 0) + inc.amount);
    }

    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return trends
      .slice(-12)
      .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
      .map(t => {
        const key = `${t.year}-${String(t.month).padStart(2, '0')}`;
        const income = incomeMap.get(key) ?? 0;
        const expense = t.total;
        const savingsRatio = income > 0 ? ((income - expense) / income) * 100 : 0;
        return {
          key,
          label: `${MONTH_NAMES[t.month - 1]} ${String(t.year).slice(2)}`,
          month: t.month,
          year: t.year,
          income,
          expense,
          savingsRatio,
        };
      });
  });

  readonly incomeGrowthPct = computed(() => {
    const data = this.monthData();
    if (data.length < 6) return 0;
    const first6 = data.slice(0, 6);
    const last6  = data.slice(-6);
    const avgFirst = first6.reduce((s, m) => s + m.income, 0) / 6;
    const avgLast  = last6.reduce((s, m) => s + m.income, 0) / 6;
    if (avgFirst === 0) return 0;
    return ((avgLast - avgFirst) / avgFirst) * 100;
  });

  readonly expenseGrowthPct = computed(() => {
    const data = this.monthData();
    if (data.length < 6) return 0;
    const first6 = data.slice(0, 6);
    const last6  = data.slice(-6);
    const avgFirst = first6.reduce((s, m) => s + m.expense, 0) / 6;
    const avgLast  = last6.reduce((s, m) => s + m.expense, 0) / 6;
    if (avgFirst === 0) return 0;
    return ((avgLast - avgFirst) / avgFirst) * 100;
  });

  readonly lifestyleInflationRate = computed(() => {
    return this.expenseGrowthPct() - this.incomeGrowthPct();
  });

  readonly heroColor = computed(() => {
    const rate = this.lifestyleInflationRate();
    if (rate <= 0) return '#10B981';
    if (rate <= 5) return '#F59E0B';
    return '#FF5C5C';
  });

  readonly heroLabel = computed(() => {
    const rate = this.lifestyleInflationRate();
    if (rate <= -5) return 'Excellent — Your lifestyle is deflating as income rises';
    if (rate <= 0) return 'Good — Spending growing slower than income';
    if (rate <= 5) return 'Watch out — Lifestyle creeping up with income';
    if (rate <= 15) return 'Concerning — Clear lifestyle inflation detected';
    return 'High Alert — Spending is outrunning your income growth';
  });

  /** Parkinson Score: 0 = spending flat while income rises (great), 100 = spend grows same rate as income (bad) */
  readonly parkinsonScore = computed(() => {
    const income = this.incomeGrowthPct();
    const expense = this.expenseGrowthPct();
    if (income <= 0) return 50; // can't measure without income growth
    const ratio = expense / income;
    return Math.min(100, Math.max(0, ratio * 100));
  });

  readonly parkinsonScoreColor = computed(() => {
    const s = this.parkinsonScore();
    if (s < 40) return '#10B981';
    if (s < 70) return '#F59E0B';
    return '#FF5C5C';
  });

  // Savings ratio trend: compare first 3 months avg vs last 3 months avg
  readonly savingsTrendLabel = computed(() => {
    const data = this.monthData();
    if (data.length < 4) return '—';
    const firstAvg = data.slice(0, 3).reduce((s, m) => s + m.savingsRatio, 0) / 3;
    const lastAvg  = data.slice(-3).reduce((s, m) => s + m.savingsRatio, 0) / 3;
    if (lastAvg > firstAvg + 2) return 'Improving ↑';
    if (lastAvg < firstAvg - 2) return 'Worsening ↓';
    return 'Stable →';
  });

  readonly savingsTrendColor = computed(() => {
    const label = this.savingsTrendLabel();
    if (label.includes('Improving')) return '#10B981';
    if (label.includes('Worsening')) return '#FF5C5C';
    return '#F59E0B';
  });

  readonly latestSavingsRatio = computed(() => {
    const data = this.monthData();
    return data.length > 0 ? data[data.length - 1].savingsRatio : 0;
  });

  readonly overspentMonths = computed(() => {
    return this.monthData()
      .filter(m => m.expense > m.income)
      .map(m => m.label);
  });

  readonly maxMonthValue = computed(() => {
    const data = this.monthData();
    if (data.length === 0) return 1;
    return Math.max(...data.map(m => Math.max(m.income, m.expense)), 1);
  });

  // ── Lifecycle ────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.load();
  }

  // ── Methods ──────────────────────────────────────────────────────────────
  load(): void {
    this.isLoading.set(true);
    this.error.set(false);

    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 12);
    const startDateStr = startDate.toISOString().split('T')[0];

    forkJoin({
      dashboard: this.analyticsService.getDashboard(),
      incomes: this.incomeService.getIncomes({ limit: 200, startDate: startDateStr }),
    }).pipe(
      catchError(() => {
        this.error.set(true);
        this.toast.error('Failed to load financial data');
        return of(null);
      })
    ).subscribe(result => {
      this.isLoading.set(false);
      if (result) {
        this.expenseTrends.set(result.dashboard.monthlyTrends);
        this.incomes.set(result.incomes.items);
      }
    });
  }

  barHeightPct(value: number): number {
    const max = this.maxMonthValue();
    if (max === 0) return 0;
    return Math.max(2, (value / max) * 100);
  }

  clamp(val: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, val));
  }

  // ── Drill-down: a month's bars → exactly that month's records ───────────────
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name, glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });
  private incomeRow = (i: Income): DrillRow => ({
    _id: i._id, title: i.title, amount: i.amount, date: i.transactionDate, subtitle: i.source, glyph: '💰', tone: '#10B981',
  });

  private fetchExpenses = (params: Record<string, string | number | boolean | undefined>) =>
    this.expenseService.list(params).pipe(map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary })));
  private fetchIncome = (params: Record<string, string | number | boolean | undefined>) =>
    this.incomeService.list(params).pipe(map(res => ({ items: res.items.map(this.incomeRow), pagination: res.pagination, summary: res.summary })));

  private monthRange(m: MonthData): { startDate: string; endDate: string } {
    return {
      startDate: new Date(m.year, m.month - 1, 1).toISOString(),
      endDate: new Date(m.year, m.month, 0, 23, 59, 59, 999).toISOString(),
    };
  }

  openMonthExpenses(m: MonthData): void {
    if (m.expense <= 0) return;
    const { startDate, endDate } = this.monthRange(m);
    this.drill.open({
      title: `${m.label} · spending`, subtitle: 'Expenses that month',
      tone: 'coral', totalLabel: 'Spent', hasPeriod: true, initialParams: { startDate, endDate },
      sorts: TXN_SORTS, defaultSort: 'transactionDate', fetch: this.fetchExpenses,
      fullView: { route: '/expenses', queryParams: { period: 'custom', from: startDate, to: endDate } },
      emptyText: 'No expenses this month',
    });
  }

  openMonthIncome(m: MonthData): void {
    if (m.income <= 0) return;
    const { startDate, endDate } = this.monthRange(m);
    this.drill.open({
      title: `${m.label} · income`, subtitle: 'Income that month',
      tone: 'teal', totalLabel: 'Received', hasPeriod: true, initialParams: { startDate, endDate },
      sorts: TXN_SORTS, defaultSort: 'transactionDate', fetch: this.fetchIncome,
      fullView: { route: '/income', queryParams: { period: 'custom', from: startDate, to: endDate } },
      emptyText: 'No income this month',
    });
  }
}

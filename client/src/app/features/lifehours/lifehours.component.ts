import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, Observable } from 'rxjs';
import { ExpenseService } from '../expenses/services/expense.service';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';
import { Expense, DashboardAnalytics, getCategoryById, ListResult } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'amount' };
const DRILL_SORTS = [{ value: 'amount', label: 'Amount' }, { value: 'date', label: 'Date' }];

interface ExpenseWithHours extends Expense {
  hours: number;
  hoursLabel: string;
}

interface CategoryHours {
  id: string;
  name: string;
  icon: string;
  color: string;
  hours: number;
  total: number;
  pct: number;
}

const LS_INCOME_KEY = 'ft_lifehours_income';
const WORK_HOURS_PER_YEAR = 52 * 40; // 2080 hours

@Component({
  selector: 'app-lifehours',
  standalone: true,
  imports: [DecimalPipe, FormsModule, SkeletonComponent, CurrencyFormatPipe, ProgressBarComponent, TooltipDirective, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Life-Hours Calculator</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Every purchase costs more than money — see how many hours of your life you traded</p>
        </div>
      </div>

      @if (isLoading()) {
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          @for (i of [1,2,3]; track i) { <app-skeleton variant="card" /> }
        </div>
        <app-skeleton variant="card" />
        <app-skeleton variant="card" />
      } @else if (error()) {
        <div class="ft-card text-center">
          <div class="text-4xl mb-3">⚠️</div>
          <p style="color: var(--color-text-muted);" class="text-sm">Failed to load data. Please try again.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      } @else {

        <!-- ── Income Config Panel ── -->
        <div class="ft-card">
          <div class="flex flex-col sm:flex-row sm:items-center gap-4">
            <div class="flex-1">
              <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Your Time Value</p>
              <div class="flex items-center gap-3">
                <div class="ft-field mb-0 flex-1">
                  <label class="ft-label text-xs">Annual Income (₹)</label>
                  <input
                    type="number"
                    class="ft-input"
                    style="font-family: 'JetBrains Mono', monospace;"
                    [ngModel]="annualIncomeInput()"
                    (ngModelChange)="updateIncome($event)"
                    placeholder="e.g. 600000"
                    min="1" />
                </div>
                <div class="text-center flex-shrink-0 pt-4">
                  <div class="text-xs font-semibold mb-1" style="color: var(--color-text-muted);">= Hourly Rate</div>
                  <div class="text-xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #FF5C5C;">
                    {{ hourlyRate() | currencyFormat }}/hr
                  </div>
                </div>
              </div>
            </div>
            <div class="text-xs p-3 rounded-xl flex-shrink-0 max-w-xs" style="background: var(--color-bg-secondary); color: var(--color-text-muted);">
              Based on <strong style="color: var(--color-text-primary);">2,080 working hours/year</strong>
              (52 weeks × 40 hrs). Override with your actual income above.
            </div>
          </div>
        </div>

        <!-- ── Dramatic Hero Stat ── -->
        @if (topCategoryHours()) {
          <div class="ft-card" style="background: linear-gradient(135deg, rgba(255,92,92,0.07), rgba(139,92,246,0.04)); border: 1px solid rgba(255,92,92,0.15); cursor: pointer;"
            ftClickable (click)="openCategoryDrill(topCategoryHours()!.id)" ftTip="See every purchase behind these hours" aria-label="See every purchase behind these hours">
            <div class="flex items-start gap-4">
              <div class="text-4xl">⏱️</div>
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-2" style="color: #FF5C5C;">Life Cost This Month</p>
                <p style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.4rem; color: var(--color-text-primary); line-height: 1.3; letter-spacing: -0.02em;">
                  You traded
                  <span style="color: #FF5C5C;">{{ topCategoryHours()!.hours | number:'1.1-1' }} hours</span>
                  of your life for
                  <span [style.color]="topCategoryHours()!.color">{{ topCategoryHours()!.name }}</span>
                  this month
                </p>
                <p class="text-sm mt-2" style="color: var(--color-text-secondary);">
                  That's {{ (topCategoryHours()!.hours / 8) | number:'1.1-1' }} full work days spent earning money just for this category.
                </p>
              </div>
            </div>
          </div>
        }

        <!-- ── Summary Stats ── -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">

          <div class="ft-card text-center" style="cursor: pointer;" ftClickable (click)="openAllDrill()" ftTip="See every purchase from the last 30 days" aria-label="See every purchase from the last 30 days">
            <div class="text-3xl mb-2">⌛</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Total Hours This Month</div>
            <div class="text-3xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
              {{ totalHours() | number:'1.1-1' }}
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">
              = {{ (totalHours() / 8) | number:'1.1-1' }} work days
            </div>
          </div>

          <div class="ft-card text-center" style="cursor: pointer;" ftClickable (click)="openAllDrill()" ftTip="See every purchase from the last 30 days" aria-label="See every purchase from the last 30 days">
            <div class="text-3xl mb-2">💸</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Total Spent</div>
            <div class="text-3xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
              {{ totalSpent() | currencyFormat }}
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">
              last 30 days · {{ expenses().length }} transactions
            </div>
          </div>

          <div class="ft-card text-center">
            <div class="text-3xl mb-2">📅</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Avg Per Day</div>
            <div class="text-3xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
              {{ (totalHours() / 30) | number:'1.2-2' }} hrs
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">
              {{ (totalSpent() / 30) | currencyFormat }} per day
            </div>
          </div>

        </div>

        <!-- ── Category Breakdown in Hours ── -->
        @if (categoryHours().length > 0) {
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">By Category</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                  Hours Spent by Category
                </h3>
              </div>
              <span class="text-2xl">🏷️</span>
            </div>
            <div class="space-y-4">
              @for (cat of categoryHours(); track cat.id) {
                <div style="cursor: pointer;" ftClickable (click)="openCategoryDrill(cat.id)" ftTip="See the purchases behind these hours" [attr.aria-label]="'See purchases for ' + cat.name">
                  <div class="flex items-center justify-between mb-1.5">
                    <div class="flex items-center gap-2">
                      <span class="text-lg">{{ cat.icon }}</span>
                      <span class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ cat.name }}</span>
                    </div>
                    <div class="flex items-center gap-3">
                      <span class="text-xs" style="color: var(--color-text-muted);">{{ cat.total | currencyFormat }}</span>
                      <span class="text-sm font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                        {{ cat.hours | number:'1.1-1' }} hrs
                      </span>
                    </div>
                  </div>
                  <app-progress-bar [percentage]="cat.pct" [color]="cat.color" [showLabel]="false"></app-progress-bar>
                  <div class="text-xs mt-0.5 text-right" style="color: var(--color-text-muted);">{{ cat.pct | number:'1.0-0' }}% of time spent</div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Top 5 Most Expensive in Life-Hours ── -->
        @if (top5ByHours().length > 0) {
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Biggest Time Costs</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                  Top 5 Life-Hour Expenses
                </h3>
              </div>
              <span class="text-2xl">🏆</span>
            </div>
            <div class="space-y-3">
              @for (exp of top5ByHours(); track exp._id; let idx = $index) {
                <div class="flex items-center gap-3 p-3 rounded-xl" style="border: 1px solid var(--color-border); background: var(--color-bg-secondary); cursor: pointer;"
                  ftClickable (click)="openCategoryDrill(exp.categoryId)" ftTip="See all purchases in this category" [attr.aria-label]="'See all purchases in ' + exp.title + '’s category'">
                  <div class="text-lg font-bold w-6 text-center flex-shrink-0" style="color: var(--color-text-muted);">{{ idx + 1 }}</div>
                  <div class="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                    [style.background]="(getCat(exp.categoryId)?.color ?? '#6B7280') + '20'">
                    {{ getCat(exp.categoryId)?.icon ?? '📦' }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ exp.title }}</div>
                    <div class="text-xs mt-0.5" style="color: var(--color-text-muted);">{{ formatDate(exp.transactionDate) }}</div>
                  </div>
                  <div class="text-right flex-shrink-0">
                    <div class="text-sm font-bold" style="font-family: 'JetBrains Mono', monospace; color: #FF5C5C;">
                      {{ exp.hours | number:'1.1-1' }} hrs
                    </div>
                    <div class="text-xs mt-0.5" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-muted);">
                      {{ exp.amount | currencyFormat }}
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Full Expense List ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">All Transactions</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                Every Purchase in Life-Hours
              </h3>
            </div>
          </div>

          @if (expensesWithHours().length === 0) {
            <div class="py-10 text-center">
              <div class="text-4xl mb-3">🌱</div>
              <p class="text-sm" style="color: var(--color-text-muted);">No expenses in the last 30 days.</p>
            </div>
          } @else {
            <div class="space-y-2">
              @for (exp of expensesWithHours(); track exp._id) {
                <div class="flex items-center gap-3 py-2.5 px-3 rounded-xl transition-colors duration-150"
                  style="border: 1px solid transparent; cursor: pointer;"
                  ftClickable (click)="openCategoryDrill(exp.categoryId)" ftTip="See all purchases in this category"
                  [attr.aria-label]="'See all purchases in ' + exp.title + '’s category'"
                  onmouseenter="this.style.borderColor='var(--color-border)'; this.style.background='var(--color-bg-secondary)'"
                  onmouseleave="this.style.borderColor='transparent'; this.style.background='transparent'">
                  <div class="w-8 h-8 rounded-lg flex items-center justify-center text-base flex-shrink-0"
                    [style.background]="(getCat(exp.categoryId)?.color ?? '#6B7280') + '20'">
                    {{ getCat(exp.categoryId)?.icon ?? '📦' }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-medium truncate" style="color: var(--color-text-primary);">{{ exp.title }}</div>
                    <div class="text-xs" style="color: var(--color-text-muted);">{{ formatDate(exp.transactionDate) }}</div>
                  </div>
                  <div class="text-right flex-shrink-0">
                    <div class="text-sm font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                      {{ exp.hours | number:'1.2-2' }} hrs
                    </div>
                    <div class="text-xs" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-muted);">
                      {{ exp.amount | currencyFormat }}
                    </div>
                  </div>
                </div>
              }
            </div>
          }
        </div>

      }
    </div>
  `,
})
export class LifehoursComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly drill = inject(DrillDownService);

  isLoading = signal(true);
  error = signal(false);
  expenses = signal<Expense[]>([]);
  private dashboard = signal<DashboardAnalytics | null>(null);

  annualIncomeInput = signal<number>(600000);

  ngOnInit(): void {
    // Load persisted income override first
    try {
      const saved = localStorage.getItem(LS_INCOME_KEY);
      if (saved) this.annualIncomeInput.set(Number(saved));
    } catch { /* ignore */ }

    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.error.set(false);

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    forkJoin({
      expenses: this.expenseService.getExpenses({
        limit: 200,
        startDate: startDate.toISOString().slice(0, 10),
        endDate: endDate.toISOString().slice(0, 10),
      }),
      dashboard: this.analyticsService.getDashboard(),
    }).subscribe({
      next: ({ expenses, dashboard }) => {
        this.expenses.set(expenses.items);
        this.dashboard.set(dashboard);

        // Only set income from dashboard if user hasn't manually overridden
        try {
          if (!localStorage.getItem(LS_INCOME_KEY) && dashboard.monthlyIncome > 0) {
            this.annualIncomeInput.set(dashboard.monthlyIncome * 12);
          }
        } catch { /* ignore */ }

        this.isLoading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.isLoading.set(false);
      },
    });
  }

  updateIncome(value: number): void {
    if (value > 0) {
      this.annualIncomeInput.set(value);
      try { localStorage.setItem(LS_INCOME_KEY, String(value)); } catch { /* ignore */ }
    }
  }

  getCat = getCategoryById;

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
  }

  hourlyRate = computed(() => {
    const annual = this.annualIncomeInput();
    return annual > 0 ? annual / WORK_HOURS_PER_YEAR : 0;
  });

  private toHours(amount: number): number {
    const rate = this.hourlyRate();
    return rate > 0 ? amount / rate : 0;
  }

  private toHoursLabel(hours: number): string {
    if (hours < 1) return `${Math.round(hours * 60)} min`;
    if (hours < 8) return `${hours.toFixed(1)} hrs`;
    return `${(hours / 8).toFixed(1)} days`;
  }

  expensesWithHours = computed<ExpenseWithHours[]>(() => {
    const rate = this.hourlyRate();
    if (rate <= 0) return [];
    return this.expenses().map(e => {
      const hours = e.amount / rate;
      return { ...e, hours, hoursLabel: this.toHoursLabel(hours) };
    }).sort((a, b) => b.hours - a.hours);
  });

  totalHours = computed(() => this.expensesWithHours().reduce((s, e) => s + e.hours, 0));

  totalSpent = computed(() => this.expenses().reduce((s, e) => s + e.amount, 0));

  top5ByHours = computed(() => this.expensesWithHours().slice(0, 5));

  categoryHours = computed<CategoryHours[]>(() => {
    const map = new Map<string, CategoryHours>();
    const total = this.totalHours();

    for (const exp of this.expensesWithHours()) {
      const cat = getCategoryById(exp.categoryId);
      if (!cat) continue;
      if (!map.has(cat.id)) {
        map.set(cat.id, { id: cat.id, name: cat.name, icon: cat.icon, color: cat.color, hours: 0, total: 0, pct: 0 });
      }
      const entry = map.get(cat.id)!;
      entry.hours += exp.hours;
      entry.total += exp.amount;
    }

    return Array.from(map.values())
      .map(c => ({ ...c, pct: total > 0 ? (c.hours / total) * 100 : 0 }))
      .sort((a, b) => b.hours - a.hours);
  });

  topCategoryHours = computed(() => {
    const cats = this.categoryHours();
    return cats.length > 0 ? cats[0] : null;
  });

  // ── Drill-downs: hours → the purchases that cost them ───────────────────────
  private expenseRow = (e: Expense): DrillRow => {
    const cat = getCategoryById(e.categoryId);
    const rate = this.hourlyRate();
    const hrs = rate > 0 ? e.amount / rate : 0;
    return {
      _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
      subtitle: `${hrs.toFixed(1)} hrs · ${cat?.name ?? e.categoryId}`,
      glyph: cat?.icon ?? '📦', tone: '#FF5C5C',
    };
  };

  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }

  /** A category (breakdown row / hero / list item) → its purchases in life-hours. */
  openCategoryDrill(categoryId: string): void {
    const cat = getCategoryById(categoryId);
    const rows = this.expenses().filter(e => e.categoryId === categoryId).map(this.expenseRow);
    this.drill.open({
      title: `${cat?.name ?? categoryId} · in life-hours`,
      subtitle: 'Last 30 days',
      tone: 'coral', totalLabel: 'Total spent', hasPeriod: false,
      sorts: DRILL_SORTS, defaultSort: 'amount', fetch: this.inMemoryFetch(rows),
      fullView: { route: '/expenses', queryParams: { categoryId } },
      emptyText: 'No expenses in this category',
    });
  }

  /** Total-hours / total-spent KPI → every purchase that traded your time. */
  openAllDrill(): void {
    const rows = this.expenses().map(this.expenseRow);
    this.drill.open({
      title: 'Every purchase · last 30 days',
      subtitle: `${this.totalHours().toFixed(1)} hours of your life traded`,
      tone: 'coral', totalLabel: 'Total spent', hasPeriod: false,
      sorts: DRILL_SORTS, defaultSort: 'amount', fetch: this.inMemoryFetch(rows),
      fullView: { route: '/expenses' },
      emptyText: 'No expenses in the last 30 days',
    });
  }
}

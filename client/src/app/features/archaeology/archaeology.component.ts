import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { forkJoin, of, Observable } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { ExpenseService } from '../expenses/services/expense.service';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';
import { Expense, DashboardAnalytics, ListResult, getCategoryById } from '../../shared/types/index';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'amount' };
const DRILL_SORTS = [{ value: 'amount', label: 'Amount' }, { value: 'date', label: 'Date' }];

interface PastYearData {
  year: number;
  expenses: Expense[];
  total: number;
  topCategory: string;
  topCategoryIcon: string;
  topCategoryColor: string;
  categoryDist: Record<string, number>;
  categoryPcts: { id: string; name: string; icon: string; color: string; pct: number; total: number }[];
}

interface DriftMetric {
  categoryId: string;
  name: string;
  icon: string;
  color: string;
  nowPct: number;
  thenPct: number;
  drift: number; // positive = spending more now
}

@Component({
  selector: 'app-archaeology',
  standalone: true,
  imports: [DecimalPipe, DatePipe, SkeletonComponent, CurrencyFormatPipe, TooltipDirective, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Expense Archaeology</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">On This Day — your financial history unearthed. See what you spent on this date in past years.</p>
        </div>
      </div>

      <!-- Date Banner -->
      <div class="ft-card flex items-center gap-4" style="border: 1px solid rgba(139,92,246,0.2); background: rgba(139,92,246,0.04);">
        <div class="text-3xl">📅</div>
        <div>
          <p class="text-xs font-bold uppercase tracking-widest mb-0.5" style="color: #8B5CF6;">Excavating Around</p>
          <p style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.25rem; color: var(--color-text-primary);">
            {{ today | date:'MMMM d' }} — ±3 Day Window
          </p>
          <p class="text-xs" style="color: var(--color-text-muted);">Showing spending from {{ windowLabel(-1) }} and {{ windowLabel(-2) }}</p>
        </div>
      </div>

      @if (isLoading()) {
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          @for (i of [1,2]; track i) { <app-skeleton variant="card" /> }
        </div>
        <app-skeleton variant="card" />
        <app-skeleton variant="card" />
      } @else if (error()) {
        <div class="ft-card text-center">
          <div class="text-4xl mb-3">🏺</div>
          <p style="color: var(--color-text-muted);" class="text-sm">Could not load historical data. Please try again.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      } @else {

        <!-- ── Fun Fact Card ── -->
        @if (yearAgoData() && yearAgoData()!.expenses.length > 0) {
          <div class="ft-card" style="background: linear-gradient(135deg, rgba(139,92,246,0.07), rgba(99,102,241,0.04)); border: 1px solid rgba(139,92,246,0.2);">
            <div class="flex items-start gap-4">
              <div class="text-3xl">💡</div>
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: #8B5CF6;">On This Day Last Year</p>
                <p style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.1rem; color: var(--color-text-primary); line-height: 1.4;">
                  You spent
                  <span style="color: #8B5CF6;">{{ yearAgoData()!.total | currencyFormat }}</span>
                  around this date in {{ yearAgoData()!.year }},
                  mostly on
                  <span [style.color]="yearAgoData()!.topCategoryColor">
                    {{ yearAgoData()!.topCategoryIcon }} {{ yearAgoData()!.topCategory }}
                  </span>
                </p>
              </div>
            </div>
          </div>
        } @else if (!isLoading()) {
          <div class="ft-card" style="background: rgba(139,92,246,0.04); border: 1px solid rgba(139,92,246,0.15);">
            <div class="flex items-center gap-4">
              <div class="text-3xl">🌱</div>
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: #8B5CF6;">No History Found</p>
                <p class="text-sm" style="color: var(--color-text-secondary);">
                  No recorded transactions around this date last year. You're building history right now!
                </p>
              </div>
            </div>
          </div>
        }

        <!-- ── Side-by-Side Year Comparison ── -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

          <!-- 1 Year Ago -->
          <div class="ft-card" style="cursor: pointer;" ftClickable (click)="openYearDrill(1)" ftTip="See all transactions from this window" aria-label="See all transactions from one year ago">
            <div class="flex items-center justify-between mb-4">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">1 Year Ago</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary);">
                  {{ yearAgoData()?.year ?? (todayYear - 1) }}
                </h3>
              </div>
              <div class="text-right">
                <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #8B5CF6;">
                  {{ (yearAgoData()?.total ?? 0) | currencyFormat }}
                </div>
                <div class="text-xs" style="color: var(--color-text-muted);">
                  {{ yearAgoData()?.expenses?.length ?? 0 }} transactions
                </div>
              </div>
            </div>

            @if (yearAgoData() && yearAgoData()!.expenses.length > 0) {
              <div class="space-y-2">
                @for (exp of yearAgoData()!.expenses.slice(0, 6); track exp._id) {
                  <div class="flex items-center gap-2.5 py-2 px-2.5 rounded-lg" style="background: var(--color-bg-secondary);">
                    <span class="text-base flex-shrink-0">{{ getCat(exp.categoryId)?.icon ?? '📦' }}</span>
                    <div class="flex-1 min-w-0">
                      <div class="text-sm font-medium truncate" style="color: var(--color-text-primary);">{{ exp.title }}</div>
                      <div class="text-xs" style="color: var(--color-text-muted);">{{ exp.transactionDate | date:'MMM d' }}</div>
                    </div>
                    <div class="text-sm font-bold flex-shrink-0" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                      {{ exp.amount | currencyFormat }}
                    </div>
                  </div>
                }
                @if (yearAgoData()!.expenses.length > 6) {
                  <p class="text-xs text-center pt-1" style="color: var(--color-text-muted);">
                    +{{ yearAgoData()!.expenses.length - 6 }} more transactions
                  </p>
                }
              </div>
            } @else {
              <div class="py-8 text-center">
                <div class="text-3xl mb-2">🌿</div>
                <p class="text-sm" style="color: var(--color-text-muted);">No spending data for this period</p>
              </div>
            }
          </div>

          <!-- 2 Years Ago -->
          <div class="ft-card" style="cursor: pointer;" ftClickable (click)="openYearDrill(2)" ftTip="See all transactions from this window" aria-label="See all transactions from two years ago">
            <div class="flex items-center justify-between mb-4">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">2 Years Ago</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary);">
                  {{ twoYearsAgoData()?.year ?? (todayYear - 2) }}
                </h3>
              </div>
              <div class="text-right">
                <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #6366F1;">
                  {{ (twoYearsAgoData()?.total ?? 0) | currencyFormat }}
                </div>
                <div class="text-xs" style="color: var(--color-text-muted);">
                  {{ twoYearsAgoData()?.expenses?.length ?? 0 }} transactions
                </div>
              </div>
            </div>

            @if (twoYearsAgoData() && twoYearsAgoData()!.expenses.length > 0) {
              <div class="space-y-2">
                @for (exp of twoYearsAgoData()!.expenses.slice(0, 6); track exp._id) {
                  <div class="flex items-center gap-2.5 py-2 px-2.5 rounded-lg" style="background: var(--color-bg-secondary);">
                    <span class="text-base flex-shrink-0">{{ getCat(exp.categoryId)?.icon ?? '📦' }}</span>
                    <div class="flex-1 min-w-0">
                      <div class="text-sm font-medium truncate" style="color: var(--color-text-primary);">{{ exp.title }}</div>
                      <div class="text-xs" style="color: var(--color-text-muted);">{{ exp.transactionDate | date:'MMM d' }}</div>
                    </div>
                    <div class="text-sm font-bold flex-shrink-0" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                      {{ exp.amount | currencyFormat }}
                    </div>
                  </div>
                }
                @if (twoYearsAgoData()!.expenses.length > 6) {
                  <p class="text-xs text-center pt-1" style="color: var(--color-text-muted);">
                    +{{ twoYearsAgoData()!.expenses.length - 6 }} more transactions
                  </p>
                }
              </div>
            } @else {
              <div class="py-8 text-center">
                <div class="text-3xl mb-2">🗿</div>
                <p class="text-sm" style="color: var(--color-text-muted);">No spending data for this period</p>
              </div>
            }
          </div>

        </div>

        <!-- ── Spending Habit Drift ── -->
        @if (driftMetrics().length > 0) {
          <div class="ft-card">
            <div class="flex items-center justify-between mb-2">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Habit Shift Analysis</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                  Your Spending Drift Score
                </h3>
              </div>
              <div class="text-right">
                <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                  {{ driftScore() | number:'1.0-0' }}
                </div>
                <div class="text-xs" style="color: var(--color-text-muted);">drift index</div>
              </div>
            </div>
            <p class="text-xs mb-5" style="color: var(--color-text-muted);">
              How much your category mix shifted vs a year ago. Higher = bigger lifestyle change.
            </p>
            <div class="space-y-4">
              @for (m of driftMetrics(); track m.categoryId) {
                <div style="cursor: pointer;" ftClickable (click)="openPastCategoryDrill(m.categoryId)" ftTip="See last year's spending in this category" [attr.aria-label]="'See last year’s spending in ' + m.name">
                  <div class="flex items-center justify-between mb-1">
                    <div class="flex items-center gap-2">
                      <span class="text-base">{{ m.icon }}</span>
                      <span class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ m.name }}</span>
                    </div>
                    <div class="flex items-center gap-3 text-xs font-bold">
                      <span style="color: var(--color-text-muted);">{{ m.thenPct | number:'1.0-0' }}% → {{ m.nowPct | number:'1.0-0' }}%</span>
                      <span [style.color]="m.drift > 0 ? '#FF5C5C' : '#10B981'">
                        {{ m.drift > 0 ? '▲' : '▼' }} {{ (m.drift | number:'1.0-0') }}pp
                      </span>
                    </div>
                  </div>
                  <!-- Stacked bar: then vs now -->
                  <div class="relative h-5 rounded-lg overflow-hidden" style="background: var(--color-border);">
                    <!-- "Then" bar -->
                    <div class="absolute top-0 left-0 h-full flex items-center"
                      [style.width]="m.thenPct + '%'"
                      [style.background]="m.color + '60'">
                    </div>
                    <!-- "Now" bar outline -->
                    <div class="absolute top-0 left-0 h-full rounded-lg"
                      [style.width]="m.nowPct + '%'"
                      [style.background]="m.color"
                      style="opacity: 0.85;">
                    </div>
                    <div class="absolute inset-0 flex items-center px-2 text-xs font-bold text-white">
                      Now: {{ m.nowPct | number:'1.0-0' }}%
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Memorable Past Transactions Timeline ── -->
        @if (timelineItems().length > 0) {
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Financial Memory Lane</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                  Notable Past Transactions
                </h3>
              </div>
              <span class="text-2xl">🏺</span>
            </div>
            <div class="relative">
              <!-- Timeline line -->
              <div class="absolute left-4 top-0 bottom-0 w-0.5" style="background: var(--color-border);"></div>
              <div class="space-y-4 ml-10">
                @for (item of timelineItems(); track item._id) {
                  <div class="relative">
                    <!-- Dot -->
                    <div class="absolute -left-10 w-4 h-4 rounded-full border-2 top-2 flex items-center justify-center"
                      [style.background]="(getCat(item.categoryId)?.color ?? '#6B7280') + '30'"
                      [style.borderColor]="getCat(item.categoryId)?.color ?? '#6B7280'">
                    </div>
                    <div class="p-3 rounded-xl" style="border: 1px solid var(--color-border); background: var(--color-bg-secondary); cursor: pointer;"
                      ftClickable (click)="openYearDrill(item.yearsAgo)" ftTip="See all transactions from that window" aria-label="See all transactions from that window">
                      <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                          <span class="text-lg">{{ getCat(item.categoryId)?.icon ?? '📦' }}</span>
                          <div>
                            <div class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ item.title }}</div>
                            <div class="text-xs" style="color: var(--color-text-muted);">
                              {{ item.transactionDate | date:'MMM d, yyyy' }} · {{ item.yearsAgo }} year{{ item.yearsAgo > 1 ? 's' : '' }} ago
                            </div>
                          </div>
                        </div>
                        <div class="text-sm font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                          {{ item.amount | currencyFormat }}
                        </div>
                      </div>
                    </div>
                  </div>
                }
              </div>
            </div>
          </div>
        }

      }
    </div>
  `,
})
export class ArchaeologyComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly drill = inject(DrillDownService);

  isLoading = signal(true);
  error = signal(false);

  private yearAgoExpenses = signal<Expense[]>([]);
  private twoYearsAgoExpenses = signal<Expense[]>([]);
  private dashboard = signal<DashboardAnalytics | null>(null);

  readonly today = new Date();
  readonly todayYear = this.today.getFullYear();

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.error.set(false);

    const yearAgoRange = this.buildDateRange(1);
    const twoYearsAgoRange = this.buildDateRange(2);

    forkJoin({
      yearAgo: this.expenseService.getExpenses({ limit: 100, startDate: yearAgoRange.start, endDate: yearAgoRange.end }).pipe(
        catchError(() => of({ items: [] as Expense[], pagination: { total: 0, page: 1, limit: 100, pages: 0 } }))
      ),
      twoYearsAgo: this.expenseService.getExpenses({ limit: 100, startDate: twoYearsAgoRange.start, endDate: twoYearsAgoRange.end }).pipe(
        catchError(() => of({ items: [] as Expense[], pagination: { total: 0, page: 1, limit: 100, pages: 0 } }))
      ),
      dashboard: this.analyticsService.getDashboard().pipe(
        catchError(() => of(null))
      ),
    }).subscribe({
      next: ({ yearAgo, twoYearsAgo, dashboard }) => {
        this.yearAgoExpenses.set(yearAgo.items);
        this.twoYearsAgoExpenses.set(twoYearsAgo.items);
        this.dashboard.set(dashboard);
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.isLoading.set(false);
      },
    });
  }

  private buildDateRange(yearsBack: number): { start: string; end: string } {
    const pivot = new Date(this.today);
    pivot.setFullYear(this.today.getFullYear() - yearsBack);

    const start = new Date(pivot);
    start.setDate(start.getDate() - 3);
    const end = new Date(pivot);
    end.setDate(end.getDate() + 3);

    return {
      start: start.toISOString().slice(0, 10),
      end: end.toISOString().slice(0, 10),
    };
  }

  getCat = getCategoryById;

  windowLabel(yearsBack: number): string {
    const pivot = new Date(this.today);
    pivot.setFullYear(this.today.getFullYear() + yearsBack);
    const s = new Date(pivot); s.setDate(s.getDate() - 3);
    const e = new Date(pivot); e.setDate(e.getDate() + 3);
    return `${s.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })} – ${e.toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }

  private buildPastYearData(expenses: Expense[], yearsBack: number): PastYearData | null {
    if (expenses.length === 0) return null;

    const year = this.todayYear - yearsBack;
    const total = expenses.reduce((s, e) => s + e.amount, 0);

    const catMap = new Map<string, number>();
    for (const exp of expenses) {
      catMap.set(exp.categoryId, (catMap.get(exp.categoryId) ?? 0) + exp.amount);
    }

    const sortedCats = Array.from(catMap.entries()).sort((a, b) => b[1] - a[1]);
    const topCatId = sortedCats[0]?.[0] ?? '';
    const topCat = getCategoryById(topCatId);

    const categoryPcts = sortedCats.map(([id, amt]) => {
      const cat = getCategoryById(id);
      return {
        id,
        name: cat?.name ?? 'Other',
        icon: cat?.icon ?? '📦',
        color: cat?.color ?? '#6B7280',
        total: amt,
        pct: total > 0 ? (amt / total) * 100 : 0,
      };
    });

    return {
      year,
      expenses,
      total,
      topCategory: topCat?.name ?? 'Other',
      topCategoryIcon: topCat?.icon ?? '📦',
      topCategoryColor: topCat?.color ?? '#6B7280',
      categoryDist: Object.fromEntries(catMap.entries()),
      categoryPcts,
    };
  }

  yearAgoData = computed(() => {
    const data = this.buildPastYearData(this.yearAgoExpenses(), 1);
    if (!data && this.yearAgoExpenses().length === 0) {
      // Return empty shell so template can show year label
      return { year: this.todayYear - 1, expenses: [], total: 0, topCategory: '', topCategoryIcon: '', topCategoryColor: '', categoryDist: {}, categoryPcts: [] };
    }
    return data;
  });

  twoYearsAgoData = computed(() => {
    const data = this.buildPastYearData(this.twoYearsAgoExpenses(), 2);
    if (!data && this.twoYearsAgoExpenses().length === 0) {
      return { year: this.todayYear - 2, expenses: [], total: 0, topCategory: '', topCategoryIcon: '', topCategoryColor: '', categoryDist: {}, categoryPcts: [] };
    }
    return data;
  });

  // Drift: compare yearAgoData category % vs now (from dashboard topCategories)
  driftMetrics = computed<DriftMetric[]>(() => {
    const past = this.yearAgoData();
    const d = this.dashboard();
    if (!past || past.expenses.length === 0 || !d || d.topCategories.length === 0) return [];

    const nowMap = new Map<string, number>();
    const nowTotal = d.topCategories.reduce((s, c) => s + c.total, 0);
    for (const c of d.topCategories) {
      nowMap.set(c.categoryId, nowTotal > 0 ? (c.total / nowTotal) * 100 : 0);
    }

    const thenTotal = past.expenses.reduce((s, e) => s + e.amount, 0);
    const thenMap = new Map<string, number>();
    for (const [catId, amt] of Object.entries(past.categoryDist)) {
      thenMap.set(catId, thenTotal > 0 ? (amt / thenTotal) * 100 : 0);
    }

    // Union all category IDs
    const allIds = new Set([...nowMap.keys(), ...thenMap.keys()]);
    const metrics: DriftMetric[] = [];

    for (const id of allIds) {
      const cat = getCategoryById(id);
      if (!cat) continue;
      const nowPct = nowMap.get(id) ?? 0;
      const thenPct = thenMap.get(id) ?? 0;
      const drift = nowPct - thenPct;
      if (Math.abs(drift) < 2) continue; // filter noise
      metrics.push({ categoryId: id, name: cat.name, icon: cat.icon, color: cat.color, nowPct, thenPct, drift });
    }

    return metrics.sort((a, b) => Math.abs(b.drift) - Math.abs(a.drift)).slice(0, 6);
  });

  driftScore = computed(() => {
    // Sum of absolute drifts / 2
    const total = this.driftMetrics().reduce((s, m) => s + Math.abs(m.drift), 0);
    return total / 2;
  });

  // ── Drill-downs: unearthed figures → the past transactions behind them ──────
  private expenseRow = (e: Expense): DrillRow => {
    const cat = getCategoryById(e.categoryId);
    return {
      _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
      subtitle: cat?.name ?? e.categoryId, glyph: cat?.icon ?? '📦', tone: '#8B5CF6',
    };
  };

  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }

  private openDrill(title: string, subtitle: string, expenses: Expense[]): void {
    this.drill.open({
      title, subtitle, tone: 'violet', totalLabel: 'Total spent', hasPeriod: false,
      sorts: DRILL_SORTS, defaultSort: 'amount', fetch: this.inMemoryFetch(expenses.map(this.expenseRow)),
      fullView: { route: '/expenses' },
      emptyText: 'No transactions in this window',
    });
  }

  /** A past year's "on this day" window → every transaction in it. */
  openYearDrill(yearsBack: number): void {
    const exps = yearsBack === 1 ? this.yearAgoExpenses() : this.twoYearsAgoExpenses();
    const year = this.todayYear - yearsBack;
    this.openDrill(`Around this date · ${year}`, `±3 days · ${exps.length} transactions`, exps);
  }

  /** A drift category → its transactions from a year ago (the "then" side). */
  openPastCategoryDrill(categoryId: string): void {
    const cat = getCategoryById(categoryId);
    this.openDrill(`${cat?.name ?? categoryId} · ${this.todayYear - 1}`, 'A year ago, around this date',
      this.yearAgoExpenses().filter(e => e.categoryId === categoryId));
  }

  timelineItems = computed(() => {
    const y1 = (this.yearAgoExpenses() ?? []).map(e => ({ ...e, yearsAgo: 1 }));
    const y2 = (this.twoYearsAgoExpenses() ?? []).map(e => ({ ...e, yearsAgo: 2 }));
    return [...y1, ...y2]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10);
  });
}

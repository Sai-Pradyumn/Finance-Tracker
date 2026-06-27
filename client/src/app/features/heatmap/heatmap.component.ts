import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ExpenseService } from '../expenses/services/expense.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { Expense, ListResult, getCategoryById } from '../../shared/types/index';
import { BannerHeroComponent } from '../../shared/components/banner-hero/banner-hero.component';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'date' };
const DRILL_SORTS = [{ value: 'date', label: 'Date' }, { value: 'amount', label: 'Amount' }];

interface DayCell {
  date: string;
  display: string;
  amount: number;
  count: number;
  intensity: number;
  month: number;
  year: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  topCategory?: string;
}

interface MonthBlock {
  label: string;
  year: number;
  month: number;
  days: DayCell[];
}

const CATEGORY_FILTERS = [
  { id: 'all', label: 'All', color: '#FF5C5C' },
  { id: 'food', label: 'Food', color: '#F97316', categories: ['food_dining', 'groceries', 'food_delivery', 'coffee', 'dining_out', 'bar'] },
  { id: 'transport', label: 'Transport', color: '#3B82F6', categories: ['transport', 'fuel', 'cab', 'public_transport', 'flight'] },
  { id: 'shopping', label: 'Shopping', color: '#EC4899', categories: ['shopping', 'clothing', 'electronics', 'appliances'] },
  { id: 'entertainment', label: 'Fun', color: '#8B5CF6', categories: ['entertainment', 'movies', 'gaming', 'streaming', 'events', 'sports'] },
  { id: 'health', label: 'Health', color: '#10B981', categories: ['health', 'pharmacy', 'gym', 'dental', 'mental_health'] },
];

@Component({
  selector: 'app-heatmap',
  standalone: true,
  imports: [SkeletonComponent, CurrencyFormatPipe, BannerHeroComponent, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Banner ── -->
      <app-banner-hero
        gradient="coral"
        eyebrow="Intelligence"
        title="Spending Heatmap"
        subtitle="Your spending intensity across the year — darker means higher spend">
      </app-banner-hero>

      @if (isLoading()) {
        <app-skeleton variant="card" />
      } @else {

        <!-- ── Stats Row ── -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="ft-card text-center">
            <div class="text-2xl mb-1">🔥</div>
            <div class="text-lg font-bold font-mono" style="color: #EF4444;">{{ hottest().display ?? '—' }}</div>
            <div class="text-xs mt-0.5" style="color: var(--color-text-muted);">Hottest Day</div>
            <div class="text-xs font-semibold mt-1" style="color: var(--color-text-primary);">{{ hottest().amount | currencyFormat }}</div>
          </div>
          <div class="ft-card text-center">
            <div class="text-2xl mb-1">❄️</div>
            <div class="text-lg font-bold font-mono" style="color: #3B82F6;">{{ coldest().display ?? '—' }}</div>
            <div class="text-xs mt-0.5" style="color: var(--color-text-muted);">Lightest Day</div>
            <div class="text-xs font-semibold mt-1" style="color: var(--color-text-primary);">{{ coldest().amount | currencyFormat }}</div>
          </div>
          <div class="ft-card text-center">
            <div class="text-2xl mb-1">📊</div>
            <div class="text-lg font-bold font-mono" style="color: var(--color-text-primary);">{{ activeDaysCount() }}</div>
            <div class="text-xs mt-0.5" style="color: var(--color-text-muted);">Active Days</div>
            <div class="text-xs font-semibold mt-1" style="color: var(--color-text-primary);">with spending</div>
          </div>
          <div class="ft-card text-center">
            <div class="text-2xl mb-1">📅</div>
            <div class="text-lg font-bold font-mono" style="color: #F59E0B;">{{ avgDailySpend() | currencyFormat }}</div>
            <div class="text-xs mt-0.5" style="color: var(--color-text-muted);">Avg Daily Spend</div>
            <div class="text-xs font-semibold mt-1" style="color: var(--color-text-primary);">on active days</div>
          </div>
        </div>

        <!-- ── Category Filter ── -->
        <div class="flex items-center gap-2 flex-wrap">
          @for (f of categoryFilters; track f.id) {
            <button
              class="px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 border"
              [style.borderColor]="activeFilter() === f.id ? f.color : 'var(--color-border)'"
              [style.background]="activeFilter() === f.id ? f.color + '18' : 'var(--color-bg-secondary)'"
              [style.color]="activeFilter() === f.id ? f.color : 'var(--color-text-muted)'"
              (click)="activeFilter.set(f.id)">
              {{ f.label }}
            </button>
          }
        </div>

        <!-- ── Heatmap Grid ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
              Last 12 Months
            </h3>
            <!-- Legend -->
            <div class="flex items-center gap-2">
              <span class="text-xs" style="color: var(--color-text-muted);">Less</span>
              @for (shade of legendShades; track shade) {
                <div class="w-3 h-3 rounded-sm" [style.background]="shade"></div>
              }
              <span class="text-xs" style="color: var(--color-text-muted);">More</span>
            </div>
          </div>

          <!-- Day labels -->
          <div class="flex gap-1 mb-1 pl-10">
            @for (d of dayLabels; track d) {
              <div class="text-[9px] font-semibold flex-1 text-center" style="color: var(--color-text-muted); min-width: 11px; max-width: 16px;">
                {{ d }}
              </div>
            }
          </div>

          <!-- Month rows -->
          <div class="space-y-1 overflow-x-auto">
            @for (month of monthBlocks(); track month.label) {
              <div class="flex items-center gap-1">
                <div class="text-[10px] font-semibold w-9 flex-shrink-0 text-right pr-1"
                  style="color: var(--color-text-muted);">{{ month.label }}</div>
                @for (cell of month.days; track cell.date) {
                  <div
                    class="rounded-sm transition-all duration-150 hover:scale-125 flex-shrink-0 relative group"
                    [class.cursor-pointer]="cell.amount > 0"
                    style="width: 13px; height: 13px; min-width: 13px;"
                    [style.background]="cellBackground(cell)"
                    [style.border]="cell.isToday ? '1.5px solid #FF5C5C' : 'none'"
                    [ftClickable]="cell.amount > 0"
                    (click)="openDay(cell)"
                    [attr.aria-label]="cell.amount > 0 ? (cell.display + ': ' + fmtTip(cell.amount) + ', ' + cell.count + ' transactions') : null"
                    [title]="cell.amount > 0 ? (cell.display + ': ' + fmtTip(cell.amount) + ' (' + cell.count + ' txn)') : cell.display + ': No spending'">
                  </div>
                }
              </div>
            }
          </div>

          <!-- Weekend pattern note -->
          @if (weekendTotal() > weekdayAvg() * 1.3) {
            <div class="mt-4 p-3 rounded-xl flex items-start gap-2 text-xs"
              style="background: rgba(245,158,11,0.08); border: 1px solid rgba(245,158,11,0.2);">
              <span>🎉</span>
              <span style="color: var(--color-text-secondary);">
                Weekend spending averages {{ weekendTotal() | currencyFormat }}/day — significantly higher than weekday average of {{ weekdayAvg() | currencyFormat }}/day.
              </span>
            </div>
          }
        </div>

        <!-- ── Monthly Summary ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Trend</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Monthly Intensity</h3>
            </div>
            <span class="text-2xl">📈</span>
          </div>

          <div class="flex items-end gap-1.5 h-24">
            @for (mb of monthBars(); track mb.label) {
              <button type="button" class="flex-1 flex flex-col items-center gap-1 min-w-0 group"
                [class.cursor-pointer]="mb.total > 0"
                [style.cursor]="mb.total > 0 ? 'pointer' : 'default'"
                [title]="mb.label + ' ' + mb.year + ': ' + fmtTip(mb.total)"
                (click)="openMonth(mb.year, mb.month, mb.label)">
                <div class="w-full rounded-t-sm transition-all duration-700 relative group-hover:brightness-110"
                  [style.height]="mb.heightPct + '%'"
                  [style.background]="mb.isCurrentMonth ? '#FF5C5C' : 'linear-gradient(180deg, #FF5C5C80, #FF5C5C30)'"
                  style="min-height: 4px; max-height: 100%;">
                </div>
                <div class="text-[9px] font-semibold truncate w-full text-center" style="color: var(--color-text-muted);">
                  {{ mb.label }}
                </div>
              </button>
            }
          </div>
        </div>

      }
    </div>
  `,
})
export class HeatmapComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly drill = inject(DrillDownService);

  isLoading = signal(true);
  private expenses = signal<Expense[]>([]);
  activeFilter = signal('all');

  readonly categoryFilters = CATEGORY_FILTERS;

  readonly legendShades = [
    'var(--color-border)',
    '#FF5C5C30', '#FF5C5C60', '#FF5C5C90', '#FF5C5C',
  ];

  readonly dayLabels = ['1', '4', '7', '10', '13', '16', '19', '22', '25', '28', '31'];

  ngOnInit(): void {
    const end = new Date();
    const start = new Date(end);
    start.setMonth(start.getMonth() - 12);

    this.expenseService.getExpenses({
      limit: 500,
      startDate: start.toISOString().split('T')[0],
      endDate: end.toISOString().split('T')[0],
      sortBy: 'transactionDate',
      sortOrder: 'asc',
    }).subscribe({
      next: r => { this.expenses.set(r.items); this.isLoading.set(false); },
      error: () => this.isLoading.set(false),
    });
  }

  fmtTip(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  // ── Drill-down: a day cell / month bar → exactly its transactions ────────────
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name,
    glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });

  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }

  openDay(cell: DayCell): void {
    if (cell.amount <= 0) return;
    const rows = this.filteredExpenses()
      .filter(e => e.transactionDate.split('T')[0] === cell.date)
      .map(this.expenseRow);
    const label = this.activeFilter() === 'all' ? '' : ` · ${CATEGORY_FILTERS.find(f => f.id === this.activeFilter())?.label}`;
    this.drill.open({
      title: `${cell.display} · spending`,
      subtitle: `${cell.count} transaction${cell.count !== 1 ? 's' : ''}${label}`,
      tone: 'coral',
      totalLabel: 'Spent that day',
      hasPeriod: false,
      sorts: DRILL_SORTS,
      defaultSort: 'amount',
      fetch: this.inMemoryFetch(rows),
      fullView: { route: '/expenses', queryParams: { period: 'custom', from: cell.date, to: cell.date } },
      emptyText: 'No spending on this day',
    });
  }

  openMonth(year: number, month: number, label: string): void {
    const rows = this.filteredExpenses().filter(e => {
      const d = new Date(e.transactionDate);
      return d.getFullYear() === year && d.getMonth() === month;
    }).map(this.expenseRow);
    if (!rows.length) return;
    const startDate = new Date(year, month, 1).toISOString();
    const endDate = new Date(year, month + 1, 0, 23, 59, 59, 999).toISOString();
    this.drill.open({
      title: `${label} ${year} · spending`,
      tone: 'coral',
      totalLabel: 'Total spent',
      hasPeriod: false,
      sorts: DRILL_SORTS,
      defaultSort: 'date',
      fetch: this.inMemoryFetch(rows),
      fullView: { route: '/expenses', queryParams: { period: 'custom', from: startDate, to: endDate } },
      emptyText: 'No spending this month',
    });
  }

  private filteredExpenses = computed(() => {
    const filter = this.activeFilter();
    if (filter === 'all') return this.expenses();
    const cats = CATEGORY_FILTERS.find(f => f.id === filter)?.categories ?? [];
    return this.expenses().filter(e => cats.includes(e.categoryId));
  });

  private spendByDay = computed<Map<string, { amount: number; count: number; topCat?: string }>>(() => {
    const map = new Map<string, { amount: number; count: number; cats: Record<string, number> }>();
    for (const e of this.filteredExpenses()) {
      const key = e.transactionDate.split('T')[0];
      const existing = map.get(key) ?? { amount: 0, count: 0, cats: {} };
      existing.amount += e.amount;
      existing.count += 1;
      existing.cats[e.categoryId] = (existing.cats[e.categoryId] ?? 0) + e.amount;
      map.set(key, existing);
    }
    const result = new Map<string, { amount: number; count: number; topCat?: string }>();
    for (const [k, v] of map) {
      const topCat = Object.entries(v.cats).sort((a, b) => b[1] - a[1])[0]?.[0];
      result.set(k, { amount: v.amount, count: v.count, topCat });
    }
    return result;
  });

  private maxDayAmount = computed(() => {
    let max = 0;
    for (const v of this.spendByDay().values()) { if (v.amount > max) max = v.amount; }
    return max || 1;
  });

  monthBlocks = computed<MonthBlock[]>(() => {
    const today = new Date();
    const blocks: MonthBlock[] = [];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    for (let m = 11; m >= 0; m--) {
      const d = new Date(today.getFullYear(), today.getMonth() - m, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const days: DayCell[] = [];

      for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        const key = date.toISOString().split('T')[0];
        const spend = this.spendByDay().get(key);
        const amount = spend?.amount ?? 0;
        const intensity = Math.round((amount / this.maxDayAmount()) * 100);
        const isToday = key === today.toISOString().split('T')[0];
        const dow = date.getDay();
        days.push({
          date: key,
          display: date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
          amount,
          count: spend?.count ?? 0,
          intensity,
          month,
          year,
          isCurrentMonth: month === today.getMonth() && year === today.getFullYear(),
          isToday,
          isWeekend: dow === 0 || dow === 6,
          topCategory: spend?.topCat,
        });
      }
      blocks.push({ label: months[month], year, month, days });
    }
    return blocks;
  });

  cellBackground(cell: DayCell): string {
    if (cell.amount === 0) return 'var(--color-border)';
    const i = cell.intensity;
    const filter = this.activeFilter();
    const cfg = CATEGORY_FILTERS.find(f => f.id === filter) ?? CATEGORY_FILTERS[0];
    const hex = cfg.color;
    if (i < 20) return hex + '30';
    if (i < 40) return hex + '55';
    if (i < 70) return hex + '88';
    if (i < 90) return hex + 'BB';
    return hex;
  }

  hottest = computed(() => {
    const cells = this.monthBlocks().flatMap(m => m.days).filter(d => d.amount > 0);
    return cells.sort((a, b) => b.amount - a.amount)[0];
  });

  coldest = computed(() => {
    const cells = this.monthBlocks().flatMap(m => m.days).filter(d => d.amount > 0);
    return cells.sort((a, b) => a.amount - b.amount)[0];
  });

  activeDaysCount = computed(() =>
    this.monthBlocks().flatMap(m => m.days).filter(d => d.amount > 0).length
  );

  avgDailySpend = computed(() => {
    const days = this.monthBlocks().flatMap(m => m.days).filter(d => d.amount > 0);
    if (days.length === 0) return 0;
    return Math.round(days.reduce((s, d) => s + d.amount, 0) / days.length);
  });

  weekendTotal = computed(() => {
    const weekend = this.monthBlocks().flatMap(m => m.days).filter(d => d.isWeekend && d.amount > 0);
    if (!weekend.length) return 0;
    return Math.round(weekend.reduce((s, d) => s + d.amount, 0) / weekend.length);
  });

  weekdayAvg = computed(() => {
    const weekdays = this.monthBlocks().flatMap(m => m.days).filter(d => !d.isWeekend && d.amount > 0);
    if (!weekdays.length) return 0;
    return Math.round(weekdays.reduce((s, d) => s + d.amount, 0) / weekdays.length);
  });

  monthBars = computed(() => {
    const blocks = this.monthBlocks();
    const totals = blocks.map(b => ({
      label: b.label,
      year: b.year,
      month: b.month,
      total: b.days.reduce((s, d) => s + d.amount, 0),
      isCurrentMonth: b.month === new Date().getMonth() && b.year === new Date().getFullYear(),
    }));
    const max = Math.max(...totals.map(t => t.total)) || 1;
    return totals.map(t => ({
      ...t,
      heightPct: Math.round((t.total / max) * 100),
    }));
  });
}

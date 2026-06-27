import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe } from '@angular/common';
import { ExpenseService } from '../expenses/services/expense.service';
import { IncomeService } from '../income/services/income.service';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';
import { getCategoryById, getIncomeSourceByValue, PAYMENT_METHODS } from '../../shared/types/index';
import { forkJoin } from 'rxjs';

type FilterType = 'all' | 'expense' | 'income';

interface TimelineTransaction {
  id: string;
  title: string;
  amount: number;
  type: 'expense' | 'income';
  categoryId?: string;
  source?: string;
  transactionDate: string;
  icon: string;
  color: string;
  paymentMethod?: string;
}

interface TimelineDay {
  label: string;    // "Today", "Yesterday", "Monday", "May 10"
  date: string;     // YYYY-MM-DD
  totalExpenses: number;
  totalIncome: number;
  net: number;
  transactions: TimelineTransaction[];
}

interface DateChip {
  date: string;     // YYYY-MM-DD
  dayLetter: string;
  dayNumber: number;
}

function toYYYYMMDD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDayLabel(dateStr: string): string {
  const today = toYYYYMMDD(new Date());
  const yesterday = toYYYYMMDD(new Date(Date.now() - 86400000));
  if (dateStr === today) return 'Today';
  if (dateStr === yesterday) return 'Yesterday';

  const diffDays = Math.round((new Date(today).getTime() - new Date(dateStr).getTime()) / 86400000);
  if (diffDays <= 6) {
    return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' });
  }
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function paymentMethodLabel(value: string): string {
  return PAYMENT_METHODS.find(p => p.value === value)?.label ?? value;
}

@Component({
  selector: 'app-timeline',
  standalone: true,
  imports: [DatePipe, SkeletonComponent, CurrencyFormatPipe, TooltipDirective, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Journal</span>
          <h1 class="ft-page-title">Timeline</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Your financial journal</p>
        </div>
        <!-- Calendar icon -->
        <div class="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style="background: rgba(255,92,92,0.1); border: 1px solid rgba(255,92,92,0.2);">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
      </div>
      </div>

      <!-- ── Date Scroll Strip ── -->
      @if (!isLoading()) {
        <div class="ft-card !p-3">
          <div class="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            @for (chip of dateChips(); track chip.date) {
              <button
                class="flex-shrink-0 flex flex-col items-center gap-0.5 px-3 py-2 rounded-xl transition-all duration-150"
                [style.background]="selectedDate() === chip.date ? '#FF5C5C' : 'var(--color-bg-secondary)'"
                [style.color]="selectedDate() === chip.date ? '#fff' : 'var(--color-text-secondary)'"
                [style.boxShadow]="selectedDate() === chip.date ? '0 3px 12px rgba(255,92,92,0.3)' : 'none'"
                (click)="selectDate(chip.date)"
              >
                <span style="font-size: 0.625rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.8;">
                  {{ chip.dayLetter }}
                </span>
                <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.9375rem; font-weight: 700; line-height: 1;">
                  {{ chip.dayNumber }}
                </span>
              </button>
            }
          </div>
        </div>
      }

      <!-- ── Daily Summary Strip ── -->
      @if (!isLoading() && selectedDaySummary()) {
        <div class="ft-card !p-4 animate-fade-in">
          <p style="font-size: 0.625rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: var(--color-text-muted); margin-bottom: 0.75rem;">
            {{ selectedDayLabel() }} · Summary
          </p>
          <div class="flex items-center gap-4 flex-wrap">
            <div class="flex-1 min-w-[80px]">
              <div style="font-size: 0.6875rem; color: var(--color-text-muted); margin-bottom: 0.125rem;">Spent</div>
              <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.125rem; font-weight: 700; color: #FF5C5C; letter-spacing: -0.02em;">
                {{ selectedDaySummary()!.totalExpenses | currencyFormat }}
              </div>
            </div>
            <div style="width: 1px; height: 32px; background: var(--color-border);"></div>
            <div class="flex-1 min-w-[80px]">
              <div style="font-size: 0.6875rem; color: var(--color-text-muted); margin-bottom: 0.125rem;">Earned</div>
              <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.125rem; font-weight: 700; color: #10b981; letter-spacing: -0.02em;">
                {{ selectedDaySummary()!.totalIncome | currencyFormat }}
              </div>
            </div>
            <div style="width: 1px; height: 32px; background: var(--color-border);"></div>
            <div class="flex-1 min-w-[80px]">
              <div style="font-size: 0.6875rem; color: var(--color-text-muted); margin-bottom: 0.125rem;">Net</div>
              <div
                style="font-family: 'JetBrains Mono', monospace; font-size: 1.125rem; font-weight: 700; letter-spacing: -0.02em;"
                [style.color]="selectedDaySummary()!.net >= 0 ? '#10b981' : '#FF5C5C'"
              >
                {{ selectedDaySummary()!.net >= 0 ? '+' : '' }}{{ selectedDaySummary()!.net | currencyFormat }}
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ── Filter Tabs ── -->
      @if (!isLoading()) {
        <div class="flex items-center gap-1.5 p-1 rounded-xl" style="background: var(--color-bg-secondary); display: inline-flex;">
          @for (tab of filterTabs; track tab.value) {
            <button
              class="px-4 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150"
              [style.background]="activeFilter() === tab.value ? '#FF5C5C' : 'transparent'"
              [style.color]="activeFilter() === tab.value ? '#fff' : 'var(--color-text-muted)'"
              [style.boxShadow]="activeFilter() === tab.value ? '0 2px 8px rgba(255,92,92,0.3)' : 'none'"
              (click)="setFilter(tab.value)"
            >
              {{ tab.label }}
            </button>
          }
        </div>
      }

      <!-- ── Loading skeleton ── -->
      @if (isLoading()) {
        <div class="space-y-4">
          @for (i of [1,2,3]; track i) {
            <app-skeleton variant="table" />
          }
        </div>
      }

      <!-- ── Empty state ── -->
      @if (!isLoading() && filteredDays().length === 0) {
        <div class="ft-card text-center py-12">
          <div class="text-4xl mb-3">📅</div>
          <p style="font-weight: 600; color: var(--color-text-primary);">No transactions found</p>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">
            @if (activeFilter() !== 'all') {
              Try switching to "All" filter
            } @else {
              Start adding transactions to see your timeline
            }
          </p>
        </div>
      }

      <!-- ── Timeline ── -->
      @if (!isLoading() && filteredDays().length > 0) {
        <div class="relative">
          <!-- Vertical timeline line -->
          <div class="absolute left-[22px] top-8 bottom-0 w-0.5" style="background: var(--color-border);"></div>

          <div class="space-y-8">
            @for (day of filteredDays(); track day.date) {
              <div class="relative">

                <!-- ── Date header ── -->
                <div class="flex items-center gap-4 mb-4">
                  <!-- Timeline dot (calendar) -->
                  <div class="relative flex-shrink-0 z-10">
                    <div class="w-11 h-11 rounded-xl flex items-center justify-center"
                      style="background: var(--color-surface); border: 2px solid var(--color-border); box-shadow: 0 0 0 3px var(--color-bg);">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                        <line x1="16" y1="2" x2="16" y2="6"/>
                        <line x1="8" y1="2" x2="8" y2="6"/>
                        <line x1="3" y1="10" x2="21" y2="10"/>
                      </svg>
                    </div>
                  </div>
                  <!-- Date label -->
                  <div>
                    <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); letter-spacing: -0.01em;">
                      {{ day.label }}
                    </h3>
                    <p style="font-size: 0.6875rem; color: var(--color-text-muted);">
                      {{ day.date | date:'MMM d, yyyy' }}
                    </p>
                  </div>
                  <!-- Day totals pill -->
                  <div class="ml-auto flex items-center gap-2 flex-wrap justify-end">
                    @if (day.totalExpenses > 0) {
                      <span class="badge badge-red" style="font-family: 'JetBrains Mono', monospace; font-size: 0.6875rem;">
                        -{{ day.totalExpenses | currencyFormat }}
                      </span>
                    }
                    @if (day.totalIncome > 0) {
                      <span class="badge badge-green" style="font-family: 'JetBrains Mono', monospace; font-size: 0.6875rem;">
                        +{{ day.totalIncome | currencyFormat }}
                      </span>
                    }
                  </div>
                </div>

                <!-- ── Transactions list ── -->
                <div class="ml-14 space-y-2">
                  @for (tx of day.transactions; track tx.id) {
                    <div class="relative flex items-start gap-4 card !p-4 transition-all duration-150 hover:shadow-md"
                      style="cursor: pointer;" ftClickable (click)="openTransaction(tx)"
                      [ftTip]="tx.type === 'income' ? 'Open in Income' : 'Open in Expenses'"
                      [attr.aria-label]="(tx.type === 'income' ? 'Open in Income: ' : 'Open in Expenses: ') + tx.title">

                      <!-- Category / source icon circle -->
                      <div class="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                        [style.background]="tx.color + '18'">
                        {{ tx.icon }}
                      </div>

                      <!-- Content -->
                      <div class="flex-1 min-w-0">
                        <div class="flex items-start justify-between gap-2">
                          <div class="min-w-0">
                            <h4 class="truncate" style="font-weight: 600; font-size: 0.875rem; color: var(--color-text-primary); letter-spacing: -0.01em;">
                              {{ tx.title }}
                            </h4>
                            <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 1px;">
                              @if (tx.type === 'expense' && tx.categoryId) {
                                {{ getCategoryName(tx.categoryId) }}
                              } @else if (tx.type === 'income' && tx.source) {
                                {{ getSourceName(tx.source) }}
                              }
                              <span class="mx-1">·</span>
                              {{ tx.transactionDate | date:'h:mm a' }}
                            </p>
                          </div>
                          <!-- Amount -->
                          <div class="flex-shrink-0 text-right">
                            <div
                              style="font-family: 'JetBrains Mono', monospace; font-size: 0.9375rem; font-weight: 700; letter-spacing: -0.02em;"
                              [style.color]="tx.type === 'expense' ? '#FF5C5C' : '#10b981'"
                            >
                              {{ tx.type === 'expense' ? '-' : '+' }}{{ tx.amount | currencyFormat }}
                            </div>
                            @if (tx.paymentMethod) {
                              <span class="badge" style="font-size: 0.5625rem; margin-top: 3px; display: inline-block;">
                                {{ paymentLabel(tx.paymentMethod) }}
                              </span>
                            }
                          </div>
                        </div>
                      </div>
                    </div>
                  }
                </div>

                <!-- ── Day total bar ── -->
                <div class="ml-14 mt-3 px-4 py-2.5 rounded-xl flex items-center justify-between"
                  style="background: var(--color-bg-secondary);">
                  <span style="font-size: 0.6875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-text-muted);">
                    Day total · {{ day.transactions.length }} transaction{{ day.transactions.length !== 1 ? 's' : '' }}
                  </span>
                  <span
                    style="font-family: 'JetBrains Mono', monospace; font-size: 0.8125rem; font-weight: 700; letter-spacing: -0.02em;"
                    [style.color]="day.net >= 0 ? '#10b981' : '#FF5C5C'"
                  >
                    {{ day.net >= 0 ? '+' : '' }}{{ day.net | currencyFormat }}
                  </span>
                </div>

              </div>
            }
          </div>
        </div>
      }

    </div>
  `,
})
export class TimelineComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly incomeService = inject(IncomeService);
  private readonly router = inject(Router);

  /** Cross-link a journal entry to its full record in Expenses/Income. */
  openTransaction(tx: TimelineTransaction): void {
    const route = tx.type === 'income' ? '/income' : '/expenses';
    this.router.navigate([route], { queryParams: { q: tx.title } });
  }

  readonly isLoading = signal(true);
  readonly activeFilter = signal<FilterType>('all');
  readonly selectedDate = signal<string>('');

  private readonly allDays = signal<TimelineDay[]>([]);

  readonly filterTabs: { value: FilterType; label: string }[] = [
    { value: 'all',     label: 'All'      },
    { value: 'expense', label: 'Expenses' },
    { value: 'income',  label: 'Income'   },
  ];

  readonly dateChips = computed<DateChip[]>(() => {
    const chips: DateChip[] = [];
    const dayLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      chips.push({
        date: toYYYYMMDD(d),
        dayLetter: dayLetters[d.getDay()],
        dayNumber: d.getDate(),
      });
    }
    return chips;
  });

  readonly filteredDays = computed(() => {
    const filter = this.activeFilter();
    const days = this.allDays();
    const sel = this.selectedDate();

    let result = days;

    // Filter by selected date if set
    if (sel) {
      result = days.filter(d => d.date === sel);
    }

    if (filter === 'all') return result;

    // Filter transactions within each day
    return result
      .map(day => ({
        ...day,
        transactions: day.transactions.filter(t => t.type === filter),
        totalExpenses: filter === 'expense' ? day.totalExpenses : 0,
        totalIncome:   filter === 'income'  ? day.totalIncome   : 0,
        net: filter === 'expense' ? -day.totalExpenses : filter === 'income' ? day.totalIncome : day.net,
      }))
      .filter(day => day.transactions.length > 0);
  });

  readonly selectedDaySummary = computed(() => {
    const sel = this.selectedDate();
    if (!sel) return null;
    return this.allDays().find(d => d.date === sel) ?? null;
  });

  readonly selectedDayLabel = computed(() => {
    const sel = this.selectedDate();
    if (!sel) return '';
    return getDayLabel(sel);
  });

  ngOnInit(): void {
    forkJoin({
      expenses: this.expenseService.getExpenses({ limit: 50, sortBy: 'transactionDate', sortOrder: 'desc' }),
      incomes:  this.incomeService.getIncomes({ limit: 50 }),
    }).subscribe({
      next: ({ expenses, incomes }) => {
        const txns: TimelineTransaction[] = [];

        for (const e of expenses.items) {
          const cat = getCategoryById(e.categoryId);
          txns.push({
            id: e._id,
            title: e.title,
            amount: e.amount,
            type: 'expense',
            categoryId: e.categoryId,
            transactionDate: e.transactionDate,
            icon: cat?.icon ?? '💸',
            color: cat?.color ?? '#FF5C5C',
            paymentMethod: e.paymentMethod,
          });
        }

        for (const i of incomes.items) {
          const src = getIncomeSourceByValue(i.source);
          txns.push({
            id: i._id,
            title: i.title,
            amount: i.amount,
            type: 'income',
            source: i.source,
            transactionDate: i.transactionDate,
            icon: src?.icon ?? '💰',
            color: src?.color ?? '#10b981',
          });
        }

        // Sort descending by date
        txns.sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime());

        // Group by date
        const dayMap = new Map<string, TimelineTransaction[]>();
        for (const tx of txns) {
          const dateKey = tx.transactionDate.split('T')[0];
          if (!dayMap.has(dateKey)) dayMap.set(dateKey, []);
          dayMap.get(dateKey)!.push(tx);
        }

        const days: TimelineDay[] = [];
        for (const [date, transactions] of dayMap.entries()) {
          const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
          const totalIncome   = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
          days.push({
            label: getDayLabel(date),
            date,
            totalExpenses,
            totalIncome,
            net: totalIncome - totalExpenses,
            transactions,
          });
        }

        // Sort days descending
        days.sort((a, b) => b.date.localeCompare(a.date));
        this.allDays.set(days);

        // Default select today
        const today = toYYYYMMDD(new Date());
        if (days.some(d => d.date === today)) {
          this.selectedDate.set(today);
        }

        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  setFilter(filter: FilterType): void {
    this.activeFilter.set(filter);
  }

  selectDate(date: string): void {
    // Toggle: clicking the same date deselects
    if (this.selectedDate() === date) {
      this.selectedDate.set('');
    } else {
      this.selectedDate.set(date);
    }
  }

  getCategoryName(id: string): string {
    return getCategoryById(id)?.name ?? id;
  }

  getSourceName(value: string): string {
    return getIncomeSourceByValue(value)?.label ?? value;
  }

  paymentLabel(value: string): string {
    return paymentMethodLabel(value);
  }
}

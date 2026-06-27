import {
  Component, OnInit, signal, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of, Observable } from 'rxjs';
import { ExpenseService } from '../expenses/services/expense.service';
import { BudgetService } from '../budgets/services/budget.service';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { SubscriptionService } from '../subscriptions/services/subscription.service';
import { QuickCaptureService } from '../../core/services/quick-capture.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { Expense, BudgetStatus, Subscription, ListResult, getCategoryById } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'date' };
const DRILL_SORTS = [{ value: 'date', label: 'Date' }, { value: 'amount', label: 'Amount' }];

interface TodayTxn {
  _id: string;
  title: string;
  amount: number;
  categoryId: string;
  icon: string;
  time: string;
  isNew?: boolean;
}

interface UpcomingBill {
  name: string;
  amount: number;
  date: string;
  daysLeft: number;
  icon: string;
}

interface WeekBar {
  day: string;
  thisWeek: number;
  lastWeek: number;
  isToday: boolean;
}

const CATEGORY_ICONS: Record<string, string> = {
  food_dining: '🍽️', food_delivery: '🛵', groceries: '🛒', dining_out: '🍽️',
  coffee: '☕', transport: '🚗', cab: '🚕', fuel: '⛽', public_transport: '🚇',
  entertainment: '🎬', movies: '🎬', streaming: '📺', shopping: '📦',
  clothing: '👗', health: '🏥', gym: '🏋️', pharmacy: '💊',
  rent: '🏠', utilities: '⚡', internet: '📶', subscriptions: '📱',
  emi: '💳', salary: '💼', freelance: '💻', investment: '📈',
  education: '🎓', travel: '✈️', hotel: '🏨', other: '💰',
};

@Component({
  selector: 'app-today',
  standalone: true,
  imports: [CommonModule, RouterLink, ProgressBarComponent, TooltipDirective, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Header ── -->
      <div class="flex items-center justify-between">
        <div>
          <h1 class="text-2xl font-bold tracking-tight" style="font-family: 'Syne', sans-serif; color: var(--color-text-primary);">
            {{ greeting() }}, {{ firstName() }} 👋
          </h1>
          <p class="text-sm mt-0.5" style="color: var(--color-text-muted);">{{ todayLabel() }}</p>
        </div>
        <button
          (click)="qc.open()"
          class="flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-sm text-white transition-all duration-200 active:scale-95"
          style="background: #FF5C5C; box-shadow: 0 4px 12px rgba(255,92,92,0.35);">
          <span>+</span> Quick Add
        </button>
      </div>

      @if (loading()) {
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          @for (i of [1,2,3]; track i) {
            <div class="ft-card h-24 shimmer"></div>
          }
        </div>
      } @else {

        <!-- ── Safe to Spend + Stats ── -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 stagger">

          <!-- Safe to spend -->
          <div class="ft-card sm:col-span-1 animate-scale-in" ftClickable (click)="openMonthDrill()" ftTip="See this month's spending so far" aria-label="See this month's spending so far">
            <div class="text-xs font-semibold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Safe to Spend Today</div>
            <div class="text-3xl font-bold" style="font-family: 'JetBrains Mono', monospace;" [style.color]="safeToSpendColor()">
              ₹{{ safeToSpend() | number:'1.0-0' }}
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">{{ daysLeft() }} days left in month</div>
            <app-progress-bar class="mt-2" [percentage]="budgetUsedPct()" [color]="safeToSpendColor()" [showLabel]="false"></app-progress-bar>
          </div>

          <!-- Today spent -->
          <div class="ft-card animate-scale-in" ftClickable (click)="openTodayDrill()" ftTip="See today's transactions" aria-label="See today's transactions">
            <div class="text-xs font-semibold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Spent Today</div>
            <div class="text-3xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
              ₹{{ todayTotal() | number:'1.0-0' }}
            </div>
            <div class="text-xs mt-1 flex items-center gap-1" [style.color]="todayVsYesterdayColor()">
              {{ todayVsYesterdayIcon() }} {{ todayVsYesterdayLabel() }} vs yesterday
            </div>
          </div>

          <!-- This week -->
          <div class="ft-card animate-scale-in" ftClickable (click)="openWeekDrill()" ftTip="See this week's transactions" aria-label="See this week's transactions">
            <div class="text-xs font-semibold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">This Week</div>
            <div class="text-3xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
              ₹{{ thisWeekTotal() | number:'1.0-0' }}
            </div>
            <div class="text-xs mt-1 flex items-center gap-1" [style.color]="weekChangeColor()">
              {{ weekChangeIcon() }} {{ weekChangeLabel() }} vs last week
            </div>
          </div>
        </div>

        <!-- ── Week vs Last Week bars ── -->
        <div class="ft-card animate-fade-in">
          <h3 class="text-sm font-semibold mb-4" style="color: var(--color-text-primary);">This Week vs Last Week</h3>
          <div class="flex items-end gap-2 h-32">
            @for (bar of weekBars(); track bar.day; let i = $index) {
              <div class="flex-1 flex flex-col items-center gap-1" ftClickable (click)="openDayDrill(i)" ftTip="See this day's transactions" [attr.aria-label]="'See transactions for ' + bar.day">
                <!-- bars -->
                <div class="flex items-end gap-0.5 w-full justify-center" style="height: 96px;">
                  <div class="w-[45%] rounded-t-md transition-all duration-500"
                    [style.height]="barHeight(bar.lastWeek) + 'px'"
                    style="background: var(--color-border); min-height: 3px;">
                  </div>
                  <div class="w-[45%] rounded-t-md transition-all duration-500"
                    [style.height]="barHeight(bar.thisWeek) + 'px'"
                    [style.background]="bar.isToday ? '#FF5C5C' : 'rgba(255,92,92,0.55)'"
                    style="min-height: 3px;">
                  </div>
                </div>
                <div class="text-[10px] font-medium" [style.color]="bar.isToday ? '#FF5C5C' : 'var(--color-text-muted)'">
                  {{ bar.day }}
                </div>
              </div>
            }
          </div>
          <div class="flex items-center gap-4 mt-2">
            <div class="flex items-center gap-1.5">
              <div class="w-2.5 h-2.5 rounded-sm" style="background: var(--color-border);"></div>
              <span class="text-[11px]" style="color: var(--color-text-muted);">Last week</span>
            </div>
            <div class="flex items-center gap-1.5">
              <div class="w-2.5 h-2.5 rounded-sm" style="background: rgba(255,92,92,0.55);"></div>
              <span class="text-[11px]" style="color: var(--color-text-muted);">This week</span>
            </div>
          </div>
        </div>

        <!-- ── Today's Transactions ── -->
        <div class="ft-card animate-fade-in">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-sm font-semibold" style="color: var(--color-text-primary);">Today's Transactions</h3>
            <a routerLink="/expenses" class="text-xs font-medium" style="color: #FF5C5C;">View all →</a>
          </div>

          @if (todayTxns().length === 0) {
            <div class="py-10 text-center">
              <div class="text-4xl mb-2">☀️</div>
              <p class="text-sm font-medium" style="color: var(--color-text-secondary);">No expenses yet today</p>
              <p class="text-xs mt-1" style="color: var(--color-text-muted);">Use Quick Add to log your first transaction</p>
              <button (click)="qc.open()"
                class="mt-3 px-4 py-2 rounded-xl text-sm font-semibold text-white"
                style="background: #FF5C5C;">
                + Add Expense
              </button>
            </div>
          } @else {
            <div class="space-y-1 stagger">
              @for (txn of todayTxns(); track txn._id) {
                <div class="flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors duration-150"
                  style="border: 1px solid transparent;"
                  [class.animate-scale-in]="txn.isNew"
                  (mouseenter)="$any($event.currentTarget).style.background='var(--color-bg)'"
                  (mouseleave)="$any($event.currentTarget).style.background='transparent'">
                  <div class="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                    style="background: var(--color-bg);">
                    {{ txn.icon }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-medium truncate" style="color: var(--color-text-primary);">{{ txn.title }}</div>
                    <div class="text-xs" style="color: var(--color-text-muted);">{{ txn.time }}</div>
                  </div>
                  <div class="text-sm font-semibold flex-shrink-0" style="font-family: 'JetBrains Mono', monospace; color: #FF5C5C;">
                    -₹{{ txn.amount | number:'1.0-0' }}
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <!-- ── Upcoming Bills ── -->
        @if (upcomingBills().length > 0) {
          <div class="ft-card animate-fade-in">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-sm font-semibold" style="color: var(--color-text-primary);">Upcoming Bills (7 days)</h3>
              <a routerLink="/subscriptions" class="text-xs font-medium" style="color: #FF5C5C;">See all →</a>
            </div>
            <div class="space-y-2 stagger">
              @for (bill of upcomingBills(); track bill.name) {
                <div class="flex items-center gap-3">
                  <div class="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                    style="background: var(--color-bg);">{{ bill.icon }}</div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-medium truncate" style="color: var(--color-text-primary);">{{ bill.name }}</div>
                    <div class="text-xs" [style.color]="bill.daysLeft <= 2 ? '#FF5C5C' : 'var(--color-text-muted)'">
                      {{ bill.daysLeft === 0 ? 'Due today' : bill.daysLeft === 1 ? 'Due tomorrow' : 'In ' + bill.daysLeft + ' days' }}
                    </div>
                  </div>
                  <div class="text-sm font-semibold flex-shrink-0"
                    style="font-family: 'JetBrains Mono', monospace;"
                    [style.color]="bill.daysLeft <= 2 ? '#FF5C5C' : 'var(--color-text-primary)'">
                    ₹{{ bill.amount | number:'1.0-0' }}
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Budget Pressure ── -->
        @if (budgetStatuses().length > 0) {
          <div class="ft-card animate-fade-in">
            <h3 class="text-sm font-semibold mb-4" style="color: var(--color-text-primary);">Budget Status</h3>
            <div class="space-y-3 stagger">
              @for (b of budgetStatuses(); track b._id) {
                <div ftClickable (click)="openCategoryDrill(b.categoryId)" ftTip="See this category's spending this month" [attr.aria-label]="'See spending for ' + b.categoryId.replace('_', ' ')">
                  <div class="flex items-center justify-between mb-1">
                    <span class="text-sm font-medium capitalize" style="color: var(--color-text-secondary);">
                      {{ b.categoryId.replace('_', ' ') }}
                    </span>
                    <span class="text-xs" style="font-family: 'JetBrains Mono', monospace;"
                      [style.color]="b.isOverBudget ? '#FF5C5C' : 'var(--color-text-muted)'">
                      ₹{{ b.spentAmount | number:'1.0-0' }} / ₹{{ b.amount | number:'1.0-0' }}
                    </span>
                  </div>
                  <app-progress-bar [percentage]="b.utilization > 100 ? 100 : b.utilization" [color]="b.isOverBudget ? '#FF5C5C' : b.utilization > 80 ? '#f59e0b' : '#10b981'" [showLabel]="false"></app-progress-bar>
                </div>
              }
            </div>
          </div>
        }

      }
    </div>
  `,
})
export class TodayComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly budgetService = inject(BudgetService);
  private readonly analyticsService = inject(AnalyticsService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly drill = inject(DrillDownService);
  readonly qc = inject(QuickCaptureService);

  readonly loading = signal(true);

  private readonly _todayExpenses = signal<Expense[]>([]);
  private readonly _lastWeekExpenses = signal<Expense[]>([]);
  private readonly _budgetStatuses = signal<BudgetStatus[]>([]);
  private readonly _subscriptions = signal<Subscription[]>([]);
  private readonly _monthlyTotal = signal(0);
  private readonly _monthlyBudget = signal(0);
  private _firstName = signal('');

  readonly firstName = this._firstName.asReadonly();

  greeting = computed(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  });

  todayLabel = computed(() => {
    return new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  });

  daysLeft = computed(() => {
    const now = new Date();
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return lastDay - now.getDate() + 1;
  });

  todayTxns = computed<TodayTxn[]>(() => {
    const today = new Date().toDateString();
    return this._todayExpenses()
      .filter(e => new Date(e.transactionDate).toDateString() === today)
      .sort((a, b) => new Date(b.transactionDate).getTime() - new Date(a.transactionDate).getTime())
      .map(e => ({
        _id: e._id,
        title: e.title,
        amount: e.amount,
        categoryId: e.categoryId,
        icon: CATEGORY_ICONS[e.categoryId] ?? '💰',
        time: new Date(e.transactionDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      }));
  });

  todayTotal = computed(() => this.todayTxns().reduce((s, t) => s + t.amount, 0));

  yesterdayTotal = computed(() => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yd = yesterday.toDateString();
    return this._todayExpenses()
      .filter(e => new Date(e.transactionDate).toDateString() === yd)
      .reduce((s, e) => s + e.amount, 0);
  });

  todayVsYesterdayLabel = computed(() => {
    const diff = this.todayTotal() - this.yesterdayTotal();
    if (Math.abs(diff) < 1) return 'Same';
    const pct = this.yesterdayTotal() > 0 ? Math.abs(diff / this.yesterdayTotal() * 100) : 100;
    return `${pct.toFixed(0)}% ${diff > 0 ? 'more' : 'less'}`;
  });

  todayVsYesterdayIcon = computed(() => this.todayTotal() > this.yesterdayTotal() ? '↑' : '↓');
  todayVsYesterdayColor = computed(() => this.todayTotal() > this.yesterdayTotal() ? '#FF5C5C' : '#10b981');

  thisWeekTotal = computed(() => {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);
    return this._todayExpenses()
      .filter(e => new Date(e.transactionDate) >= weekStart)
      .reduce((s, e) => s + e.amount, 0);
  });

  lastWeekTotal = computed(() =>
    this._lastWeekExpenses().reduce((s, e) => s + e.amount, 0)
  );

  weekChangeLabel = computed(() => {
    const diff = this.thisWeekTotal() - this.lastWeekTotal();
    if (Math.abs(diff) < 1) return 'Same';
    const pct = this.lastWeekTotal() > 0 ? Math.abs(diff / this.lastWeekTotal() * 100) : 100;
    return `${pct.toFixed(0)}% ${diff > 0 ? 'more' : 'less'}`;
  });

  weekChangeIcon = computed(() => this.thisWeekTotal() > this.lastWeekTotal() ? '↑' : '↓');
  weekChangeColor = computed(() => this.thisWeekTotal() > this.lastWeekTotal() ? '#FF5C5C' : '#10b981');

  safeToSpend = computed(() => {
    const budget = this._monthlyBudget();
    const spent = this._monthlyTotal();
    const remaining = Math.max(0, budget - spent);
    const days = Math.max(1, this.daysLeft());
    return Math.floor(remaining / days);
  });

  budgetUsedPct = computed(() => {
    const budget = this._monthlyBudget();
    if (!budget) return 0;
    return Math.min(100, (this._monthlyTotal() / budget) * 100);
  });

  safeToSpendColor = computed(() => {
    const pct = this.budgetUsedPct();
    if (pct > 90) return '#FF5C5C';
    if (pct > 70) return '#f59e0b';
    return '#10b981';
  });

  budgetStatuses = computed(() =>
    this._budgetStatuses()
      .filter(b => b.spentAmount > 0)
      .sort((a, b) => b.utilization - a.utilization)
      .slice(0, 5)
  );

  upcomingBills = computed<UpcomingBill[]>(() => {
    const now = new Date();
    const week = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    return this._subscriptions()
      .filter(s => s.isActive && new Date(s.nextBillingDate) <= week)
      .map(s => {
        const due = new Date(s.nextBillingDate);
        const diffMs = due.getTime() - now.setHours(0, 0, 0, 0);
        const daysLeft = Math.max(0, Math.ceil(diffMs / 86400000));
        return {
          name: s.name,
          amount: s.amount,
          date: s.nextBillingDate,
          daysLeft,
          icon: CATEGORY_ICONS[s.categoryId] ?? '📅',
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 5);
  });

  weekBars = computed<WeekBar[]>(() => {
    const days = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    const now = new Date();
    const todayDow = now.getDay();

    const thisWeekMap: Record<number, number> = {};
    const lastWeekMap: Record<number, number> = {};

    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - todayDow);
    weekStart.setHours(0, 0, 0, 0);

    for (const e of this._todayExpenses()) {
      const d = new Date(e.transactionDate);
      if (d >= weekStart) {
        thisWeekMap[d.getDay()] = (thisWeekMap[d.getDay()] ?? 0) + e.amount;
      }
    }
    for (const e of this._lastWeekExpenses()) {
      const d = new Date(e.transactionDate);
      lastWeekMap[d.getDay()] = (lastWeekMap[d.getDay()] ?? 0) + e.amount;
    }

    return days.map((day, i) => ({
      day,
      thisWeek: thisWeekMap[i] ?? 0,
      lastWeek: lastWeekMap[i] ?? 0,
      isToday: i === todayDow,
    }));
  });

  barHeight(amount: number): number {
    const max = Math.max(
      ...this.weekBars().map(b => Math.max(b.thisWeek, b.lastWeek)), 1
    );
    return Math.round((amount / max) * 88);
  }

  // ── Drill-downs: every figure → the transactions behind it ──────────────────
  private expenseRow = (e: Expense): DrillRow => {
    const cat = getCategoryById(e.categoryId);
    return {
      _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
      subtitle: cat?.name ?? e.categoryId, glyph: CATEGORY_ICONS[e.categoryId] ?? cat?.icon ?? '📦', tone: '#FF5C5C',
    };
  };

  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }

  private openDrill(title: string, subtitle: string, expenses: Expense[], categoryId?: string): void {
    this.drill.open({
      title, subtitle, tone: 'coral', totalLabel: 'Total spent', hasPeriod: false,
      sorts: DRILL_SORTS, defaultSort: 'date', fetch: this.inMemoryFetch(expenses.map(this.expenseRow)),
      fullView: { route: '/expenses', queryParams: categoryId ? { categoryId } : {} },
      emptyText: 'No transactions here',
    });
  }

  openTodayDrill(): void {
    const today = new Date().toDateString();
    this.openDrill("Today's transactions", this.todayLabel(),
      this._todayExpenses().filter(e => new Date(e.transactionDate).toDateString() === today));
  }

  openWeekDrill(): void {
    const now = new Date(); const ws = new Date(now); ws.setDate(now.getDate() - now.getDay()); ws.setHours(0, 0, 0, 0);
    this.openDrill('This week · spending', 'Since ' + ws.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
      this._todayExpenses().filter(e => new Date(e.transactionDate) >= ws));
  }

  openMonthDrill(): void {
    this.openDrill('This month · spending', 'Month to date', this._todayExpenses());
  }

  openDayDrill(dow: number): void {
    const now = new Date(); const ws = new Date(now); ws.setDate(now.getDate() - now.getDay()); ws.setHours(0, 0, 0, 0);
    const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dow];
    this.openDrill(`${dayName} · spending`, 'This week',
      this._todayExpenses().filter(e => { const d = new Date(e.transactionDate); return d >= ws && d.getDay() === dow; }));
  }

  openCategoryDrill(categoryId: string): void {
    const cat = getCategoryById(categoryId);
    this.openDrill(`${cat?.name ?? categoryId.replace('_', ' ')} · this month`, 'Month to date',
      this._todayExpenses().filter(e => e.categoryId === categoryId), categoryId);
  }

  ngOnInit(): void {
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    const lastWeekStart = new Date(weekStart);
    lastWeekStart.setDate(weekStart.getDate() - 7);
    const lastWeekEnd = new Date(weekStart);
    lastWeekEnd.setDate(weekStart.getDate() - 1);

    try {
      const stored = JSON.parse(localStorage.getItem('ft_user') ?? '{}');
      if (stored?.name) this._firstName.set(stored.name.split(' ')[0]);
    } catch { this._firstName.set('there'); }

    forkJoin({
      todayExpenses: this.expenseService.getExpenses({
        startDate: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0],
        endDate: todayStr,
        limit: 200,
      }),
      lastWeekExpenses: this.expenseService.getExpenses({
        startDate: lastWeekStart.toISOString().split('T')[0],
        endDate: lastWeekEnd.toISOString().split('T')[0],
        limit: 200,
      }),
      budgets: this.budgetService.getBudgetStatus(now.getFullYear(), now.getMonth() + 1),
      subscriptions: this.subscriptionService.getUpcomingRenewals(7),
      dashboard: this.analyticsService.getDashboard(),
    }).subscribe({
      next: ({ todayExpenses, lastWeekExpenses, budgets, subscriptions, dashboard }) => {
        this._todayExpenses.set(todayExpenses.items);
        this._lastWeekExpenses.set(lastWeekExpenses.items);
        this._budgetStatuses.set(budgets);
        this._subscriptions.set(subscriptions);
        this._monthlyTotal.set((dashboard as any)?.monthlyExpenses ?? 0);
        const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
        this._monthlyBudget.set(totalBudget || ((dashboard as any)?.monthlyIncome ?? 0));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}

import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of, Observable } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { AuthService } from '../../core/services/auth.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';
import { DashboardAnalytics, Expense, EXPENSE_CATEGORIES, ListResult } from '../../shared/types/index';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'amount' };
const DRILL_SORTS = [{ value: 'amount', label: 'Amount' }, { value: 'date', label: 'Date' }];

interface ReplayCard {
  id: string;
  title: string;
  subtitle: string;
  value: string;
  subValue?: string;
  icon: string;
  gradient: string;
  badge?: string;
  badgeColor?: string;
  isAchievement?: boolean;
  /** drill target when the card is clicked */
  drill?: { kind: 'all' | 'category'; categoryId?: string };
}

interface ReplayMoment {
  date: string;
  title: string;
  amount: number;
  category: string;
  icon: string;
  type: 'peak' | 'saving' | 'mistake' | 'streak';
  /** category to drill into when the moment is clicked (absent for pure achievements) */
  categoryId?: string;
}

@Component({
  selector: 'app-replay',
  standalone: true,
  imports: [DecimalPipe, RouterLink, SkeletonComponent, CurrencyFormatPipe, TooltipDirective, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Financial Replay</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Your month in review — the biggest moments, wins, and lessons</p>
        </div>
      </div>

      @if (isLoading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (i of [1,2,3,4]; track i) { <app-skeleton variant="card" /> }
        </div>
      } @else {

        <!-- ── Cinematic Hero ── -->
        <div class="relative rounded-2xl overflow-hidden" style="min-height: 220px; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);">
          <div class="absolute inset-0 pointer-events-none" style="background-image: radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px); background-size: 28px 28px;"></div>
          <div class="absolute top-0 right-0 w-80 h-80 rounded-full pointer-events-none" style="background: radial-gradient(circle, rgba(255,92,92,0.15) 0%, transparent 70%); transform: translate(30%, -30%);"></div>
          <div class="absolute bottom-0 left-0 w-64 h-64 rounded-full pointer-events-none" style="background: radial-gradient(circle, rgba(139,92,246,0.12) 0%, transparent 70%); transform: translate(-30%, 30%);"></div>

          <div class="relative z-10 p-8">
            <div class="flex items-start justify-between gap-4">
              <div>
                <div class="flex items-center gap-3 mb-3">
                  <span class="text-3xl animate-float">🎬</span>
                  <div class="px-3 py-1 rounded-full text-xs font-bold" style="background: rgba(255,92,92,0.2); border: 1px solid rgba(255,92,92,0.3); color: #FF5C5C;">
                    {{ currentMonth() }} Replay
                  </div>
                </div>
                <h2 style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 2rem; color: #fff; letter-spacing: -0.04em; line-height: 1.2; margin-bottom: 0.5rem;">
                  {{ heroTitle() }}
                </h2>
                <p style="color: rgba(255,255,255,0.65); font-size: 0.9375rem; max-width: 480px;">
                  {{ heroSubtitle() }}
                </p>
              </div>
              <div class="hidden sm:flex flex-col items-end gap-3 flex-shrink-0">
                <div class="text-right">
                  <div style="font-family: 'JetBrains Mono', monospace; font-size: 2.25rem; font-weight: 800; color: #fff; line-height: 1; letter-spacing: -0.04em;">
                    {{ (dashboard()?.savingsRate ?? 0) | number:'1.0-0' }}%
                  </div>
                  <div style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; color: rgba(255,255,255,0.5); margin-top: 3px;">Savings Rate</div>
                </div>
                <div class="text-right">
                  <div style="font-family: 'JetBrains Mono', monospace; font-size: 2.25rem; font-weight: 800; color: #fff; line-height: 1; letter-spacing: -0.04em;">
                    {{ dashboard()?.financialScore ?? 0 }}
                  </div>
                  <div style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; color: rgba(255,255,255,0.5); margin-top: 3px;">Health Score</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- ── Replay Cards (Spotify Wrapped style) ── -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          @for (card of replayCards(); track card.id) {
            <div class="relative rounded-2xl overflow-hidden p-6 transition-all duration-200 hover:scale-[1.02]"
              [style.background]="card.gradient"
              [style.cursor]="card.drill ? 'pointer' : 'default'"
              [ftTip]="card.drill ? 'See the records behind this' : ''"
              [ftClickable]="!!card.drill" [attr.aria-label]="card.drill ? 'See the records behind this metric' : null"
              (click)="onCardClick(card)">
              <div class="absolute top-0 right-0 w-32 h-32 rounded-full pointer-events-none opacity-20"
                style="background: rgba(255,255,255,0.3); transform: translate(30%, -30%); filter: blur(20px);"></div>

              @if (card.isAchievement) {
                <div class="absolute top-3 right-3 px-2 py-0.5 rounded-full text-[10px] font-bold"
                  style="background: rgba(255,255,255,0.25); color: #fff;">
                  ACHIEVEMENT
                </div>
              }

              <div class="relative z-10">
                <div class="text-3xl mb-3">{{ card.icon }}</div>
                <div class="text-xs font-bold mb-1 uppercase tracking-widest" style="color: rgba(255,255,255,0.65);">{{ card.subtitle }}</div>
                <div style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.75rem; color: #fff; letter-spacing: -0.04em; line-height: 1.1; margin-bottom: 0.5rem;">
                  {{ card.value }}
                </div>
                @if (card.subValue) {
                  <div style="color: rgba(255,255,255,0.75); font-size: 0.875rem; font-weight: 500;">{{ card.subValue }}</div>
                }
                @if (card.badge) {
                  <div class="mt-3 inline-block px-2.5 py-1 rounded-full text-xs font-bold"
                    style="background: rgba(255,255,255,0.2); color: #fff;">
                    {{ card.badge }}
                  </div>
                }
              </div>
            </div>
          }
        </div>

        <!-- ── Notable Moments ── -->
        @if (moments().length > 0) {
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Timeline</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Notable Moments</h3>
              </div>
              <span class="text-2xl">⚡</span>
            </div>

            <div class="space-y-3">
              @for (moment of moments(); track moment.date) {
                <div class="flex items-center gap-4 p-4 rounded-xl transition-all duration-200"
                  [style.background]="moment.type === 'peak' ? 'rgba(239,68,68,0.08)' : moment.type === 'saving' ? 'rgba(16,185,129,0.08)' : moment.type === 'mistake' ? 'rgba(245,158,11,0.08)' : 'rgba(139,92,246,0.08)'"
                  [style.border]="'1px solid ' + (moment.type === 'peak' ? 'rgba(239,68,68,0.2)' : moment.type === 'saving' ? 'rgba(16,185,129,0.2)' : moment.type === 'mistake' ? 'rgba(245,158,11,0.2)' : 'rgba(139,92,246,0.2)')"
                  [style.cursor]="moment.categoryId ? 'pointer' : 'default'"
                  [ftTip]="moment.categoryId ? 'See this category’s expenses' : ''"
                  [ftClickable]="!!moment.categoryId" [attr.aria-label]="moment.categoryId ? 'See this category’s expenses' : null"
                  (click)="onMomentClick(moment)">
                  <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-xl"
                    [style.background]="moment.type === 'peak' ? 'rgba(239,68,68,0.15)' : moment.type === 'saving' ? 'rgba(16,185,129,0.15)' : moment.type === 'mistake' ? 'rgba(245,158,11,0.15)' : 'rgba(139,92,246,0.15)'">
                    {{ moment.icon }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-bold truncate" style="color: var(--color-text-primary);">{{ moment.title }}</div>
                    <div class="text-xs" style="color: var(--color-text-muted);">{{ moment.date }} · {{ moment.category }}</div>
                  </div>
                  <div class="text-sm font-bold font-mono flex-shrink-0"
                    [style.color]="moment.type === 'saving' ? '#10B981' : moment.type === 'peak' ? '#EF4444' : 'var(--color-text-primary)'">
                    {{ moment.amount | currencyFormat }}
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── AI Financial Story ── -->
        <div class="relative rounded-2xl overflow-hidden p-7" style="background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%);">
          <div class="absolute inset-0 pointer-events-none" style="background-image: radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px); background-size: 24px 24px;"></div>
          <div class="relative z-10">
            <div class="flex items-start gap-4">
              <div class="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 text-2xl"
                style="background: rgba(255,255,255,0.1);">🤖</div>
              <div>
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: rgba(255,255,255,0.5); margin-bottom: 0.5rem;">AI Financial Story</p>
                <p class="text-base leading-relaxed font-medium italic" style="color: rgba(255,255,255,0.85); max-width: 600px;">
                  "{{ aiStory() }}"
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- ── Category Breakdown ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Breakdown</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">This Month's Spending DNA</h3>
            </div>
            <span class="text-2xl">🧬</span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            @for (cat of topCategories(); track cat.categoryId) {
              <div class="flex items-center gap-3 p-3 rounded-xl" style="background: var(--color-bg-secondary); cursor: pointer;"
                ftClickable (click)="openCategoryDrill(cat.categoryId)" ftTip="See every expense in this category" aria-label="See every expense in this category">
                <div class="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 text-lg"
                  [style.background]="catColor(cat.categoryId) + '20'">
                  {{ catIcon(cat.categoryId) }}
                </div>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ cat.categoryName }}</div>
                  <div class="h-1.5 rounded-full mt-1.5" style="background: var(--color-border);">
                    <div class="h-full rounded-full transition-all duration-700"
                      [style.width]="cat.percentage + '%'"
                      [style.background]="catColor(cat.categoryId)"></div>
                  </div>
                </div>
                <div class="text-right flex-shrink-0">
                  <div class="text-sm font-bold font-mono" style="color: var(--color-text-primary);">{{ cat.total | currencyFormat }}</div>
                  <div class="text-xs" style="color: var(--color-text-muted);">{{ cat.percentage | number:'1.0-0' }}%</div>
                </div>
              </div>
            }
          </div>
        </div>

        <!-- ── Share CTA ── -->
        <div class="ft-card flex items-center justify-between flex-wrap gap-4"
          style="background: linear-gradient(135deg, rgba(255,92,92,0.08), rgba(139,92,246,0.08)); border: 1px solid rgba(255,92,92,0.2);">
          <div>
            <div class="text-sm font-bold" style="color: var(--color-text-primary);">Your financial journey is worth sharing</div>
            <div class="text-xs mt-0.5" style="color: var(--color-text-muted);">Replay updates monthly with new insights</div>
          </div>
          <div class="flex items-center gap-3">
            <a routerLink="/behavioral"
              class="btn btn-ghost text-sm">Behavioral Intel →</a>
            <a routerLink="/simulator"
              class="btn btn-primary text-sm">Simulate Changes →</a>
          </div>
        </div>

      }
    </div>
  `,
})
export class ReplayComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);
  private readonly expenseService = inject(ExpenseService);
  private readonly auth = inject(AuthService);
  private readonly drill = inject(DrillDownService);

  isLoading = signal(true);
  dashboard = signal<DashboardAnalytics | null>(null);
  private expenses = signal<Expense[]>([]);

  ngOnInit(): void {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];

    forkJoin({
      dashboard: this.analytics.getDashboard(),
      expenses: this.expenseService.getExpenses({ limit: 200, startDate: startOfMonth }),
    }).subscribe({
      next: ({ dashboard, expenses }) => {
        this.dashboard.set(dashboard);
        this.expenses.set(expenses.items);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  private fmt(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  currentMonth = computed(() => new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }));

  userName = computed(() => this.auth.currentUser()?.name?.split(' ')[0] ?? 'You');

  heroTitle = computed(() => {
    const d = this.dashboard();
    if (!d) return 'Your Month in Review';
    if (d.savingsRate >= 20) return `A Strong Month, ${this.userName()}`;
    if (d.savingsRate >= 10) return `A Balanced Month, ${this.userName()}`;
    return `A Spending-Heavy Month, ${this.userName()}`;
  });

  heroSubtitle = computed(() => {
    const d = this.dashboard();
    if (!d) return '';
    const topCat = d.topCategories?.[0];
    const catName = topCat?.categoryName ?? 'various categories';
    return `You spent ${this.fmt(d.monthlyExpenses)} this month with ${catName} leading. Here's your full financial story.`;
  });

  replayCards = computed<ReplayCard[]>(() => {
    const d = this.dashboard();
    if (!d) return [];
    const cards: ReplayCard[] = [];

    cards.push({
      id: 'total_spent',
      title: 'Total Spent',
      subtitle: 'Total Spent',
      value: this.fmt(d.monthlyExpenses),
      subValue: `Out of ${this.fmt(d.monthlyIncome)} income`,
      icon: '💸',
      gradient: 'linear-gradient(135deg, #EF4444, #DC2626)',
      drill: { kind: 'all' },
    });

    const saved = Math.max(d.monthlyIncome - d.monthlyExpenses, 0);
    cards.push({
      id: 'saved',
      title: 'Saved This Month',
      subtitle: 'Amount Saved',
      value: this.fmt(saved),
      subValue: `${d.savingsRate?.toFixed(1) ?? 0}% savings rate`,
      icon: saved > 0 ? '🏦' : '📉',
      gradient: saved > 0 ? 'linear-gradient(135deg, #10B981, #059669)' : 'linear-gradient(135deg, #6B7280, #4B5563)',
      badge: d.savingsRate >= 20 ? '20%+ Goal Hit!' : undefined,
      isAchievement: d.savingsRate >= 20,
    });

    const top = d.topCategories?.[0];
    if (top) {
      cards.push({
        id: 'top_cat',
        title: 'Biggest Category',
        subtitle: 'Top Expense',
        value: top.categoryName,
        subValue: `${this.fmt(top.total)} · ${top.percentage?.toFixed(0) ?? 0}% of spend`,
        icon: EXPENSE_CATEGORIES.find(c => c.id === top.categoryId)?.icon ?? '📊',
        gradient: 'linear-gradient(135deg, #8B5CF6, #6D28D9)',
        drill: { kind: 'category', categoryId: top.categoryId },
      });
    }

    cards.push({
      id: 'score',
      title: 'Health Score',
      subtitle: 'Financial Score',
      value: `${d.financialScore ?? 0}/100`,
      subValue: d.financialScore >= 80 ? 'Excellent!' : d.financialScore >= 60 ? 'On Track' : 'Needs Work',
      icon: '⭐',
      gradient: d.financialScore >= 70 ? 'linear-gradient(135deg, #F59E0B, #D97706)' : 'linear-gradient(135deg, #6366F1, #4F46E5)',
      badge: d.financialScore >= 80 ? 'Top Tier' : undefined,
      isAchievement: d.financialScore >= 80,
    });

    const subsTotal = (d.upcomingSubscriptions ?? []).reduce((s, sub) => s + sub.amount, 0);
    if (subsTotal > 0) {
      cards.push({
        id: 'subs',
        title: 'Subscription Load',
        subtitle: 'Monthly Subscriptions',
        value: this.fmt(subsTotal),
        subValue: `${d.upcomingSubscriptions?.length ?? 0} active services`,
        icon: '📱',
        gradient: 'linear-gradient(135deg, #EC4899, #BE185D)',
      });
    }

    const budgetsOver = (d.budgetUtilization ?? []).filter(b => b.isOverBudget).length;
    const budgetsOk = (d.budgetUtilization ?? []).filter(b => !b.isOverBudget && b.percentage < 90).length;
    if (budgetsOk > 0 || budgetsOver > 0) {
      cards.push({
        id: 'budgets',
        title: 'Budget Discipline',
        subtitle: 'Budget Status',
        value: budgetsOver > 0 ? `${budgetsOver} Over` : 'All Good',
        subValue: budgetsOver > 0 ? `${budgetsOk} categories on track` : `${budgetsOk} budgets respected`,
        icon: budgetsOver > 0 ? '⚠️' : '✅',
        gradient: budgetsOver > 0 ? 'linear-gradient(135deg, #F97316, #EA580C)' : 'linear-gradient(135deg, #0EA5E9, #0284C7)',
        isAchievement: budgetsOver === 0 && budgetsOk > 2,
      });
    }

    return cards;
  });

  moments = computed<ReplayMoment[]>(() => {
    const d = this.dashboard();
    const exps = this.expenses();
    if (!d) return [];
    const result: ReplayMoment[] = [];

    const sorted = [...exps].sort((a, b) => b.amount - a.amount);
    const biggest = sorted[0];
    if (biggest) {
      const cat = EXPENSE_CATEGORIES.find(c => c.id === biggest.categoryId);
      result.push({
        date: new Date(biggest.transactionDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        title: biggest.title,
        amount: biggest.amount,
        category: cat?.name ?? biggest.categoryId,
        icon: cat?.icon ?? '💰',
        type: 'peak',
        categoryId: biggest.categoryId,
      });
    }

    const smallest = sorted.filter(e => e.amount > 0).at(-1);
    if (smallest && smallest._id !== biggest?._id) {
      const cat = EXPENSE_CATEGORIES.find(c => c.id === smallest.categoryId);
      result.push({
        date: new Date(smallest.transactionDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        title: `Frugal day — ${smallest.title}`,
        amount: smallest.amount,
        category: cat?.name ?? smallest.categoryId,
        icon: '🌿',
        type: 'saving',
        categoryId: smallest.categoryId,
      });
    }

    if (d.savingsRate >= 20) {
      result.push({
        date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        title: 'Hit 20%+ savings goal this month',
        amount: Math.max(d.monthlyIncome - d.monthlyExpenses, 0),
        category: 'Achievement',
        icon: '🏆',
        type: 'streak',
      });
    }

    const overBudget = d.budgetUtilization?.find(b => b.isOverBudget);
    if (overBudget) {
      result.push({
        date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        title: `${overBudget.categoryName} budget exceeded`,
        amount: overBudget.spentAmount - overBudget.budgetAmount,
        category: overBudget.categoryName,
        icon: '🚨',
        type: 'mistake',
        categoryId: overBudget.categoryId,
      });
    }

    return result.slice(0, 5);
  });

  aiStory = computed(() => {
    const d = this.dashboard();
    if (!d) return '';
    const month = new Date().toLocaleDateString('en-IN', { month: 'long' });
    const top = d.topCategories?.[0];
    const topName = top?.categoryName ?? 'general spending';
    const savings = d.savingsRate;
    const score = d.financialScore;

    let story = `This ${month}, `;
    if (savings >= 20) story += `you demonstrated strong financial discipline by saving over 20% of your income. `;
    else if (savings > 0) story += `your spending outpaced your savings slightly — a common pattern that can be reversed with small adjustments. `;
    else story += `spending exceeded income this month — a signal to revisit your budget priorities. `;

    story += `${topName} dominated your expenses, reflecting your current lifestyle priorities. `;

    if (score >= 80) story += `Your overall financial health is excellent — your discipline, budget adherence, and spending patterns are all aligned.`;
    else if (score >= 60) story += `Your financial health is stable. Focus on reducing your top expense category and boosting your savings rate to reach the next level.`;
    else story += `There's meaningful room for improvement — starting with better budget awareness and reducing impulsive purchases in your top categories.`;

    return story;
  });

  topCategories = computed(() => (this.dashboard()?.topCategories ?? []).slice(0, 8));

  catIcon(id: string): string {
    return EXPENSE_CATEGORIES.find(c => c.id === id)?.icon ?? '📦';
  }

  catColor(id: string): string {
    return EXPENSE_CATEGORIES.find(c => c.id === id)?.color ?? '#6B7280';
  }

  // ── Drill-downs: every replay stat → the records behind it ──────────────────
  private expenseRow = (e: Expense): DrillRow => {
    const cat = EXPENSE_CATEGORIES.find(c => c.id === e.categoryId);
    return {
      _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
      subtitle: cat?.name ?? e.categoryId, glyph: cat?.icon ?? '📦', tone: '#FF5C5C',
    };
  };

  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }

  /** A category (Spending-DNA row / card / moment) → its expenses this month. */
  openCategoryDrill(categoryId: string): void {
    const cat = EXPENSE_CATEGORIES.find(c => c.id === categoryId);
    const rows = this.expenses().filter(e => e.categoryId === categoryId).map(this.expenseRow);
    this.drill.open({
      title: `${cat?.name ?? categoryId} · this month`,
      subtitle: this.currentMonth(),
      tone: 'coral', totalLabel: 'Total spent', hasPeriod: false,
      sorts: DRILL_SORTS, defaultSort: 'amount', fetch: this.inMemoryFetch(rows),
      fullView: { route: '/expenses', queryParams: { categoryId } },
      emptyText: 'No expenses in this category this month',
    });
  }

  /** "Total Spent" → every expense in the replay month. */
  openAllDrill(): void {
    const rows = this.expenses().map(this.expenseRow);
    this.drill.open({
      title: `All spending · ${this.currentMonth()}`,
      subtitle: 'Your month, transaction by transaction',
      tone: 'coral', totalLabel: 'Total spent', hasPeriod: false,
      sorts: DRILL_SORTS, defaultSort: 'amount', fetch: this.inMemoryFetch(rows),
      fullView: { route: '/expenses' },
      emptyText: 'No expenses this month',
    });
  }

  onCardClick(card: ReplayCard): void {
    if (!card.drill) return;
    if (card.drill.kind === 'all') this.openAllDrill();
    else if (card.drill.categoryId) this.openCategoryDrill(card.drill.categoryId);
  }

  onMomentClick(m: ReplayMoment): void {
    if (m.categoryId) this.openCategoryDrill(m.categoryId);
  }
}

import {
  Component, OnInit, signal, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, of, Observable } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { SubscriptionService } from '../subscriptions/services/subscription.service';
import { GoalService } from '../goals/services/goal.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { DashboardAnalytics, Goal, Subscription, Expense, ListResult, getCategoryById } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'date' };
const DRILL_SORTS = [{ value: 'date', label: 'Date' }, { value: 'amount', label: 'Amount' }];

type AffordVerdict = 'comfortable' | 'risky' | 'unsafe' | null;

interface AffordFactor {
  icon: string;
  label: string;
  value: string;
  impact: 'positive' | 'neutral' | 'negative';
  /** when set, the factor row drills into the records that produced it */
  drillKind?: 'burn';
}

interface GoalImpact {
  title: string;
  icon: string;
  daysDelay: number;
  targetAmount: number;
  currentAmount: number;
}

const QUICK_AMOUNTS = [500, 1000, 2000, 5000, 10000, 25000];

@Component({
  selector: 'app-afford',
  standalone: true,
  imports: [CommonModule, FormsModule, ProgressBarComponent, TooltipDirective, ClickableDirective],
  template: `
    <div class="ft-page stagger">

      <!-- ── Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Decision Tool</span>
          <h1 class="ft-page-title">Can I Afford This?</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Get a clear, honest answer before you spend</p>
        </div>
      </div>

      <!-- ── Input Card ── -->
      <div class="ft-card">
        <div class="text-center mb-6">
          <div class="text-xs font-bold uppercase tracking-widest mb-3" style="color: var(--color-text-muted);">
            How much are you considering spending?
          </div>

          <!-- Big amount input -->
          <div class="flex items-center justify-center gap-2 mb-4">
            <span class="text-4xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-muted);">₹</span>
            <input
              type="number"
              [(ngModel)]="rawAmount"
              (ngModelChange)="onAmountChange()"
              placeholder="0"
              min="0"
              class="text-4xl sm:text-5xl font-bold text-center outline-none bg-transparent w-48 sm:w-64"
              style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary); border-bottom: 2px solid var(--color-border);"
            />
          </div>

          <!-- Optional description -->
          <input
            type="text"
            [(ngModel)]="description"
            placeholder="What is this for? (optional)"
            class="w-full max-w-xs text-center text-sm outline-none bg-transparent pb-1"
            style="color: var(--color-text-secondary); border-bottom: 1px solid var(--color-border);"
          />
        </div>

        <!-- Quick amount chips -->
        <div class="flex flex-wrap gap-2 justify-center mb-2">
          @for (a of quickAmounts; track a) {
            <button
              (click)="setAmount(a)"
              class="px-3 py-1.5 rounded-xl text-sm font-semibold transition-all duration-150 active:scale-95"
              [style.background]="rawAmount === a ? '#FF5C5C' : 'var(--color-bg)'"
              [style.color]="rawAmount === a ? 'white' : 'var(--color-text-muted)'"
              [style.border]="'1px solid ' + (rawAmount === a ? '#FF5C5C' : 'var(--color-border)')">
              ₹{{ a | number:'1.0-0' }}
            </button>
          }
        </div>
      </div>

      <!-- ── Verdict ── -->
      @if (verdict() !== null && amount() > 0) {

        <div class="rounded-2xl p-6 text-center animate-scale-in relative overflow-hidden"
          [style.background]="verdictBg()">
          <div class="absolute pointer-events-none" style="top: -40px; right: -40px; width: 160px; height: 160px; border: 2px solid rgba(255,255,255,0.1); border-radius: 9999px;"></div>
          <div class="absolute pointer-events-none" style="bottom: -60px; left: -30px; width: 180px; height: 180px; border: 1.5px solid rgba(255,255,255,0.06); border-radius: 9999px;"></div>

          <div class="relative z-10">
            <div class="text-6xl mb-3">{{ verdictEmoji() }}</div>
            <h2 class="text-2xl font-extrabold text-white mb-1" style="font-family: 'Syne', sans-serif;">
              {{ verdictLabel() }}
            </h2>
            <p class="text-sm text-white/75 max-w-xs mx-auto">{{ verdictDescription() }}</p>

            <div class="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold text-white"
              style="background: rgba(255,255,255,0.15);">
              ₹{{ amount() | number:'1.0-0' }} {{ description() || 'purchase' }}
            </div>
          </div>
        </div>

        <!-- ── Analysis Factors ── -->
        @if (!loading()) {
          <div class="ft-card animate-fade-in">
            <h3 class="text-sm font-bold mb-4" style="color: var(--color-text-primary);">Why this verdict?</h3>
            <div class="space-y-3 stagger">
              @for (factor of affordFactors(); track factor.label) {
                <div class="flex items-center gap-3 py-2" style="border-bottom: 1px solid var(--color-border);"
                  [style.cursor]="factor.drillKind ? 'pointer' : 'default'"
                  [ftTip]="factor.drillKind ? 'See the expenses behind your burn rate' : ''"
                  [ftClickable]="factor.drillKind === 'burn'"
                  [attr.aria-label]="factor.drillKind === 'burn' ? 'See the expenses behind your burn rate' : null"
                  (click)="factor.drillKind === 'burn' ? openBurnDrill() : null">
                  <span class="text-lg flex-shrink-0">{{ factor.icon }}</span>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-medium" style="color: var(--color-text-primary);">{{ factor.label }}</div>
                  </div>
                  <div class="text-xs font-semibold flex-shrink-0"
                    [style.color]="factor.impact === 'positive' ? '#10b981' : factor.impact === 'negative' ? '#FF5C5C' : 'var(--color-text-muted)'">
                    {{ factor.value }}
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- ── Goal Impact ── -->
          @if (goalImpacts().length > 0) {
            <div class="ft-card animate-fade-in">
              <h3 class="text-sm font-bold mb-4" style="color: var(--color-text-primary);">Goal Impact</h3>
              <div class="space-y-3 stagger">
                @for (g of goalImpacts(); track g.title) {
                  <div class="flex items-center gap-3 p-3 rounded-xl"
                    style="cursor: pointer;"
                    ftClickable (click)="goToGoals()" ftTip="Open your goals"
                    [attr.aria-label]="'Open goal: ' + g.title"
                    [style.background]="g.daysDelay > 30 ? 'rgba(255,92,92,0.06)' : 'var(--color-bg)'"
                    [style.border]="'1px solid ' + (g.daysDelay > 30 ? 'rgba(255,92,92,0.2)' : 'var(--color-border)')">
                    <span class="text-xl flex-shrink-0">{{ g.icon }}</span>
                    <div class="flex-1 min-w-0">
                      <div class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ g.title }}</div>
                      <div class="text-xs mt-0.5" style="color: var(--color-text-muted);">
                        ₹{{ g.currentAmount | number:'1.0-0' }} / ₹{{ g.targetAmount | number:'1.0-0' }} saved
                      </div>
                      <app-progress-bar class="mt-1.5" [percentage]="g.currentAmount / g.targetAmount * 100" color="#10b981" [showLabel]="false"></app-progress-bar>
                    </div>
                    @if (g.daysDelay > 0) {
                      <div class="text-right flex-shrink-0">
                        <div class="text-sm font-bold" [style.color]="g.daysDelay > 30 ? '#FF5C5C' : '#f59e0b'">
                          +{{ g.daysDelay }}d
                        </div>
                        <div class="text-[10px]" style="color: var(--color-text-muted);">delay</div>
                      </div>
                    }
                  </div>
                }
              </div>
              <p class="text-xs mt-3" style="color: var(--color-text-muted);">
                💡 Spending ₹{{ amount() | number:'1.0-0' }} redirects money that could accelerate your goals.
              </p>
            </div>
          }

          <!-- ── Alternatives ── -->
          @if (verdict() === 'risky' || verdict() === 'unsafe') {
            <div class="ft-card animate-fade-in"
              style="border: 1.5px solid rgba(16,185,129,0.25); background: rgba(16,185,129,0.04);">
              <div class="flex items-center gap-2 mb-3">
                <span class="text-lg">💡</span>
                <h3 class="text-sm font-bold" style="color: #10b981;">Smarter alternatives</h3>
              </div>
              <div class="space-y-2">
                <div class="flex items-center gap-2 text-sm" style="color: var(--color-text-secondary);">
                  <span>⏳</span> Wait {{ waitDays() }} days — gives ₹{{ waitSavings() | number:'1.0-0' }} more buffer
                </div>
                <div class="flex items-center gap-2 text-sm" style="color: var(--color-text-secondary);">
                  <span>🎯</span> Spend ₹{{ saferAmount() | number:'1.0-0' }} instead (within comfortable range)
                </div>
                @if (verdict() === 'risky') {
                  <div class="flex items-center gap-2 text-sm" style="color: var(--color-text-secondary);">
                    <span>📥</span> Save to inbox — revisit this decision tomorrow
                  </div>
                }
              </div>
            </div>
          }

          <!-- Actions -->
          <div class="flex gap-3">
            @if (verdict() === 'comfortable') {
              <button class="flex-1 btn btn-primary"
                (click)="logThisExpense()">
                ✓ Log this expense
              </button>
            } @else {
              <button class="flex-1 btn"
                style="background: var(--color-surface); border: 1px solid var(--color-border); color: var(--color-text-primary);"
                (click)="saveToInbox()">
                📥 Save for later
              </button>
              <button class="flex-1 btn btn-primary" (click)="logThisExpense()">
                Log anyway
              </button>
            }
          </div>

          @if (saved()) {
            <div class="text-center text-sm font-semibold animate-scale-in" style="color: #10b981;">
              ✓ {{ savedMessage() }}
            </div>
          }
        }

      } @else if (amount() === 0) {
        <!-- Empty state -->
        <div class="ft-card text-center">
          <div class="text-5xl mb-3">🤔</div>
          <p class="text-sm font-medium" style="color: var(--color-text-secondary);">Enter an amount to get your honest affordability verdict</p>
          <p class="text-xs mt-1" style="color: var(--color-text-muted);">Considers your budget, goals, upcoming bills & burn rate</p>
        </div>
      }

    </div>
  `,
})
export class AffordComponent implements OnInit {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly goalService = inject(GoalService);
  private readonly expenseService = inject(ExpenseService);
  private readonly drill = inject(DrillDownService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly saved = signal(false);
  readonly savedMessage = signal('');

  rawAmount = 0;
  readonly description = signal('');
  readonly amount = signal(0);
  readonly quickAmounts = QUICK_AMOUNTS;

  private readonly _dashboard = signal<DashboardAnalytics | null>(null);
  private readonly _goals = signal<Goal[]>([]);
  private readonly _upcomingBills = signal<Subscription[]>([]);
  private readonly _dailyBurn = signal(0);
  private readonly _recentExpenses = signal<Expense[]>([]);

  onAmountChange(): void { this.amount.set(this.rawAmount ?? 0); this.saved.set(false); }

  setAmount(a: number): void { this.rawAmount = a; this.amount.set(a); this.saved.set(false); }

  // ── Verdict Logic ─────────────────────────────────────────────────────────

  verdict = computed((): AffordVerdict => {
    const amt = this.amount();
    if (!amt) return null;
    const d = this._dashboard();
    if (!d) return null;

    const remaining = d.remainingBudget;
    const upcoming = this._upcomingBills()
      .filter(s => {
        const due = new Date(s.nextBillingDate).getTime();
        return (due - Date.now()) <= 30 * 86400000;
      })
      .reduce((s, sub) => s + sub.amount, 0);

    const trulySafe = Math.max(0, remaining - upcoming);
    const budgetImpact = trulySafe > 0 ? amt / trulySafe : 1;
    const runwayAfter = this._dailyBurn() > 0
      ? (trulySafe - amt) / this._dailyBurn()
      : 30;

    if (budgetImpact <= 0.25 && runwayAfter >= 15) return 'comfortable';
    if (budgetImpact <= 0.6 && runwayAfter >= 7) return 'risky';
    return 'unsafe';
  });

  verdictLabel = computed((): string => ({
    comfortable: 'Comfortable ✓',
    risky: 'Risky — Think Twice',
    unsafe: 'Not Advisable',
    null: '',
  }[this.verdict() ?? 'null'] ?? ''));

  verdictEmoji = computed((): string => ({
    comfortable: '✅', risky: '⚠️', unsafe: '🚫', null: '',
  }[this.verdict() ?? 'null'] ?? ''));

  verdictDescription = computed((): string => ({
    comfortable: 'Your budget can absorb this comfortably. You still have healthy runway after this purchase.',
    risky: 'This will stretch your budget. You can do it, but weigh it carefully against your goals.',
    unsafe: 'This would significantly pressure your finances and delay your goals.',
    null: '',
  }[this.verdict() ?? 'null'] ?? ''));

  verdictBg = computed((): string => ({
    comfortable: 'linear-gradient(135deg, #064e3b, #065f46)',
    risky: 'linear-gradient(135deg, #78350f, #92400e)',
    unsafe: 'linear-gradient(135deg, #7f1d1d, #991b1b)',
    null: '',
  }[this.verdict() ?? 'null'] ?? ''));

  // ── Analysis Factors ──────────────────────────────────────────────────────

  affordFactors = computed<AffordFactor[]>(() => {
    const d = this._dashboard();
    const amt = this.amount();
    if (!d || !amt) return [];
    const factors: AffordFactor[] = [];

    const remaining = d.remainingBudget;
    const upcoming = this._upcomingBills()
      .filter(s => (new Date(s.nextBillingDate).getTime() - Date.now()) <= 30 * 86400000)
      .reduce((s, sub) => s + sub.amount, 0);
    const trulySafe = Math.max(0, remaining - upcoming);

    factors.push({
      icon: '💰',
      label: 'Truly safe to spend',
      value: `₹${trulySafe.toLocaleString('en-IN')} available`,
      impact: trulySafe > amt * 2 ? 'positive' : trulySafe > amt ? 'neutral' : 'negative',
    });

    factors.push({
      icon: '🔥',
      label: 'Current daily burn rate',
      value: `₹${this._dailyBurn().toLocaleString('en-IN')}/day`,
      impact: this._dailyBurn() < (d.monthlyIncome / 40) ? 'positive' : 'negative',
      drillKind: 'burn',
    });

    if (upcoming > 0) {
      factors.push({
        icon: '📅',
        label: 'Upcoming bills (30 days)',
        value: `₹${upcoming.toLocaleString('en-IN')} committed`,
        impact: upcoming > remaining * 0.5 ? 'negative' : 'neutral',
      });
    }

    const runwayAfter = this._dailyBurn() > 0
      ? Math.round((trulySafe - amt) / this._dailyBurn())
      : 30;
    factors.push({
      icon: '⏱',
      label: 'Budget runway after purchase',
      value: `${Math.max(0, runwayAfter)} days`,
      impact: runwayAfter >= 15 ? 'positive' : runwayAfter >= 7 ? 'neutral' : 'negative',
    });

    const savingsRate = d.savingsRate ?? 0;
    factors.push({
      icon: '📈',
      label: 'Monthly savings rate',
      value: `${savingsRate.toFixed(0)}%`,
      impact: savingsRate >= 20 ? 'positive' : savingsRate >= 10 ? 'neutral' : 'negative',
    });

    return factors;
  });

  // ── Goal Impact ────────────────────────────────────────────────────────────

  goalImpacts = computed<GoalImpact[]>(() => {
    const goals = this._goals().filter(g => !g.isCompleted);
    const d = this._dashboard();
    const amt = this.amount();
    if (!d || !amt || !goals.length) return [];

    const monthlySavings = Math.max(0, d.monthlyIncome - d.monthlyExpenses);
    return goals
      .map(g => {
        const remaining = g.targetAmount - g.currentAmount;
        if (remaining <= 0) return null;
        const monthsToGoal = monthlySavings > 0 ? remaining / monthlySavings : 12;
        const daysDelay = monthlySavings > 0 ? Math.round((amt / monthlySavings) * 30) : 0;
        return {
          title: g.title,
          icon: g.icon ?? '⭐',
          daysDelay,
          targetAmount: g.targetAmount,
          currentAmount: g.currentAmount,
        };
      })
      .filter((g): g is GoalImpact => g !== null)
      .sort((a, b) => b.daysDelay - a.daysDelay)
      .slice(0, 3);
  });

  waitDays = computed(() => {
    const burn = this._dailyBurn();
    const d = this._dashboard();
    if (!d || !burn) return 7;
    const needed = this.amount() * 0.2;
    return Math.max(3, Math.ceil(needed / burn));
  });

  waitSavings = computed(() => this.waitDays() * this._dailyBurn() * 0.1);

  saferAmount = computed(() => {
    const d = this._dashboard();
    if (!d) return 0;
    const upcoming = this._upcomingBills()
      .filter(s => (new Date(s.nextBillingDate).getTime() - Date.now()) <= 30 * 86400000)
      .reduce((s, sub) => s + sub.amount, 0);
    const safe = Math.max(0, d.remainingBudget - upcoming);
    return Math.round(safe * 0.2);
  });

  // ── Cross-links & drill-down ───────────────────────────────────────────────
  goToGoals(): void { this.router.navigate(['/goals']); }

  private expenseRow = (e: Expense): DrillRow => {
    const cat = getCategoryById(e.categoryId);
    return {
      _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
      subtitle: cat?.name ?? e.categoryId, glyph: cat?.icon ?? '📦', tone: '#FF5C5C',
    };
  };

  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }

  /** Daily burn factor → the last 14 days of expenses that set it. */
  openBurnDrill(): void {
    this.drill.open({
      title: 'Recent spending · last 14 days',
      subtitle: 'What sets your daily burn rate',
      tone: 'coral', totalLabel: 'Spent (14d)', hasPeriod: false,
      sorts: DRILL_SORTS, defaultSort: 'date', fetch: this.inMemoryFetch(this._recentExpenses().map(this.expenseRow)),
      fullView: { route: '/expenses' },
      emptyText: 'No expenses in the last 14 days',
    });
  }

  logThisExpense(): void {
    this.saved.set(true);
    this.savedMessage.set('Navigating to add expense…');
    setTimeout(() => {
      window.location.href = '/expenses/new';
    }, 600);
  }

  saveToInbox(): void {
    try {
      const items = JSON.parse(localStorage.getItem('ft_quick_inbox') ?? '[]');
      const entry = {
        id: crypto.randomUUID(),
        raw: `${this.description() || 'purchase'} ₹${this.amount()}`,
        amount: this.amount(),
        title: this.description() || 'Purchase',
        categoryId: 'other',
        timestamp: Date.now(),
      };
      localStorage.setItem('ft_quick_inbox', JSON.stringify([entry, ...items].slice(0, 50)));
      this.saved.set(true);
      this.savedMessage.set('Saved to inbox — revisit when ready');
    } catch {}
  }

  ngOnInit(): void {
    const now = new Date();
    const start14 = new Date(now.getTime() - 14 * 86400000).toISOString().split('T')[0];
    forkJoin({
      dashboard: this.analyticsService.getDashboard(),
      bills: this.subscriptionService.getUpcomingRenewals(30),
      goals: this.goalService.getGoals(),
      recent: this.expenseService.getExpenses({ startDate: start14, limit: 200 }),
    }).subscribe({
      next: ({ dashboard, bills, goals, recent }) => {
        this._dashboard.set(dashboard);
        this._upcomingBills.set(bills);
        this._goals.set(goals);
        this._recentExpenses.set(recent.items);
        const burn = Math.round(recent.items.reduce((s, e) => s + e.amount, 0) / 14);
        this._dailyBurn.set(burn);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}

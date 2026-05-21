import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ExpenseService } from '../expenses/services/expense.service';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { Expense, getCategoryById } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

type StressType = 'late_night' | 'weekend' | 'impulse_category';

interface TaggedExpense extends Expense {
  stressTypes: StressType[];
  isStress: boolean;
}

interface StressBreakdown {
  type: StressType;
  label: string;
  icon: string;
  color: string;
  total: number;
  count: number;
  pct: number;
  tip: string;
}

interface ProfileCard {
  label: string;
  value: string;
  sub: string;
  icon: string;
  color: string;
  level: 'low' | 'medium' | 'high';
}

// Categories that signal stress/impulse spending
const STRESS_CATEGORY_IDS = new Set([
  'food_delivery', 'entertainment', 'shopping', 'clothing', 'electronics',
  'gaming', 'movies', 'bar', 'streaming', 'events', 'coffee', 'dining_out',
]);

// Categories that are essential / non-stress
const NON_STRESS_CATEGORY_IDS = new Set([
  'groceries', 'utilities', 'health', 'pharmacy', 'gym', 'dental',
  'health_insurance', 'rent', 'internet', 'home_maintenance', 'home_loan',
  'investments', 'mutual_funds', 'insurance', 'emi', 'taxes', 'education',
  'tuition', 'books', 'public_transport', 'vehicle_service',
]);

function isLateNight(exp: Expense): boolean {
  // Prefer createdAt (has time info); fall back to transactionDate
  const dateStr = exp.createdAt || exp.transactionDate;
  const h = new Date(dateStr).getHours();
  return h >= 22 || h < 6;
}

function isWeekend(exp: Expense): boolean {
  const day = new Date(exp.transactionDate).getDay();
  return day === 0 || day === 6;
}

function isImpulseCategory(exp: Expense): boolean {
  return STRESS_CATEGORY_IDS.has(exp.categoryId);
}

@Component({
  selector: 'app-stress',
  standalone: true,
  imports: [DecimalPipe, SkeletonComponent, CurrencyFormatPipe, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Stress Budget</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Detect and quantify emotionally-driven spending patterns in your last 60 days</p>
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
          <div class="text-4xl mb-3">😤</div>
          <p style="color: var(--color-text-muted);" class="text-sm">Failed to load data. Please try again.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      } @else {

        <!-- ── Hero Stats ── -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">

          <div class="ft-card">
            <div class="text-2xl mb-2">😰</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Stress Spending</div>
            <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #FF5C5C;">
              {{ stressTotal() | currencyFormat }}
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">
              {{ stressPct() | number:'1.0-0' }}% of total spend
            </div>
          </div>

          <div class="ft-card">
            <div class="text-2xl mb-2">🌙</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Late-Night Spend</div>
            <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #F59E0B;">
              {{ lateNightTotal() | currencyFormat }}
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">
              {{ lateNightCount() }} transactions after 10 PM or before 6 AM
            </div>
          </div>

          <div class="ft-card">
            <div class="text-2xl mb-2">📅</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Weekend Spike</div>
            <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #8B5CF6;">
              {{ weekendSpike() | number:'1.1-1' }}x
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">
              vs weekday daily average ({{ weekendTotal() | currencyFormat }} weekends)
            </div>
          </div>

        </div>

        <!-- ── Stress Score Banner ── -->
        <div class="ft-card" style="position:relative;">
          <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + stressLevelColor() + ';box-shadow:0 0 0 3px ' + stressLevelColor() + '2e,0 0 10px ' + stressLevelColor() + '99;pointer-events:none;'"></div>
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-4">
              <div class="text-4xl">{{ stressLevelIcon() }}</div>
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Your Stress Spending Profile</p>
                <p style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary);">
                  {{ stressLevelLabel() }}
                </p>
                <p class="text-sm mt-0.5" style="color: var(--color-text-secondary);">{{ stressLevelDescription() }}</p>
              </div>
            </div>
            <div class="text-right flex-shrink-0 ml-4">
              <div class="text-3xl font-bold" style="font-family: 'JetBrains Mono', monospace;"
                [style.color]="stressLevelColor()">
                {{ stressPct() | number:'1.0-0' }}%
              </div>
              <div class="text-xs mt-0.5" style="color: var(--color-text-muted);">stress ratio</div>
            </div>
          </div>
          <!-- Progress bar -->
          <app-progress-bar class="mt-4" [percentage]="stressPct()" [color]="stressLevelColor()" [showLabel]="false"></app-progress-bar>
        </div>

        <!-- ── Breakdown by Type ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Breakdown</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                Stress Spending Types
              </h3>
            </div>
            <span class="text-2xl">🔍</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            @for (b of stressBreakdown(); track b.type) {
              <div class="p-4 rounded-xl" [style.background]="b.color + '10'" [style.border]="'1px solid ' + b.color + '30'">
                <div class="flex items-center justify-between mb-3">
                  <span class="text-2xl">{{ b.icon }}</span>
                  <span class="badge text-xs font-bold px-2 py-1 rounded-lg"
                    [style.background]="b.color + '20'"
                    [style.color]="b.color">
                    {{ b.pct | number:'1.0-0' }}%
                  </span>
                </div>
                <div class="text-sm font-bold mb-0.5" style="color: var(--color-text-primary);">{{ b.label }}</div>
                <div class="text-xl font-bold mb-1" style="font-family: 'JetBrains Mono', monospace;"
                  [style.color]="b.color">{{ b.total | currencyFormat }}</div>
                <div class="text-xs mb-3" style="color: var(--color-text-muted);">{{ b.count }} transactions</div>
                <app-progress-bar class="mb-1" [percentage]="b.pct" [color]="b.color" [showLabel]="false"></app-progress-bar>
              </div>
            }
          </div>
        </div>

        <!-- ── Tips for each type detected ── -->
        @if (activeTips().length > 0) {
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Personalised Advice</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                  Tips for Your Patterns
                </h3>
              </div>
              <span class="text-2xl">💬</span>
            </div>
            <div class="space-y-3">
              @for (tip of activeTips(); track tip.title) {
                <div class="flex items-start gap-4 p-4 rounded-xl" style="background: var(--color-bg-secondary); border: 1px solid var(--color-border);">
                  <div class="text-2xl flex-shrink-0">{{ tip.icon }}</div>
                  <div>
                    <div class="text-sm font-bold mb-1" style="color: var(--color-text-primary);">{{ tip.title }}</div>
                    <div class="text-sm leading-relaxed" style="color: var(--color-text-secondary);">{{ tip.body }}</div>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Stress Expense List ── -->
        @if (stressExpenses().length > 0) {
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Flagged Transactions</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                  Likely Stress-Driven Purchases
                </h3>
              </div>
              <span class="text-2xl">🚩</span>
            </div>
            <div class="space-y-2">
              @for (exp of stressExpenses().slice(0, 20); track exp._id) {
                <div class="flex items-center gap-3 p-3 rounded-xl"
                  style="border: 1px solid var(--color-border); background: var(--color-bg-secondary);">

                  <div class="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                    [style.background]="(getCat(exp.categoryId)?.color ?? '#6B7280') + '20'">
                    {{ getCat(exp.categoryId)?.icon ?? '📦' }}
                  </div>

                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ exp.title }}</div>
                    <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                      @for (type of exp.stressTypes; track type) {
                        <span class="text-xs px-1.5 py-0.5 rounded-md font-bold"
                          [style.background]="stressTypeMeta(type).color + '20'"
                          [style.color]="stressTypeMeta(type).color">
                          {{ stressTypeMeta(type).icon }} {{ stressTypeMeta(type).label }}
                        </span>
                      }
                      <span class="text-xs" style="color: var(--color-text-muted);">{{ formatDate(exp.transactionDate) }}</span>
                    </div>
                  </div>

                  <div class="text-sm font-bold flex-shrink-0" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                    {{ exp.amount | currencyFormat }}
                  </div>
                </div>
              }
              @if (stressExpenses().length > 20) {
                <p class="text-xs text-center pt-2" style="color: var(--color-text-muted);">
                  +{{ stressExpenses().length - 20 }} more stress transactions
                </p>
              }
            </div>
          </div>
        }

        <!-- ── Non-Stress Affirmation ── -->
        @if (nonStressTotal() > 0) {
          <div class="ft-card" style="background: rgba(16,185,129,0.05); border: 1px solid rgba(16,185,129,0.2);">
            <div class="flex items-center gap-4">
              <div class="text-3xl">✅</div>
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: #10B981;">Healthy Spending</p>
                <p style="font-family: 'Syne', sans-serif; font-weight: 700; color: var(--color-text-primary);">
                  {{ nonStressTotal() | currencyFormat }} went to essentials
                </p>
                <p class="text-sm mt-0.5" style="color: var(--color-text-secondary);">
                  Groceries, health, utilities, education — {{ nonStressPct() | number:'1.0-0' }}% of your spending is grounded.
                </p>
              </div>
            </div>
          </div>
        }

      }
    </div>
  `,
})
export class StressComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);

  isLoading = signal(true);
  error = signal(false);
  private allExpenses = signal<Expense[]>([]);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.error.set(false);

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 60);

    this.expenseService.getExpenses({
      limit: 300,
      startDate: startDate.toISOString().slice(0, 10),
      endDate: endDate.toISOString().slice(0, 10),
    }).subscribe({
      next: res => {
        this.allExpenses.set(res.items);
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.isLoading.set(false);
      },
    });
  }

  getCat = getCategoryById;

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
  }

  stressTypeMeta(type: StressType): { label: string; icon: string; color: string } {
    switch (type) {
      case 'late_night':       return { label: 'Late-Night', icon: '🌙', color: '#F59E0B' };
      case 'weekend':          return { label: 'Weekend', icon: '📅', color: '#8B5CF6' };
      case 'impulse_category': return { label: 'Impulse', icon: '⚡', color: '#FF5C5C' };
    }
  }

  taggedExpenses = computed<TaggedExpense[]>(() => {
    return this.allExpenses().map(exp => {
      const types: StressType[] = [];
      if (isLateNight(exp)) types.push('late_night');
      if (isWeekend(exp)) types.push('weekend');
      if (isImpulseCategory(exp)) types.push('impulse_category');
      return { ...exp, stressTypes: types, isStress: types.length > 0 };
    });
  });

  stressExpenses = computed(() => this.taggedExpenses().filter(e => e.isStress).sort((a, b) => b.amount - a.amount));

  totalSpent = computed(() => this.allExpenses().reduce((s, e) => s + e.amount, 0));

  stressTotal = computed(() => this.stressExpenses().reduce((s, e) => s + e.amount, 0));

  stressPct = computed(() => {
    const t = this.totalSpent();
    return t > 0 ? Math.min((this.stressTotal() / t) * 100, 100) : 0;
  });

  // Late-night
  lateNightExpenses = computed(() => this.taggedExpenses().filter(e => e.stressTypes.includes('late_night')));
  lateNightTotal = computed(() => this.lateNightExpenses().reduce((s, e) => s + e.amount, 0));
  lateNightCount = computed(() => this.lateNightExpenses().length);

  // Weekend
  weekendExpenses = computed(() => this.taggedExpenses().filter(e => e.stressTypes.includes('weekend')));
  weekendTotal = computed(() => this.weekendExpenses().reduce((s, e) => s + e.amount, 0));

  weekdayExpenses = computed(() => this.taggedExpenses().filter(e => !isWeekend(e)));

  weekendSpike = computed(() => {
    const weekendDays = 60 * (2 / 7); // approx weekend days in 60-day window
    const weekdayDays = 60 * (5 / 7);
    const weekendAvgDay = weekendDays > 0 ? this.weekendTotal() / weekendDays : 0;
    const weekdayTotal = this.weekdayExpenses().reduce((s, e) => s + e.amount, 0);
    const weekdayAvgDay = weekdayDays > 0 ? weekdayTotal / weekdayDays : 1;
    return weekdayAvgDay > 0 ? weekendAvgDay / weekdayAvgDay : 1;
  });

  // Impulse category
  impulseExpenses = computed(() => this.taggedExpenses().filter(e => e.stressTypes.includes('impulse_category')));
  impulseTotal = computed(() => this.impulseExpenses().reduce((s, e) => s + e.amount, 0));

  stressBreakdown = computed<StressBreakdown[]>(() => {
    const total = this.totalSpent();
    return [
      {
        type: 'late_night' as StressType,
        label: 'Late-Night Spending',
        icon: '🌙',
        color: '#F59E0B',
        total: this.lateNightTotal(),
        count: this.lateNightCount(),
        pct: total > 0 ? (this.lateNightTotal() / total) * 100 : 0,
        tip: 'Purchases made between 10 PM and 6 AM',
      },
      {
        type: 'weekend' as StressType,
        label: 'Weekend Spikes',
        icon: '📅',
        color: '#8B5CF6',
        total: this.weekendTotal(),
        count: this.weekendExpenses().length,
        pct: total > 0 ? (this.weekendTotal() / total) * 100 : 0,
        tip: 'Saturday & Sunday spending',
      },
      {
        type: 'impulse_category' as StressType,
        label: 'Impulse Categories',
        icon: '⚡',
        color: '#FF5C5C',
        total: this.impulseTotal(),
        count: this.impulseExpenses().length,
        pct: total > 0 ? (this.impulseTotal() / total) * 100 : 0,
        tip: 'Food delivery, shopping, entertainment, gaming',
      },
    ];
  });

  // Non-stress (essential) spending
  nonStressTotal = computed(() =>
    this.allExpenses()
      .filter(e => NON_STRESS_CATEGORY_IDS.has(e.categoryId))
      .reduce((s, e) => s + e.amount, 0)
  );

  nonStressPct = computed(() => {
    const t = this.totalSpent();
    return t > 0 ? (this.nonStressTotal() / t) * 100 : 0;
  });

  // Stress Level
  stressLevelColor = computed(() => {
    const pct = this.stressPct();
    if (pct < 20) return '#10B981';
    if (pct < 40) return '#F59E0B';
    return '#FF5C5C';
  });

  stressLevelIcon = computed(() => {
    const pct = this.stressPct();
    if (pct < 20) return '😌';
    if (pct < 40) return '😬';
    return '😰';
  });

  stressLevelLabel = computed(() => {
    const pct = this.stressPct();
    if (pct < 20) return 'Low Stress Spending';
    if (pct < 40) return 'Moderate Stress Spending';
    return 'High Stress Spending';
  });

  stressLevelDescription = computed(() => {
    const pct = this.stressPct();
    if (pct < 20) return 'Most of your spending looks intentional and planned. Great financial mindfulness!';
    if (pct < 40) return 'Some patterns suggest emotional spending. A few small habit shifts could help.';
    return 'A significant portion of your spending happens in high-stress contexts. Let\'s work on this together.';
  });

  // Tips active based on detected patterns
  activeTips = computed(() => {
    const tips: { icon: string; title: string; body: string }[] = [];
    const bd = this.stressBreakdown();

    const lateNight = bd.find(b => b.type === 'late_night');
    const weekend = bd.find(b => b.type === 'weekend');
    const impulse = bd.find(b => b.type === 'impulse_category');

    if (lateNight && lateNight.pct > 5) {
      tips.push({
        icon: '🌙',
        title: 'Tame the Late-Night Scroll-and-Spend',
        body: `You spent ${this.lateNightTotal().toLocaleString('en-IN', { maximumFractionDigits: 0 })} ₹ in transactions after 10 PM or before 6 AM. Try putting your phone on Do Not Disturb after 9 PM and delete one-click payment apps from your home screen.`,
      });
    }

    if (weekend && this.weekendSpike() > 1.5) {
      tips.push({
        icon: '📅',
        title: 'Weekend Spending Rituals',
        body: `Your weekend daily spend is ${this.weekendSpike().toFixed(1)}x higher than weekdays. Plan weekend activities in advance with a fixed "fun budget" to enjoy yourself without the financial hangover.`,
      });
    }

    if (impulse && impulse.pct > 15) {
      tips.push({
        icon: '⚡',
        title: 'The 24-Hour Rule for Impulse Buys',
        body: `Food delivery, shopping, and entertainment account for a large portion of your spending. Before any unplanned purchase over ₹500, wait 24 hours. You'll find that most impulses pass.`,
      });
    }

    if (tips.length === 0) {
      tips.push({
        icon: '🌟',
        title: 'You\'re Doing Great!',
        body: 'Your spending patterns look healthy. Keep tracking to maintain this awareness and continue making intentional financial decisions.',
      });
    }

    return tips;
  });
}

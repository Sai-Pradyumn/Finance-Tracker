import {
  Component, OnInit, OnDestroy, signal, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { GoalService } from '../goals/services/goal.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { UserStateService } from '../../core/services/user-state.service';
import { DashboardAnalytics, Goal } from '../../shared/types/index';

interface FocusSessionLog { date: string; durationSec: number; action: string; }
const SESSIONS_KEY = 'focus_sessions';

type SessionPhase = 'intro' | 'session' | 'complete';
type SlideKey = 'balance' | 'leaks' | 'goals' | 'action';

interface Slide {
  key: SlideKey;
  icon: string;
  title: string;
  subtitle: string;
}

const SLIDES: Slide[] = [
  { key: 'balance',  icon: '💰', title: 'Your Balance',    subtitle: 'Where do you stand today?' },
  { key: 'leaks',    icon: '🔍', title: 'Biggest Leaks',   subtitle: 'Where is money quietly escaping?' },
  { key: 'goals',    icon: '⭐', title: 'Goal Progress',   subtitle: 'Are you moving forward?' },
  { key: 'action',   icon: '⚡', title: 'One Action',      subtitle: 'What will you do differently?' },
];

const SESSION_SECONDS = 600; // 10 minutes

@Component({
  selector: 'app-focus',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <!-- Full-screen ambient overlay -->
    <div class="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden"
      [style.background]="ambientBg()"
      style="transition: background 1s ease;">

      <!-- Ambient floating orbs -->
      <div class="absolute pointer-events-none opacity-20"
        style="top: 10%; left: 15%; width: 300px; height: 300px; border-radius: 50%; filter: blur(80px); background: rgba(139,92,246,0.6); animation: float 8s ease-in-out infinite;"></div>
      <div class="absolute pointer-events-none opacity-15"
        style="bottom: 15%; right: 10%; width: 250px; height: 250px; border-radius: 50%; filter: blur(60px); background: rgba(255,92,92,0.5); animation: float 12s ease-in-out infinite reverse;"></div>
      <div class="absolute pointer-events-none opacity-10"
        style="top: 50%; left: 50%; transform: translate(-50%, -50%); width: 400px; height: 400px; border-radius: 50%; filter: blur(100px); background: rgba(16,185,129,0.3); animation: float 15s ease-in-out infinite;"></div>

      @if (phase() === 'intro') {
        <!-- ══ INTRO ══ -->
        <div class="text-center px-6 max-w-md animate-fade-in">
          <div class="text-7xl mb-6 animate-float">🧘</div>
          <h1 class="text-3xl font-extrabold text-white mb-3" style="font-family: 'Syne', sans-serif;">
            Financial Focus Session
          </h1>
          <p class="text-white/70 text-sm mb-8 leading-relaxed">
            10 minutes. No distractions. Just you and your money.
            Review where you are, spot the leaks, and leave with one clear action.
          </p>

          @if (sessionCount() > 0) {
            <p class="text-white/50 text-xs mb-6">🧘 {{ sessionCount() }} focus session{{ sessionCount() === 1 ? '' : 's' }} completed so far</p>
          }

          <div class="flex flex-col gap-3 mb-8">
            @for (slide of slides; track slide.key) {
              <div class="flex items-center gap-3 px-4 py-3 rounded-xl text-left"
                style="background: rgba(255,255,255,0.08); backdrop-filter: blur(8px);">
                <span class="text-xl">{{ slide.icon }}</span>
                <div>
                  <div class="text-sm font-semibold text-white">{{ slide.title }}</div>
                  <div class="text-xs text-white/60">{{ slide.subtitle }}</div>
                </div>
              </div>
            }
          </div>

          <button
            (click)="startSession()"
            class="w-full py-4 rounded-2xl text-white font-bold text-lg transition-all duration-200 active:scale-95"
            style="background: rgba(255,255,255,0.15); border: 1.5px solid rgba(255,255,255,0.25); backdrop-filter: blur(8px);">
            Begin Session →
          </button>

          <button routerLink="/dashboard" class="mt-3 text-sm text-white/50 hover:text-white/80 transition-colors">
            ← Back to Dashboard
          </button>
        </div>
      }

      @if (phase() === 'session') {
        <!-- ══ SESSION ══ -->
        <div class="w-full max-w-lg px-6 flex flex-col items-center" style="min-height: 100vh; justify-content: center;">

          <!-- Timer ring -->
          <div class="relative w-20 h-20 mb-6">
            <svg viewBox="0 0 80 80" class="w-full h-full" style="transform: rotate(-90deg);">
              <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="4"/>
              <circle cx="40" cy="40" r="34" fill="none"
                stroke="rgba(255,255,255,0.8)"
                stroke-width="4"
                stroke-linecap="round"
                [attr.stroke-dasharray]="213"
                [attr.stroke-dashoffset]="213 - (213 * timeRemaining() / SESSION_SECONDS)"
                style="transition: stroke-dashoffset 1s linear;"/>
            </svg>
            <div class="absolute inset-0 flex items-center justify-center">
              <span class="text-sm font-bold text-white" style="font-family: 'JetBrains Mono', monospace;">
                {{ formatTime() }}
              </span>
            </div>
          </div>

          <!-- Slide indicator -->
          <div class="flex items-center gap-2 mb-8">
            @for (s of slides; track s.key; let i = $index) {
              <div class="rounded-full transition-all duration-300"
                [style.width]="currentSlide() === i ? '24px' : '8px'"
                [style.height]="'8px'"
                [style.background]="currentSlide() === i ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.25)'">
              </div>
            }
          </div>

          <!-- Slide content -->
          @if (!loading()) {
            <div class="w-full animate-fade-in">

              @if (currentSlideKey() === 'balance') {
                <div class="text-center">
                  <div class="text-5xl mb-4">💰</div>
                  <h2 class="text-2xl font-bold text-white mb-6" style="font-family: 'Syne', sans-serif;">Your Balance</h2>
                  <div class="grid grid-cols-3 gap-4 mb-6">
                    <div class="p-4 rounded-2xl text-center" style="background: rgba(255,255,255,0.1);">
                      <div class="text-xs text-white/60 mb-1">Income</div>
                      <div class="text-lg font-bold text-white" style="font-family: 'JetBrains Mono', monospace;">
                        ₹{{ (dashboard()?.monthlyIncome ?? 0) | number:'1.0-0' }}
                      </div>
                    </div>
                    <div class="p-4 rounded-2xl text-center" style="background: rgba(255,255,255,0.1);">
                      <div class="text-xs text-white/60 mb-1">Spent</div>
                      <div class="text-lg font-bold text-white" style="font-family: 'JetBrains Mono', monospace;">
                        ₹{{ (dashboard()?.monthlyExpenses ?? 0) | number:'1.0-0' }}
                      </div>
                    </div>
                    <div class="p-4 rounded-2xl text-center" style="background: rgba(255,255,255,0.1);">
                      <div class="text-xs text-white/60 mb-1">Saved</div>
                      <div class="text-lg font-bold" style="font-family: 'JetBrains Mono', monospace; color: #34d399;">
                        ₹{{ netSaved() | number:'1.0-0' }}
                      </div>
                    </div>
                  </div>
                  <p class="text-white/70 text-sm">{{ balanceInsight() }}</p>
                </div>
              }

              @if (currentSlideKey() === 'leaks') {
                <div class="text-center">
                  <div class="text-5xl mb-4">🔍</div>
                  <h2 class="text-2xl font-bold text-white mb-6" style="font-family: 'Syne', sans-serif;">Biggest Leaks</h2>
                  <div class="space-y-3 text-left mb-4">
                    @for (cat of topLeaks(); track cat.categoryId) {
                      <div class="flex items-center gap-3 p-3 rounded-xl"
                        style="background: rgba(255,255,255,0.1);">
                        <div class="text-xl">{{ catEmoji(cat.categoryId) }}</div>
                        <div class="flex-1 min-w-0">
                          <div class="text-sm font-semibold text-white capitalize">
                            {{ cat.categoryName || cat.categoryId.replace('_', ' ') }}
                          </div>
                          <div class="h-1.5 rounded-full mt-1" style="background: rgba(255,255,255,0.2);">
                            <div class="h-full rounded-full" style="background: #f87171;"
                              [style.width]="(cat.percentage) + '%'"></div>
                          </div>
                        </div>
                        <div class="text-sm font-bold text-white flex-shrink-0"
                          style="font-family: 'JetBrains Mono', monospace;">
                          ₹{{ cat.total | number:'1.0-0' }}
                        </div>
                      </div>
                    }
                  </div>
                  <p class="text-white/70 text-sm">{{ leakInsight() }}</p>
                </div>
              }

              @if (currentSlideKey() === 'goals') {
                <div class="text-center">
                  <div class="text-5xl mb-4">⭐</div>
                  <h2 class="text-2xl font-bold text-white mb-6" style="font-family: 'Syne', sans-serif;">Goal Progress</h2>
                  @if (activeGoals().length === 0) {
                    <div class="p-6 rounded-2xl mb-4" style="background: rgba(255,255,255,0.1);">
                      <p class="text-white/70">No active goals yet.</p>
                      <a routerLink="/goals" class="text-sm text-white/90 underline mt-2 block">Set your first goal →</a>
                    </div>
                  } @else {
                    <div class="space-y-3 text-left mb-4">
                      @for (g of activeGoals(); track g._id) {
                        <div class="p-3 rounded-xl" style="background: rgba(255,255,255,0.1);">
                          <div class="flex items-center justify-between mb-2">
                            <div class="flex items-center gap-2">
                              <span>{{ g.icon ?? '⭐' }}</span>
                              <span class="text-sm font-semibold text-white">{{ g.title }}</span>
                            </div>
                            <span class="text-xs font-bold text-white/70" style="font-family: 'JetBrains Mono', monospace;">
                              {{ goalPct(g) }}%
                            </span>
                          </div>
                          <div class="h-2 rounded-full" style="background: rgba(255,255,255,0.2);">
                            <div class="h-full rounded-full transition-all duration-700"
                              [style.width]="goalPct(g) + '%'"
                              style="background: #34d399;">
                            </div>
                          </div>
                          <div class="flex justify-between mt-1">
                            <span class="text-xs text-white/50">₹{{ g.currentAmount | number:'1.0-0' }}</span>
                            <span class="text-xs text-white/50">₹{{ g.targetAmount | number:'1.0-0' }}</span>
                          </div>
                        </div>
                      }
                    </div>
                  }
                  <p class="text-white/70 text-sm">{{ goalInsight() }}</p>
                </div>
              }

              @if (currentSlideKey() === 'action') {
                <div class="text-center">
                  <div class="text-5xl mb-4">⚡</div>
                  <h2 class="text-2xl font-bold text-white mb-3" style="font-family: 'Syne', sans-serif;">Your One Action</h2>
                  <p class="text-white/70 text-sm mb-6">Based on your review, the single most impactful thing you can do:</p>
                  <div class="p-6 rounded-2xl mb-6" style="background: rgba(255,255,255,0.12); border: 1.5px solid rgba(255,255,255,0.2);">
                    <div class="text-3xl mb-3">{{ oneActionIcon() }}</div>
                    <div class="text-lg font-bold text-white mb-2">{{ oneActionTitle() }}</div>
                    <div class="text-sm text-white/70">{{ oneActionDescription() }}</div>
                  </div>
                  <button
                    (click)="completeSession()"
                    class="w-full py-4 rounded-2xl font-bold text-lg text-white transition-all duration-200 active:scale-95"
                    style="background: rgba(255,255,255,0.2); border: 1.5px solid rgba(255,255,255,0.3);">
                    Complete Session ✓
                  </button>
                </div>
              }

            </div>
          }

          <!-- Navigation -->
          <div class="flex items-center gap-4 mt-8">
            @if (currentSlide() > 0) {
              <button (click)="prevSlide()" class="px-4 py-2 rounded-xl text-sm text-white/70 hover:text-white transition-colors"
                style="background: rgba(255,255,255,0.1);">
                ← Back
              </button>
            }
            @if (currentSlide() < slides.length - 1) {
              <button (click)="nextSlide()"
                class="flex-1 py-3 rounded-2xl font-semibold text-white transition-all duration-200 active:scale-95"
                style="background: rgba(255,255,255,0.15); border: 1px solid rgba(255,255,255,0.25);">
                Next →
              </button>
            }
          </div>

          <!-- Skip -->
          <button (click)="endSession()" class="mt-4 text-xs text-white/40 hover:text-white/60 transition-colors">
            End session early
          </button>
        </div>
      }

      @if (phase() === 'complete') {
        <!-- ══ COMPLETE ══ -->
        <div class="text-center px-6 max-w-md animate-scale-in">
          <div class="text-7xl mb-4">🎯</div>
          <h1 class="text-3xl font-extrabold text-white mb-2" style="font-family: 'Syne', sans-serif;">
            Session Complete
          </h1>
          <p class="text-white/70 text-sm mb-2">{{ formatSessionTime() }} of focused financial clarity · session #{{ sessionCount() }}</p>
          <p class="text-white/80 text-sm mb-8 leading-relaxed">
            You've taken time to understand your finances. That awareness itself is a financial superpower.
          </p>

          <div class="p-4 rounded-2xl mb-6 text-left" style="background: rgba(255,255,255,0.1);">
            <div class="text-xs text-white/60 mb-2 uppercase tracking-widest font-bold">Your action reminder</div>
            <div class="text-sm font-semibold text-white">{{ oneActionTitle() }}</div>
          </div>

          <a routerLink="/dashboard"
            class="block w-full py-4 rounded-2xl text-center font-bold text-lg text-white no-underline transition-all duration-200 active:scale-95"
            style="background: rgba(255,255,255,0.15); border: 1.5px solid rgba(255,255,255,0.25);">
            Back to Dashboard
          </a>

          <a routerLink="/pulse"
            class="block mt-3 text-sm text-white/60 hover:text-white/80 no-underline transition-colors">
            View Financial Pulse →
          </a>
        </div>
      }

    </div>

    <style>
      @keyframes float {
        0%, 100% { transform: translateY(0px); }
        50% { transform: translateY(-20px); }
      }
    </style>
  `,
})
export class FocusComponent implements OnInit, OnDestroy {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly goalService = inject(GoalService);
  private readonly expenseService = inject(ExpenseService);
  private readonly userState = inject(UserStateService);

  readonly loading = signal(true);
  readonly sessions = signal<FocusSessionLog[]>([]);
  readonly sessionCount = computed(() => this.sessions().length);
  readonly phase = signal<SessionPhase>('intro');
  readonly currentSlide = signal(0);
  readonly timeRemaining = signal(SESSION_SECONDS);
  readonly SESSION_SECONDS = SESSION_SECONDS;
  readonly slides = SLIDES;

  private readonly _dashboard = signal<DashboardAnalytics | null>(null);
  private readonly _goals = signal<Goal[]>([]);
  private _timerInterval: ReturnType<typeof setInterval> | null = null;
  private _sessionStartedAt = 0;

  readonly dashboard = this._dashboard.asReadonly();

  currentSlideKey = computed((): SlideKey => SLIDES[this.currentSlide()].key);

  ambientBg = computed((): string => {
    const base = 'radial-gradient(ellipse at 20% 50%, rgba(139,92,246,0.15) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(255,92,92,0.1) 0%, transparent 60%)';
    const dark = 'linear-gradient(135deg, #0a0a0f 0%, #0d1117 100%)';
    return `${base}, ${dark}`;
  });

  netSaved = computed(() => {
    const d = this._dashboard();
    if (!d) return 0;
    return Math.max(0, d.monthlyIncome - d.monthlyExpenses);
  });

  topLeaks = computed(() => (this._dashboard()?.topCategories ?? []).slice(0, 3));

  activeGoals = computed(() => this._goals().filter(g => !g.isCompleted).slice(0, 3));

  goalPct(g: Goal): number {
    return g.targetAmount > 0 ? Math.min(100, Math.round(g.currentAmount / g.targetAmount * 100)) : 0;
  }

  balanceInsight = computed((): string => {
    const d = this._dashboard();
    if (!d) return '';
    const rate = d.savingsRate ?? 0;
    if (rate >= 30) return '🌟 Outstanding. You are saving a healthy portion of your income.';
    if (rate >= 20) return '✅ Good rhythm. You are saving above the recommended 20% threshold.';
    if (rate >= 10) return '⚠️ Room to grow. Try to push savings rate above 20%.';
    return '🔴 Critical. More is going out than coming in.';
  });

  leakInsight = computed((): string => {
    const cats = this.topLeaks();
    if (!cats.length) return 'No data yet.';
    const top = cats[0];
    return `Your biggest spend is ${top.categoryName ?? top.categoryId.replace('_', ' ')} at ${top.percentage?.toFixed(0) ?? '?'}% of monthly expenses.`;
  });

  goalInsight = computed((): string => {
    const goals = this.activeGoals();
    if (!goals.length) return 'Setting even one financial goal creates powerful focus.';
    const near = goals.find(g => this.goalPct(g) >= 70);
    if (near) return `You're ${this.goalPct(near)}% of the way to "${near.title}" — keep going!`;
    return `You have ${goals.length} active goal${goals.length > 1 ? 's' : ''}. Each contribution brings you closer.`;
  });

  oneActionIcon = computed((): string => {
    const d = this._dashboard();
    if (!d) return '⚡';
    if (d.savingsRate < 10) return '✂️';
    if ((d.topCategories ?? [])[0]?.categoryId === 'food_delivery') return '🍳';
    if (d.remainingBudget < 0) return '🛑';
    return '🎯';
  });

  oneActionTitle = computed((): string => {
    const d = this._dashboard();
    if (!d) return 'Review your top spending category';
    const savingsRate = d.savingsRate ?? 0;
    const top = (d.topCategories ?? [])[0];
    if (savingsRate < 10) return 'Cut your top 1 non-essential category by 20% this week';
    if (top?.categoryId === 'food_delivery') return 'Cook at home 3 times this week instead of ordering';
    if (d.remainingBudget < 0) return 'Pause all discretionary spending until month-end';
    return `Contribute ₹${Math.max(500, Math.round(this.netSaved() * 0.2))} to your top goal today`;
  });

  oneActionDescription = computed((): string => {
    const d = this._dashboard();
    if (!d) return 'Small, consistent changes compound into massive results.';
    const savingsRate = d.savingsRate ?? 0;
    if (savingsRate < 10) return 'Cutting even one category by 20% creates the momentum for real financial change.';
    return 'This single action is what separates financial progress from financial stagnation.';
  });

  catEmoji(catId: string): string {
    const map: Record<string, string> = {
      food_delivery: '🛵', groceries: '🛒', dining_out: '🍽️', coffee: '☕',
      transport: '🚗', cab: '🚕', shopping: '📦', entertainment: '🎬',
      streaming: '📺', utilities: '⚡', rent: '🏠', other: '💰',
    };
    return map[catId] ?? '💸';
  }

  startSession(): void {
    this._sessionStartedAt = Date.now();
    this.phase.set('session');
    this._timerInterval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - this._sessionStartedAt) / 1000);
      const remaining = Math.max(0, SESSION_SECONDS - elapsed);
      this.timeRemaining.set(remaining);
      if (remaining === 0) this.completeSession();
    }, 1000);
  }

  nextSlide(): void {
    if (this.currentSlide() < SLIDES.length - 1) {
      this.currentSlide.update(s => s + 1);
    }
  }

  prevSlide(): void {
    if (this.currentSlide() > 0) {
      this.currentSlide.update(s => s - 1);
    }
  }

  completeSession(): void {
    this.endSession();
    this.logSession();
    this.phase.set('complete');
  }

  /** Append the finished session to the persisted log (cross-device). */
  private logSession(): void {
    const durationSec = SESSION_SECONDS - this.timeRemaining();
    if (durationSec < 5) return;
    const entry: FocusSessionLog = { date: new Date().toISOString(), durationSec, action: this.oneActionTitle() };
    const next = [entry, ...this.sessions()].slice(0, 50);
    this.sessions.set(next);
    this.userState.save(SESSIONS_KEY, next).subscribe({ error: () => { /* best-effort */ } });
  }

  endSession(): void {
    if (this._timerInterval) {
      clearInterval(this._timerInterval);
      this._timerInterval = null;
    }
  }

  formatTime(): string {
    const m = Math.floor(this.timeRemaining() / 60);
    const s = this.timeRemaining() % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  formatSessionTime(): string {
    const elapsed = SESSION_SECONDS - this.timeRemaining();
    const m = Math.floor(elapsed / 60);
    const s = elapsed % 60;
    if (m === 0) return `${s}s`;
    return `${m}m ${s}s`;
  }

  ngOnInit(): void {
    forkJoin({
      dashboard: this.analyticsService.getDashboard(),
      goals: this.goalService.getGoals(),
    }).subscribe({
      next: ({ dashboard, goals }) => {
        this._dashboard.set(dashboard);
        this._goals.set(goals);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });

    this.userState.get<FocusSessionLog[]>(SESSIONS_KEY).subscribe({
      next: (s) => { if (s?.length) this.sessions.set(s); },
      error: () => { /* first run / offline */ },
    });
  }

  ngOnDestroy(): void { this.endSession(); }
}

import { Injectable, signal, computed, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map, tap, catchError } from 'rxjs/operators';
import { DashboardAnalytics } from '../../shared/types/index';
import { UserStateService } from './user-state.service';

const GAMIFICATION_KEY = 'gamification';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  category: 'savings' | 'budget' | 'streak' | 'milestone' | 'consistency';
  unlockedAt?: string;
  isUnlocked: boolean;
  progress: number; // 0-100
  target?: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  xp: number;
}

export interface Streak {
  type: 'savings' | 'no_overspend' | 'daily_track';
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string;
}

export interface GamificationState {
  level: number;
  xp: number;
  xpToNextLevel: number;
  title: string;
  achievements: Achievement[];
  streaks: Streak[];
  noSpendDays: number;
  weeklyBadge?: { label: string; icon: string; description: string };
}

const XP_LEVELS: { level: number; title: string; minXP: number }[] = [
  { level: 0, title: 'Beginner',       minXP: 0    },
  { level: 1, title: 'Tracker',        minXP: 100  },
  { level: 2, title: 'Planner',        minXP: 300  },
  { level: 3, title: 'Saver',          minXP: 600  },
  { level: 4, title: 'Investor',       minXP: 1000 },
  { level: 5, title: 'Wealth Builder', minXP: 1500 },
  { level: 6, title: 'Financial Guru', minXP: 2500 },
];

const DEFAULT_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_step',
    title: 'First Step',
    description: 'Added your first expense',
    icon: '👣',
    category: 'milestone',
    isUnlocked: false,
    progress: 0,
    rarity: 'common',
    xp: 50,
  },
  {
    id: 'budget_master',
    title: 'Budget Master',
    description: 'Stayed under budget for 7 days straight',
    icon: '🏆',
    category: 'budget',
    isUnlocked: false,
    progress: 0,
    target: '7 days',
    rarity: 'rare',
    xp: 150,
  },
  {
    id: 'savings_hero',
    title: 'Savings Hero',
    description: 'Saved 10% or more for 3 consecutive months',
    icon: '🦸',
    category: 'savings',
    isUnlocked: false,
    progress: 0,
    target: '3 months',
    rarity: 'epic',
    xp: 300,
  },
  {
    id: 'frugal_friday',
    title: 'Frugal Friday',
    description: 'No spending on a Friday',
    icon: '😌',
    category: 'milestone',
    isUnlocked: false,
    progress: 0,
    rarity: 'common',
    xp: 30,
  },
  {
    id: 'month_guardian',
    title: 'Month Guardian',
    description: "Didn't exceed any budget in a full month",
    icon: '🛡️',
    category: 'budget',
    isUnlocked: false,
    progress: 0,
    target: '1 month',
    rarity: 'rare',
    xp: 200,
  },
  {
    id: 'goal_getter',
    title: 'Goal Getter',
    description: 'Completed your first savings goal',
    icon: '🎯',
    category: 'milestone',
    isUnlocked: false,
    progress: 0,
    rarity: 'epic',
    xp: 250,
  },
  {
    id: 'subscription_slayer',
    title: 'Subscription Slayer',
    description: 'Cancelled an unused subscription',
    icon: '⚔️',
    category: 'milestone',
    isUnlocked: false,
    progress: 0,
    rarity: 'common',
    xp: 75,
  },
  {
    id: 'emergency_fund_builder',
    title: 'Emergency Fund Builder',
    description: 'Saved the equivalent of 1 month of expenses',
    icon: '🏦',
    category: 'savings',
    isUnlocked: false,
    progress: 0,
    rarity: 'legendary',
    xp: 500,
  },
  {
    id: 'consistent_tracker',
    title: 'Consistent Tracker',
    description: 'Tracked expenses for 30 days in a row',
    icon: '📒',
    category: 'consistency',
    isUnlocked: false,
    progress: 0,
    target: '30 days',
    rarity: 'rare',
    xp: 200,
  },
  {
    id: 'income_grower',
    title: 'Income Grower',
    description: 'Increased your income 2 months in a row',
    icon: '📈',
    category: 'milestone',
    isUnlocked: false,
    progress: 0,
    target: '2 months',
    rarity: 'epic',
    xp: 300,
  },
  {
    id: 'debt_destroyer',
    title: 'Debt Destroyer',
    description: 'Made an extra loan payment ahead of schedule',
    icon: '💪',
    category: 'milestone',
    isUnlocked: false,
    progress: 0,
    rarity: 'rare',
    xp: 150,
  },
  {
    id: 'smart_spender',
    title: 'Smart Spender',
    description: 'Maintained a savings rate above 20% for a month',
    icon: '🧠',
    category: 'savings',
    isUnlocked: false,
    progress: 0,
    target: '20% savings',
    rarity: 'epic',
    xp: 250,
  },
  {
    id: 'new_habit',
    title: 'New Habit',
    description: 'Tracked expenses for 7 days in a row',
    icon: '🌱',
    category: 'streak',
    isUnlocked: false,
    progress: 0,
    target: '7 days',
    rarity: 'common',
    xp: 100,
  },
  {
    id: 'financial_zen',
    title: 'Financial Zen',
    description: 'Achieved a financial health score above 80',
    icon: '🧘',
    category: 'milestone',
    isUnlocked: false,
    progress: 0,
    target: 'Score > 80',
    rarity: 'legendary',
    xp: 1000,
  },
  {
    id: 'weekend_warrior',
    title: 'Weekend Warrior',
    description: 'No overspending on weekends for an entire month',
    icon: '🏄',
    category: 'streak',
    isUnlocked: false,
    progress: 0,
    target: '1 month',
    rarity: 'rare',
    xp: 175,
  },
];

const DEFAULT_STREAKS: Streak[] = [
  { type: 'savings',       currentStreak: 0, longestStreak: 0, lastActiveDate: '' },
  { type: 'no_overspend',  currentStreak: 0, longestStreak: 0, lastActiveDate: '' },
  { type: 'daily_track',   currentStreak: 0, longestStreak: 0, lastActiveDate: '' },
];

function resolveLevel(xp: number): { level: number; title: string; xpToNextLevel: number } {
  let current = XP_LEVELS[0];
  for (let i = XP_LEVELS.length - 1; i >= 0; i--) {
    if (xp >= XP_LEVELS[i].minXP) {
      current = XP_LEVELS[i];
      break;
    }
  }
  const nextIdx = XP_LEVELS.findIndex(l => l.level === current.level) + 1;
  const xpToNext = nextIdx < XP_LEVELS.length ? XP_LEVELS[nextIdx].minXP - xp : 0;
  return { level: current.level, title: current.title, xpToNextLevel: xpToNext };
}

function toYYYYMMDD(date: Date): string {
  return date.toISOString().split('T')[0];
}

function daysBetween(a: string, b: string): number {
  if (!a || !b) return Infinity;
  const msPerDay = 86400000;
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / msPerDay);
}

@Injectable({ providedIn: 'root' })
export class GamificationService {
  private readonly userState = inject(UserStateService);

  readonly state = signal<GamificationState>(this.buildDefaultState());

  readonly totalXP = computed(() => this.state().xp);
  readonly unlockedAchievements = computed(() => this.state().achievements.filter(a => a.isUnlocked));
  readonly level = computed(() => this.state().level);

  // ─────────────────────────────────────────────
  //  Persistence helpers (backend-backed)
  // ─────────────────────────────────────────────

  /** Pull saved progress from the server, merging in any newly-added presets. */
  load$(): Observable<void> {
    return this.userState.get<GamificationState>(GAMIFICATION_KEY).pipe(
      tap(saved => { if (saved?.achievements) this.state.set(this.mergeDefaults(saved)); }),
      map(() => undefined),
      catchError(() => of(undefined)),   // fresh user / offline → keep defaults
    );
  }

  /** Merge any presets added since the user last saved into their stored state. */
  private mergeDefaults(saved: GamificationState): GamificationState {
    const existingIds = new Set(saved.achievements.map(a => a.id));
    const merged = [
      ...saved.achievements,
      ...DEFAULT_ACHIEVEMENTS.filter(a => !existingIds.has(a.id)),
    ];
    return {
      ...this.buildDefaultState(),
      ...saved,
      achievements: merged,
      streaks: saved.streaks?.length ? saved.streaks : DEFAULT_STREAKS.map(s => ({ ...s })),
    };
  }

  private persist(state: GamificationState): void {
    this.userState.save(GAMIFICATION_KEY, state).subscribe({ error: () => { /* best-effort */ } });
  }

  private buildDefaultState(): GamificationState {
    return {
      level: 0,
      xp: 0,
      xpToNextLevel: 100,
      title: 'Beginner',
      achievements: DEFAULT_ACHIEVEMENTS.map(a => ({ ...a })),
      streaks: DEFAULT_STREAKS.map(s => ({ ...s })),
      noSpendDays: 0,
    };
  }

  // ─────────────────────────────────────────────
  //  Main update method
  // ─────────────────────────────────────────────

  updateFromAnalytics(analytics: DashboardAnalytics): void {
    const prev = this.state();
    let earned = 0;
    const today = toYYYYMMDD(new Date());
    const todayDate = new Date();

    // Deep-clone achievements so we mutate safely
    const achievements: Achievement[] = prev.achievements.map(a => ({ ...a }));
    const streaks: Streak[] = prev.streaks.map(s => ({ ...s }));
    let noSpendDays = prev.noSpendDays;

    // ── 1. Milestone: First Step ──
    const firstStep = achievements.find(a => a.id === 'first_step');
    if (firstStep && !firstStep.isUnlocked && analytics.recentTransactions.length > 0) {
      firstStep.isUnlocked = true;
      firstStep.unlockedAt = today;
      firstStep.progress = 100;
      earned += firstStep.xp;
    }

    // ── 2. Savings-based achievements ──
    const savingsRate = analytics.savingsRate ?? 0;

    // Smart Spender: savings rate > 20%
    const smartSpender = achievements.find(a => a.id === 'smart_spender');
    if (smartSpender && !smartSpender.isUnlocked) {
      smartSpender.progress = Math.min(100, Math.round((savingsRate / 20) * 100));
      if (savingsRate >= 20) {
        smartSpender.isUnlocked = true;
        smartSpender.unlockedAt = today;
        smartSpender.progress = 100;
        earned += smartSpender.xp;
      }
    }

    // Savings Hero: savings rate >= 10%
    const savingsHero = achievements.find(a => a.id === 'savings_hero');
    if (savingsHero && !savingsHero.isUnlocked) {
      if (savingsRate >= 10) {
        savingsHero.progress = Math.min(savingsHero.progress + 34, 100); // ~1/3 per qualifying month
        if (savingsHero.progress >= 100) {
          savingsHero.isUnlocked = true;
          savingsHero.unlockedAt = today;
          earned += savingsHero.xp;
        }
      }
    }

    // Emergency Fund Builder: totalBalance >= monthlyExpenses
    const efBuilder = achievements.find(a => a.id === 'emergency_fund_builder');
    if (efBuilder && !efBuilder.isUnlocked && analytics.monthlyExpenses > 0) {
      const ratio = Math.min(1, analytics.totalBalance / analytics.monthlyExpenses);
      efBuilder.progress = Math.round(ratio * 100);
      if (ratio >= 1) {
        efBuilder.isUnlocked = true;
        efBuilder.unlockedAt = today;
        earned += efBuilder.xp;
      }
    }

    // ── 3. Budget-based achievements ──
    const allUnderBudget = analytics.budgetUtilization.length > 0
      && analytics.budgetUtilization.every(b => !b.isOverBudget);

    // Month Guardian
    const monthGuardian = achievements.find(a => a.id === 'month_guardian');
    if (monthGuardian && !monthGuardian.isUnlocked && allUnderBudget && analytics.budgetUtilization.length >= 1) {
      monthGuardian.progress = Math.min(100, monthGuardian.progress + 100);
      if (monthGuardian.progress >= 100) {
        monthGuardian.isUnlocked = true;
        monthGuardian.unlockedAt = today;
        earned += monthGuardian.xp;
      }
    }

    // ── 4. Financial Zen: score > 80 ──
    const financialZen = achievements.find(a => a.id === 'financial_zen');
    if (financialZen && !financialZen.isUnlocked) {
      financialZen.progress = Math.min(100, Math.round((analytics.financialScore / 80) * 100));
      if (analytics.financialScore > 80) {
        financialZen.isUnlocked = true;
        financialZen.unlockedAt = today;
        financialZen.progress = 100;
        earned += financialZen.xp;
      }
    }

    // ── 5. Frugal Friday ──
    const frugalFriday = achievements.find(a => a.id === 'frugal_friday');
    if (frugalFriday && !frugalFriday.isUnlocked) {
      const isFriday = todayDate.getDay() === 5;
      const hasTodayTransaction = analytics.recentTransactions.some(t => {
        const d = t.transactionDate.split('T')[0];
        return d === today;
      });
      if (isFriday && !hasTodayTransaction) {
        frugalFriday.isUnlocked = true;
        frugalFriday.unlockedAt = today;
        frugalFriday.progress = 100;
        earned += frugalFriday.xp;
      } else if (isFriday) {
        frugalFriday.progress = 50;
      }
    }

    // ── 6. Streak updates ──
    const savingsStreak = streaks.find(s => s.type === 'savings')!;
    const noOverspendStreak = streaks.find(s => s.type === 'no_overspend')!;
    const dailyTrackStreak = streaks.find(s => s.type === 'daily_track')!;

    // Daily track streak — update if we have a transaction today
    const hasTransactionToday = analytics.recentTransactions.some(t =>
      t.transactionDate.split('T')[0] === today
    );
    if (hasTransactionToday) {
      const gap = dailyTrackStreak.lastActiveDate ? daysBetween(dailyTrackStreak.lastActiveDate, today) : 1;
      if (gap === 1) {
        dailyTrackStreak.currentStreak += 1;
      } else if (gap === 0) {
        // same day — no change
      } else {
        dailyTrackStreak.currentStreak = 1;
      }
      dailyTrackStreak.lastActiveDate = today;
      dailyTrackStreak.longestStreak = Math.max(dailyTrackStreak.longestStreak, dailyTrackStreak.currentStreak);
    } else if (dailyTrackStreak.lastActiveDate) {
      const gap = daysBetween(dailyTrackStreak.lastActiveDate, today);
      if (gap > 1) {
        dailyTrackStreak.currentStreak = 0;
      }
    }

    // No-overspend streak — update based on budgets
    if (allUnderBudget) {
      const gap = noOverspendStreak.lastActiveDate ? daysBetween(noOverspendStreak.lastActiveDate, today) : 1;
      if (gap <= 1) {
        if (gap === 1) noOverspendStreak.currentStreak += 1;
      } else {
        noOverspendStreak.currentStreak = 1;
      }
      noOverspendStreak.lastActiveDate = today;
      noOverspendStreak.longestStreak = Math.max(noOverspendStreak.longestStreak, noOverspendStreak.currentStreak);
    } else {
      noOverspendStreak.currentStreak = 0;
    }

    // Savings streak — update if savings rate positive
    if (savingsRate > 0) {
      const gap = savingsStreak.lastActiveDate ? daysBetween(savingsStreak.lastActiveDate, today) : 1;
      if (gap <= 1) {
        if (gap === 1) savingsStreak.currentStreak += 1;
      } else {
        savingsStreak.currentStreak = 1;
      }
      savingsStreak.lastActiveDate = today;
      savingsStreak.longestStreak = Math.max(savingsStreak.longestStreak, savingsStreak.currentStreak);
    } else {
      savingsStreak.currentStreak = 0;
    }

    // ── 7. Streak-based achievements ──
    // New Habit: 7 day daily track streak
    const newHabit = achievements.find(a => a.id === 'new_habit');
    if (newHabit && !newHabit.isUnlocked) {
      newHabit.progress = Math.min(100, Math.round((dailyTrackStreak.currentStreak / 7) * 100));
      if (dailyTrackStreak.currentStreak >= 7) {
        newHabit.isUnlocked = true;
        newHabit.unlockedAt = today;
        newHabit.progress = 100;
        earned += newHabit.xp;
      }
    }

    // Consistent Tracker: 30 day daily track streak
    const consistentTracker = achievements.find(a => a.id === 'consistent_tracker');
    if (consistentTracker && !consistentTracker.isUnlocked) {
      consistentTracker.progress = Math.min(100, Math.round((dailyTrackStreak.currentStreak / 30) * 100));
      if (dailyTrackStreak.currentStreak >= 30) {
        consistentTracker.isUnlocked = true;
        consistentTracker.unlockedAt = today;
        consistentTracker.progress = 100;
        earned += consistentTracker.xp;
      }
    }

    // Budget Master: 7 day no-overspend streak
    const budgetMaster = achievements.find(a => a.id === 'budget_master');
    if (budgetMaster && !budgetMaster.isUnlocked) {
      budgetMaster.progress = Math.min(100, Math.round((noOverspendStreak.currentStreak / 7) * 100));
      if (noOverspendStreak.currentStreak >= 7) {
        budgetMaster.isUnlocked = true;
        budgetMaster.unlockedAt = today;
        budgetMaster.progress = 100;
        earned += budgetMaster.xp;
      }
    }

    // Weekend Warrior
    const weekendWarrior = achievements.find(a => a.id === 'weekend_warrior');
    if (weekendWarrior && !weekendWarrior.isUnlocked) {
      const isWeekend = todayDate.getDay() === 0 || todayDate.getDay() === 6;
      if (isWeekend && allUnderBudget) {
        weekendWarrior.progress = Math.min(100, weekendWarrior.progress + 12); // ~8 weekend days = ~100%
        if (weekendWarrior.progress >= 100) {
          weekendWarrior.isUnlocked = true;
          weekendWarrior.unlockedAt = today;
          earned += weekendWarrior.xp;
        }
      }
    }

    // ── 8. No-spend days counter ──
    if (!hasTransactionToday) {
      const lastDate = prev.streaks.find(s => s.type === 'daily_track')?.lastActiveDate ?? '';
      if (lastDate !== today) {
        noSpendDays += 1;
      }
    }

    // ── 9. Calculate total XP and level ──
    const newTotalXP = prev.xp + earned;
    const { level: newLevel, title: newTitle, xpToNextLevel } = resolveLevel(newTotalXP);

    // ── 10. Weekly badge logic ──
    let weeklyBadge: GamificationState['weeklyBadge'] = prev.weeklyBadge;
    const dayOfWeek = todayDate.getDay();
    if (dayOfWeek === 0) { // Sunday — compute weekly
      if (allUnderBudget && analytics.budgetUtilization.length > 0) {
        weeklyBadge = { label: 'Budget Champion', icon: '🏆', description: 'All budgets in the green this week!' };
      } else if (savingsRate >= 15) {
        weeklyBadge = { label: 'Super Saver', icon: '💰', description: 'Outstanding savings rate this week!' };
      } else if (dailyTrackStreak.currentStreak >= 7) {
        weeklyBadge = { label: 'Tracking Pro', icon: '📒', description: 'Tracked expenses every day this week!' };
      } else {
        weeklyBadge = undefined;
      }
    }

    const newState: GamificationState = {
      level: newLevel,
      xp: newTotalXP,
      xpToNextLevel,
      title: newTitle,
      achievements,
      streaks,
      noSpendDays,
      weeklyBadge,
    };

    this.state.set(newState);
    this.persist(newState);
  }

  resetState(): void {
    const fresh = this.buildDefaultState();
    this.state.set(fresh);
    this.persist(fresh);
  }
}

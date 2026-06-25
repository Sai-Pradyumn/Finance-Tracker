import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe, TitleCasePipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { GamificationService, Achievement, Streak } from '../../core/services/gamification.service';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

type FilterTab = 'all' | 'unlocked' | 'common' | 'rare' | 'epic' | 'legendary';

@Component({
  selector: 'app-gamification',
  standalone: true,
  imports: [DecimalPipe, TitleCasePipe, SkeletonComponent, CurrencyFormatPipe, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Progress</span>
          <h1 class="ft-page-title">Achievements</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Your financial journey milestones</p>
        </div>
      </div>

      <!-- ── Hero Level Card ── -->
      @if (isLoading()) {
        <app-skeleton variant="card" />
      } @else {
        <div class="relative rounded-2xl overflow-hidden" style="background: linear-gradient(135deg, #FF5C5C, #8b5cf6); padding: 2rem 2rem 1.75rem;">

          <!-- Decorative circles -->
          <div class="absolute pointer-events-none" style="top: -60px; right: -60px; width: 300px; height: 300px; border: 2px solid rgba(255,255,255,0.12); border-radius: 9999px;"></div>
          <div class="absolute pointer-events-none" style="top: 20px; right: 80px; width: 150px; height: 150px; border: 2px solid rgba(255,255,255,0.08); border-radius: 9999px;"></div>
          <div class="absolute pointer-events-none" style="bottom: -80px; left: -80px; width: 320px; height: 320px; border: 2px solid rgba(255,255,255,0.07); border-radius: 9999px;"></div>
          <div class="absolute pointer-events-none" style="bottom: 20px; left: 60px; width: 100px; height: 100px; border: 1.5px solid rgba(255,255,255,0.1); border-radius: 9999px;"></div>
          <div class="absolute inset-0 pointer-events-none" style="background-image: radial-gradient(circle, rgba(255,255,255,0.07) 1px, transparent 1px); background-size: 28px 28px;"></div>

          <div class="relative z-10 flex flex-col sm:flex-row sm:items-center gap-6">

            <!-- Level number + title -->
            <div class="flex items-center gap-5 flex-shrink-0">
              <div class="relative flex-shrink-0">
                <div class="w-24 h-24 rounded-2xl flex flex-col items-center justify-center"
                  style="background: rgba(255,255,255,0.18); backdrop-filter: blur(12px); border: 2px solid rgba(255,255,255,0.3);">
                  <span style="font-family: 'JetBrains Mono', monospace; font-size: 2.5rem; font-weight: 800; color: #fff; line-height: 1; letter-spacing: -0.04em;">
                    {{ state().level }}
                  </span>
                  <span style="font-size: 0.625rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: rgba(255,255,255,0.8); margin-top: 2px;">
                    LEVEL
                  </span>
                </div>
                <!-- Glow pulse ring -->
                <div class="absolute inset-0 rounded-2xl animate-pulse" style="border: 2px solid rgba(255,255,255,0.25);"></div>
              </div>

              <div>
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: rgba(255,255,255,0.7); margin-bottom: 0.25rem;">
                  Current Title
                </p>
                <h2 style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.75rem; color: #fff; letter-spacing: -0.02em; line-height: 1.1;">
                  {{ state().title }}
                </h2>
                <p style="font-size: 0.8125rem; color: rgba(255,255,255,0.75); margin-top: 0.25rem;">
                  {{ unlockedCount() }} of {{ totalAchievements() }} achievements
                </p>
              </div>
            </div>

            <!-- XP Progress -->
            <div class="flex-1 min-w-0">
              <div class="flex justify-between items-baseline mb-2">
                <span style="font-size: 0.75rem; font-weight: 600; color: rgba(255,255,255,0.8);">Experience Points</span>
                <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.8125rem; font-weight: 700; color: #fff;">
                  {{ state().xp | number }} / {{ state().xp + state().xpToNextLevel | number }} XP
                </span>
              </div>
              <!-- XP bar track -->
              <div class="rounded-full overflow-hidden" style="height: 10px; background: rgba(255,255,255,0.2);">
                <div
                  class="h-full rounded-full transition-all duration-700"
                  [style.width]="xpPercent() + '%'"
                  style="background: linear-gradient(90deg, rgba(255,255,255,0.9), rgba(255,255,255,0.6)); box-shadow: 0 0 10px rgba(255,255,255,0.4);"
                ></div>
              </div>
              <div class="flex justify-between mt-2">
                <span style="font-size: 0.6875rem; color: rgba(255,255,255,0.6);">{{ state().xp | number }} XP earned</span>
                @if (state().xpToNextLevel > 0) {
                  <span style="font-size: 0.6875rem; color: rgba(255,255,255,0.6);">{{ state().xpToNextLevel | number }} XP to next level</span>
                } @else {
                  <span style="font-size: 0.6875rem; color: rgba(255,255,255,0.8); font-weight: 600;">Max Level!</span>
                }
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ── Stats Row ── -->
      @if (isLoading()) {
        <div class="grid grid-cols-3 gap-4">
          @for (i of [1,2,3]; track i) { <app-skeleton variant="card" /> }
        </div>
      } @else {
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">

          <!-- Achievements Unlocked -->
          <div class="ft-card text-center">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl mx-auto mb-3"
              style="background: rgba(255,92,92,0.12);">🏅</div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 2rem; font-weight: 800; color: var(--color-text-primary); letter-spacing: -0.04em; line-height: 1;">
              {{ unlockedCount() }}
            </div>
            <div style="font-size: 0.75rem; font-weight: 600; color: var(--color-text-muted); margin-top: 0.375rem; text-transform: uppercase; letter-spacing: 0.05em;">
              Unlocked
            </div>
            <div style="font-size: 0.6875rem; color: var(--color-text-muted); margin-top: 0.25rem;">
              of {{ totalAchievements() }} total
            </div>
          </div>

          <!-- Best Streak -->
          <div class="ft-card text-center">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl mx-auto mb-3"
              style="background: rgba(245,158,11,0.12);">🔥</div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 2rem; font-weight: 800; color: var(--color-text-primary); letter-spacing: -0.04em; line-height: 1;">
              {{ bestStreak() }}
            </div>
            <div style="font-size: 0.75rem; font-weight: 600; color: var(--color-text-muted); margin-top: 0.375rem; text-transform: uppercase; letter-spacing: 0.05em;">
              Best Streak
            </div>
            <div style="font-size: 0.6875rem; color: var(--color-text-muted); margin-top: 0.25rem;">
              days in a row
            </div>
          </div>

          <!-- No Spend Days -->
          <div class="ft-card text-center">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl mx-auto mb-3"
              style="background: rgba(16,185,129,0.12);">🌿</div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 2rem; font-weight: 800; color: var(--color-text-primary); letter-spacing: -0.04em; line-height: 1;">
              {{ state().noSpendDays }}
            </div>
            <div style="font-size: 0.75rem; font-weight: 600; color: var(--color-text-muted); margin-top: 0.375rem; text-transform: uppercase; letter-spacing: 0.05em;">
              No-Spend Days
            </div>
            <div style="font-size: 0.6875rem; color: var(--color-text-muted); margin-top: 0.25rem;">
              zero expense days
            </div>
          </div>
        </div>
      }

      <!-- ── Weekly Badge ── -->
      @if (!isLoading() && state().weeklyBadge) {
        <div class="ft-card animate-scale-in" style="border: 2px solid rgba(234,179,8,0.5); background: linear-gradient(135deg, rgba(234,179,8,0.05), rgba(245,158,11,0.08));">
          <div class="flex items-center gap-4">
            <div class="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0"
              style="background: rgba(234,179,8,0.15); border: 1.5px solid rgba(234,179,8,0.3);">
              {{ state().weeklyBadge!.icon }}
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 mb-0.5">
                <span style="font-size: 0.625rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #ca8a04;">Weekly Badge</span>
                <span class="badge" style="background: rgba(234,179,8,0.15); color: #ca8a04; border-color: rgba(234,179,8,0.3); font-size: 0.625rem;">New!</span>
              </div>
              <h4 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); letter-spacing: -0.01em;">
                {{ state().weeklyBadge!.label }}
              </h4>
              <p style="font-size: 0.75rem; color: var(--color-text-secondary); margin-top: 0.125rem;">
                {{ state().weeklyBadge!.description }}
              </p>
            </div>
            <div style="font-size: 1.5rem;">✨</div>
          </div>
        </div>
      }

      <!-- ── Streaks Section ── -->
      @if (!isLoading()) {
        <div>
          <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); letter-spacing: -0.01em; margin-bottom: 1rem;">
            Active Streaks
          </h3>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            @for (streak of state().streaks; track streak.type) {
              <div class="ft-card"
                [style.border]="streak.currentStreak > 0 ? '1px solid rgba(245,158,11,0.3)' : '1px solid var(--color-border)'"
                [style.background]="streak.currentStreak > 0 ? 'linear-gradient(135deg, rgba(245,158,11,0.05), rgba(234,179,8,0.03))' : 'var(--color-surface)'">
                <div class="flex items-start justify-between mb-3">
                  <div>
                    <p style="font-size: 0.6875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-text-muted);">
                      {{ streakLabel(streak.type) }}
                    </p>
                  </div>
                  @if (streak.currentStreak > 0) {
                    <span style="font-size: 1.25rem; animation: none;">🔥</span>
                  } @else {
                    <span style="font-size: 1.25rem; opacity: 0.4;">💤</span>
                  }
                </div>

                <div style="font-family: 'JetBrains Mono', monospace; font-size: 2.5rem; font-weight: 800; letter-spacing: -0.05em; line-height: 1;"
                  [style.color]="streak.currentStreak > 0 ? '#f59e0b' : 'var(--color-text-primary)'">
                  {{ streak.currentStreak }}
                </div>
                <div style="font-size: 0.75rem; font-weight: 600; color: var(--color-text-muted); margin-top: 0.25rem;">
                  {{ streak.currentStreak === 1 ? 'day' : 'days' }} in a row
                </div>

                <div class="mt-3 pt-3" style="border-top: 1px solid var(--color-border);">
                  @if (streak.currentStreak > 0) {
                    <span style="font-size: 0.6875rem; font-weight: 600; color: #f59e0b;">Keep it up! 🌟</span>
                  } @else {
                    <span style="font-size: 0.6875rem; color: var(--color-text-muted);">Streak broken</span>
                  }
                  <div class="flex justify-between mt-1">
                    <span style="font-size: 0.625rem; color: var(--color-text-muted);">Best: {{ streak.longestStreak }} days</span>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- ── Achievements Grid ── -->
      @if (!isLoading()) {
        <div>
          <!-- Section header -->
          <div class="flex items-center justify-between mb-4">
            <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); letter-spacing: -0.01em;">
              All Achievements
            </h3>
            <span style="font-size: 0.75rem; color: var(--color-text-muted);">
              {{ unlockedCount() }}/{{ totalAchievements() }} unlocked
            </span>
          </div>

          <!-- Filter tabs -->
          <div class="flex items-center gap-1.5 p-1 rounded-xl mb-5 flex-wrap" style="background: var(--color-bg-secondary);">
            @for (tab of filterTabs; track tab.value) {
              <button
                class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 flex-shrink-0"
                [style.background]="activeFilter() === tab.value ? '#FF5C5C' : 'transparent'"
                [style.color]="activeFilter() === tab.value ? '#fff' : 'var(--color-text-muted)'"
                [style.boxShadow]="activeFilter() === tab.value ? '0 2px 8px rgba(255,92,92,0.3)' : 'none'"
                (click)="setFilter(tab.value)"
              >
                {{ tab.label }}
                @if (tab.value !== 'all' && tab.value !== 'unlocked') {
                  <span class="ml-1 opacity-60">({{ countByRarity(tab.value) }})</span>
                }
              </button>
            }
          </div>

          <!-- Achievement cards grid -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            @for (achievement of filteredAchievements(); track achievement.id) {
              <div
                class="relative rounded-2xl p-5 transition-all duration-200"
                [style.opacity]="achievement.isUnlocked ? '1' : '0.55'"
                [style.filter]="achievement.isUnlocked ? 'none' : 'grayscale(0.6)'"
                [style.background]="achievement.isUnlocked ? rarityBg(achievement.rarity) : 'var(--color-surface)'"
                [style.border]="achievement.isUnlocked ? '1.5px solid ' + rarityBorderColor(achievement.rarity) : '1px solid var(--color-border)'"
                [style.boxShadow]="achievement.isUnlocked ? '0 4px 20px ' + rarityGlow(achievement.rarity) : 'none'"
              >
                <!-- Lock overlay for locked achievements -->
                @if (!achievement.isUnlocked) {
                  <div class="absolute top-3 right-3 w-6 h-6 rounded-full flex items-center justify-center"
                    style="background: var(--color-bg-secondary);">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                      <path d="M7 11V7a5 5 0 0110 0v4"/>
                    </svg>
                  </div>
                }

                <!-- Unlocked check mark -->
                @if (achievement.isUnlocked) {
                  <div class="absolute top-3 right-3 w-6 h-6 rounded-full flex items-center justify-center"
                    [style.background]="rarityBorderColor(achievement.rarity)">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                }

                <!-- Icon -->
                <div class="text-3xl mb-3" style="line-height: 1;">{{ achievement.icon }}</div>

                <!-- Title & description -->
                <h4 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); letter-spacing: -0.01em; margin-bottom: 0.25rem;">
                  {{ achievement.title }}
                </h4>
                <p style="font-size: 0.75rem; color: var(--color-text-secondary); line-height: 1.5; margin-bottom: 0.875rem;">
                  {{ achievement.description }}
                </p>

                <!-- Badges row -->
                <div class="flex items-center gap-2 mb-3">
                  <span
                    class="badge text-xs"
                    [style.background]="rarityBg(achievement.rarity)"
                    [style.color]="rarityBorderColor(achievement.rarity)"
                    [style.border]="'1px solid ' + rarityBorderColor(achievement.rarity) + '50'"
                  >
                    {{ achievement.rarity | titlecase }}
                  </span>
                  <span class="badge" style="background: rgba(255,92,92,0.1); color: #FF5C5C; border-color: rgba(255,92,92,0.2);">
                    +{{ achievement.xp }} XP
                  </span>
                </div>

                <!-- Progress bar (only for incomplete) -->
                @if (!achievement.isUnlocked && achievement.progress > 0) {
                  <div>
                    <div class="flex justify-between mb-1">
                      <span style="font-size: 0.625rem; color: var(--color-text-muted); font-weight: 600;">Progress</span>
                      <span style="font-size: 0.625rem; font-family: 'JetBrains Mono', monospace; color: var(--color-text-secondary);">{{ achievement.progress }}%</span>
                    </div>
                    <app-progress-bar [percentage]="achievement.progress" [color]="rarityBorderColor(achievement.rarity)" [showLabel]="false"></app-progress-bar>
                  </div>
                }

                <!-- Unlocked date -->
                @if (achievement.isUnlocked && achievement.unlockedAt) {
                  <div style="font-size: 0.625rem; color: var(--color-text-muted); margin-top: 0.5rem;">
                    Unlocked {{ achievement.unlockedAt }}
                  </div>
                }
              </div>
            }
          </div>

          <!-- Empty state for filter -->
          @if (filteredAchievements().length === 0) {
            <div class="text-center py-12">
              <div class="text-4xl mb-3">🔍</div>
              <p style="font-weight: 600; color: var(--color-text-primary);">No achievements found</p>
              <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Try a different filter</p>
            </div>
          }
        </div>
      }

    </div>
  `,
})
export class GamificationComponent implements OnInit {
  private readonly gamificationService = inject(GamificationService);
  private readonly analyticsService = inject(AnalyticsService);

  readonly isLoading = signal(true);
  readonly activeFilter = signal<FilterTab>('all');

  readonly state = computed(() => this.gamificationService.state());

  readonly unlockedCount = computed(() => this.state().achievements.filter(a => a.isUnlocked).length);
  readonly totalAchievements = computed(() => this.state().achievements.length);

  readonly bestStreak = computed(() => {
    const allStreaks = this.state().streaks;
    return Math.max(...allStreaks.map(s => s.currentStreak), 0);
  });

  readonly xpPercent = computed(() => {
    const s = this.state();
    const currentLevelXP = s.xp;
    const nextLevelXP = s.xp + s.xpToNextLevel;
    if (s.xpToNextLevel === 0) return 100;
    // Find current level min XP
    const levels = [0, 100, 300, 600, 1000, 1500, 2500];
    let currentMin = 0;
    for (let i = levels.length - 1; i >= 0; i--) {
      if (currentLevelXP >= levels[i]) { currentMin = levels[i]; break; }
    }
    const span = nextLevelXP - currentMin;
    const progress = currentLevelXP - currentMin;
    return span > 0 ? Math.min(100, Math.round((progress / span) * 100)) : 0;
  });

  readonly filteredAchievements = computed(() => {
    const filter = this.activeFilter();
    const achievements = this.state().achievements;
    if (filter === 'all') return achievements;
    if (filter === 'unlocked') return achievements.filter(a => a.isUnlocked);
    return achievements.filter(a => a.rarity === filter);
  });

  readonly filterTabs: { value: FilterTab; label: string }[] = [
    { value: 'all',       label: 'All'       },
    { value: 'unlocked',  label: 'Unlocked'  },
    { value: 'common',    label: 'Common'    },
    { value: 'rare',      label: 'Rare'      },
    { value: 'epic',      label: 'Epic'      },
    { value: 'legendary', label: 'Legendary' },
  ];

  ngOnInit(): void {
    // Load saved progress first, then fold today's analytics onto it — so a
    // parallel analytics update can't clobber the server state with defaults.
    forkJoin({
      _state: this.gamificationService.load$(),
      dashboard: this.analyticsService.getDashboard(),
    }).subscribe({
      next: ({ dashboard }) => {
        this.gamificationService.updateFromAnalytics(dashboard);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  setFilter(filter: FilterTab): void {
    this.activeFilter.set(filter);
  }

  countByRarity(rarity: string): number {
    return this.state().achievements.filter(a => a.rarity === rarity).length;
  }

  streakLabel(type: Streak['type']): string {
    switch (type) {
      case 'savings':      return 'Savings Streak';
      case 'no_overspend': return 'Under Budget';
      case 'daily_track':  return 'Daily Tracking';
    }
  }

  rarityBorderColor(rarity: Achievement['rarity']): string {
    switch (rarity) {
      case 'common':    return '#9ca3af';
      case 'rare':      return '#3b82f6';
      case 'epic':      return '#8b5cf6';
      case 'legendary': return '#eab308';
    }
  }

  rarityBg(rarity: Achievement['rarity']): string {
    switch (rarity) {
      case 'common':    return 'rgba(156,163,175,0.08)';
      case 'rare':      return 'rgba(59,130,246,0.08)';
      case 'epic':      return 'rgba(139,92,246,0.08)';
      case 'legendary': return 'rgba(234,179,8,0.08)';
    }
  }

  rarityGlow(rarity: Achievement['rarity']): string {
    switch (rarity) {
      case 'common':    return 'rgba(156,163,175,0.15)';
      case 'rare':      return 'rgba(59,130,246,0.18)';
      case 'epic':      return 'rgba(139,92,246,0.2)';
      case 'legendary': return 'rgba(234,179,8,0.22)';
    }
  }
}

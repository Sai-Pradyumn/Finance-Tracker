import {
  Component, OnInit, signal, computed, inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { UserStateService } from '../../core/services/user-state.service';

interface ChallengesState {
  challenges: ActiveChallenge[];
  totalXp: number;
}

interface Challenge {
  id: string;
  title: string;
  description: string;
  icon: string;
  durationDays: number;
  targetType: 'avoid_category' | 'daily_save' | 'no_impulse' | 'reduce_total' | 'custom';
  targetValue?: number;
  targetCategory?: string;
  color: string;
  difficulty: 'easy' | 'medium' | 'hard';
  xpReward: number;
}

interface ActiveChallenge extends Challenge {
  startDate: string;
  completedDays: string[];
  status: 'active' | 'completed' | 'failed';
}

interface ChallengeStreak {
  challengeId: string;
  count: number;
  lastChecked: string;
}

const CHALLENGE_LIBRARY: Challenge[] = [
  {
    id: 'no_food_delivery_7',
    title: 'No Food Delivery',
    description: 'Cook at home or eat out instead of ordering delivery for 7 days.',
    icon: '🏠',
    durationDays: 7,
    targetType: 'avoid_category',
    targetCategory: 'food_delivery',
    color: '#FF5C5C',
    difficulty: 'medium',
    xpReward: 150,
  },
  {
    id: 'save_500_daily_14',
    title: '₹500 Saver',
    description: 'Spend ₹500 less than usual each day for 14 days.',
    icon: '🐷',
    durationDays: 14,
    targetType: 'daily_save',
    targetValue: 500,
    color: '#10b981',
    difficulty: 'medium',
    xpReward: 300,
  },
  {
    id: 'no_impulse_10',
    title: 'No Impulse Buys',
    description: 'Avoid unplanned purchases above ₹500 for 10 days.',
    icon: '🧘',
    durationDays: 10,
    targetType: 'no_impulse',
    targetValue: 500,
    color: '#8b5cf6',
    difficulty: 'hard',
    xpReward: 250,
  },
  {
    id: 'coffee_free_5',
    title: 'Coffee Detox',
    description: 'Skip paid coffee/chai for 5 days straight.',
    icon: '🍵',
    durationDays: 5,
    targetType: 'avoid_category',
    targetCategory: 'coffee',
    color: '#f59e0b',
    difficulty: 'easy',
    xpReward: 75,
  },
  {
    id: 'no_shopping_7',
    title: 'Shopping Freeze',
    description: 'Zero online shopping for 7 days. Essentials only.',
    icon: '🛑',
    durationDays: 7,
    targetType: 'avoid_category',
    targetCategory: 'shopping',
    color: '#ec4899',
    difficulty: 'medium',
    xpReward: 150,
  },
  {
    id: 'walk_taxi_5',
    title: 'Ditch the Cab',
    description: 'No Uber/Ola/Rapido for 5 days. Walk, cycle, or take metro.',
    icon: '🚶',
    durationDays: 5,
    targetType: 'avoid_category',
    targetCategory: 'cab',
    color: '#0ea5e9',
    difficulty: 'easy',
    xpReward: 100,
  },
  {
    id: 'spend_under_1000_7',
    title: 'Budget Week',
    description: 'Keep total daily spending under ₹1,000 for 7 days.',
    icon: '📊',
    durationDays: 7,
    targetType: 'reduce_total',
    targetValue: 1000,
    color: '#06b6d4',
    difficulty: 'hard',
    xpReward: 200,
  },
  {
    id: 'no_streaming_3',
    title: 'Screen Break',
    description: 'No new streaming subscriptions or add-ons for 3 days.',
    icon: '📴',
    durationDays: 3,
    targetType: 'avoid_category',
    targetCategory: 'streaming',
    color: '#6366f1',
    difficulty: 'easy',
    xpReward: 50,
  },
];

const CHALLENGES_KEY = 'challenges';

@Component({
  selector: 'app-challenges',
  standalone: true,
  imports: [CommonModule, FormsModule, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Habits &amp; Goals</span>
          <h1 class="ft-page-title">Financial Challenges</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Short-term goals that build lasting habits</p>
        </div>
        <div class="flex items-center gap-2 px-3 py-2 rounded-xl"
          style="background: linear-gradient(135deg, rgba(255,92,92,0.12), rgba(255,92,92,0.06)); border: 1px solid rgba(255,92,92,0.2);">
          <span class="text-lg">🔥</span>
          <div>
            <div class="text-xs" style="color: var(--color-text-muted);">Total XP</div>
            <div class="text-sm font-bold" style="font-family: 'JetBrains Mono', monospace; color: #FF5C5C;">{{ totalXp() }}</div>
          </div>
        </div>
      </div>

      <!-- ── Active Challenges ── -->
      @if (activeChallenges().length > 0) {
        <div>
          <h2 class="text-xs font-bold uppercase tracking-widest mb-3" style="color: var(--color-text-muted);">Active Challenges</h2>
          <div class="space-y-3 stagger">
            @for (c of activeChallenges(); track c.id) {
              <div class="ft-card animate-scale-in">
                <div class="flex items-start gap-3">
                  <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                    [style.background]="c.color + '18'">{{ c.icon }}</div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ c.title }}</span>
                      <span class="badge text-[10px]" [style.background]="c.color + '22'" [style.color]="c.color">
                        {{ difficultyLabel(c.difficulty) }}
                      </span>
                    </div>
                    <p class="text-xs mt-0.5" style="color: var(--color-text-muted);">{{ c.description }}</p>

                    <!-- Progress -->
                    <div class="mt-2">
                      <div class="flex items-center justify-between mb-1">
                        <span class="text-xs" style="color: var(--color-text-muted);">
                          Day {{ daysPassed(c) }} of {{ c.durationDays }}
                        </span>
                        <span class="text-xs font-semibold" [style.color]="c.color">
                          {{ progressPct(c) }}%
                        </span>
                      </div>
                      <app-progress-bar [percentage]="progressPct(c)" [color]="c.color" [showLabel]="false"></app-progress-bar>
                    </div>

                    <!-- Day circles -->
                    <div class="flex flex-wrap gap-1 mt-2">
                      @for (day of dayCircles(c); track day.index) {
                        <div class="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold transition-all"
                          [style.background]="day.state === 'done' ? c.color : day.state === 'today' ? c.color + '33' : 'var(--color-bg)'"
                          [style.color]="day.state === 'done' ? 'white' : day.state === 'today' ? c.color : 'var(--color-text-muted)'"
                          [style.border]="day.state === 'today' ? '2px solid ' + c.color : '1px solid var(--color-border)'">
                          {{ day.state === 'done' ? '✓' : day.index + 1 }}
                        </div>
                      }
                    </div>
                  </div>
                </div>

                <!-- Actions -->
                <div class="flex items-center gap-2 mt-3 pt-3" style="border-top: 1px solid var(--color-border);">
                  <button
                    (click)="checkInToday(c.id)"
                    [disabled]="alreadyCheckedIn(c)"
                    class="flex-1 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-40"
                    [style.background]="alreadyCheckedIn(c) ? 'var(--color-bg)' : c.color"
                    [style.color]="alreadyCheckedIn(c) ? 'var(--color-text-muted)' : 'white'">
                    {{ alreadyCheckedIn(c) ? '✓ Checked in' : '✓ Check in today' }}
                  </button>
                  <button (click)="abandonChallenge(c.id)"
                    class="px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all duration-200">
                    Abandon
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- ── Completed ── -->
      @if (completedChallenges().length > 0) {
        <div>
          <h2 class="text-xs font-bold uppercase tracking-widest mb-3" style="color: var(--color-text-muted);">Completed 🏆</h2>
          <div class="flex flex-wrap gap-2">
            @for (c of completedChallenges(); track c.id) {
              <div class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium"
                style="background: var(--color-surface); border: 1px solid var(--color-border);">
                <span>{{ c.icon }}</span>
                <span style="color: var(--color-text-secondary);">{{ c.title }}</span>
                <span class="text-xs font-bold" style="color: #10b981;">+{{ c.xpReward }} XP</span>
              </div>
            }
          </div>
        </div>
      }

      <!-- ── Challenge Library ── -->
      <div>
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted);">Challenge Library</h2>
          <!-- Difficulty filter -->
          <div class="flex items-center gap-1">
            @for (f of difficultyFilters; track f.value) {
              <button
                (click)="difficultyFilter.set(f.value)"
                class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-150"
                [style.background]="difficultyFilter() === f.value ? '#FF5C5C' : 'var(--color-surface)'"
                [style.color]="difficultyFilter() === f.value ? 'white' : 'var(--color-text-muted)'"
                [style.border]="'1px solid ' + (difficultyFilter() === f.value ? '#FF5C5C' : 'var(--color-border)')">
                {{ f.label }}
              </button>
            }
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 stagger">
          @for (c of filteredLibrary(); track c.id) {
            <div class="ft-card animate-scale-in group cursor-pointer transition-all duration-200"
              [style.opacity]="isActive(c.id) ? '0.5' : '1'"
              (click)="!isActive(c.id) && startChallenge(c)">
              <div class="flex items-start gap-3">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0 transition-transform duration-200 group-hover:scale-110"
                  [style.background]="c.color + '18'">{{ c.icon }}</div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ c.title }}</span>
                    <span class="badge text-[10px]"
                      [style.background]="difficultyBg(c.difficulty)"
                      [style.color]="difficultyColor(c.difficulty)">
                      {{ difficultyLabel(c.difficulty) }}
                    </span>
                  </div>
                  <p class="text-xs mt-0.5" style="color: var(--color-text-muted);">{{ c.description }}</p>
                  <div class="flex items-center gap-3 mt-2">
                    <span class="text-xs" style="color: var(--color-text-muted);">⏱ {{ c.durationDays }} days</span>
                    <span class="text-xs font-semibold" style="color: #FF5C5C;">+{{ c.xpReward }} XP</span>
                  </div>
                </div>
              </div>

              @if (!isActive(c.id)) {
                <button
                  class="mt-3 w-full py-2 rounded-xl text-sm font-semibold text-white transition-all duration-200 opacity-0 group-hover:opacity-100 active:scale-95"
                  [style.background]="c.color"
                  (click)="$event.stopPropagation(); startChallenge(c)">
                  Start Challenge
                </button>
              } @else {
                <div class="mt-3 w-full py-2 rounded-xl text-sm font-semibold text-center"
                  style="background: var(--color-bg); color: var(--color-text-muted);">
                  Already active
                </div>
              }
            </div>
          }
        </div>
      </div>

    </div>

    <!-- ── Celebration overlay ── -->
    @if (celebrating()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center animate-fade-in"
        style="background: rgba(0,0,0,0.7); backdrop-filter: blur(8px);">
        <div class="ft-card text-center max-w-xs mx-4 animate-scale-in">
          <div class="text-6xl mb-3">🎉</div>
          <h2 class="text-xl font-bold mb-1" style="font-family: 'Syne', sans-serif; color: var(--color-text-primary);">
            Challenge Complete!
          </h2>
          <p class="text-sm mb-3" style="color: var(--color-text-muted);">{{ celebrationMsg() }}</p>
          <div class="text-2xl font-bold mb-4" style="font-family: 'JetBrains Mono', monospace; color: #10b981;">
            +{{ celebrationXp() }} XP earned!
          </div>
          <button (click)="celebrating.set(false)"
            class="btn btn-primary w-full">
            Awesome!
          </button>
        </div>
      </div>
    }
  `,
})
export class ChallengesComponent implements OnInit {
  private readonly userState = inject(UserStateService);

  readonly difficultyFilter = signal<'all' | 'easy' | 'medium' | 'hard'>('all');
  readonly celebrating = signal(false);
  readonly celebrationMsg = signal('');
  readonly celebrationXp = signal(0);

  private readonly _activeChallenges = signal<ActiveChallenge[]>([]);
  private readonly _totalXp = signal(0);

  readonly totalXp = this._totalXp.asReadonly();

  readonly difficultyFilters = [
    { label: 'All', value: 'all' as const },
    { label: 'Easy', value: 'easy' as const },
    { label: 'Medium', value: 'medium' as const },
    { label: 'Hard', value: 'hard' as const },
  ];

  activeChallenges = computed(() =>
    this._activeChallenges().filter(c => c.status === 'active')
  );

  completedChallenges = computed(() =>
    this._activeChallenges().filter(c => c.status === 'completed')
  );

  filteredLibrary = computed(() => {
    const f = this.difficultyFilter();
    return CHALLENGE_LIBRARY.filter(c =>
      f === 'all' || c.difficulty === f
    );
  });

  ngOnInit(): void {
    this.userState.get<ChallengesState>(CHALLENGES_KEY).subscribe({
      next: state => {
        this._activeChallenges.set(state?.challenges ?? []);
        this._totalXp.set(state?.totalXp ?? 0);
        this.checkExpiredChallenges();
      },
      error: () => { /* fresh user / offline — start with no active challenges */ },
    });
  }

  startChallenge(c: Challenge): void {
    if (this.isActive(c.id)) return;
    const active: ActiveChallenge = {
      ...c,
      startDate: new Date().toISOString().split('T')[0],
      completedDays: [],
      status: 'active',
    };
    const list = [...this._activeChallenges(), active];
    this._activeChallenges.set(list);
    this.saveState(list);
  }

  checkInToday(id: string): void {
    const today = new Date().toISOString().split('T')[0];
    const list = this._activeChallenges().map(c => {
      if (c.id !== id || c.completedDays.includes(today)) return c;
      const days = [...c.completedDays, today];
      const done = days.length >= c.durationDays;
      if (done) {
        this.celebrationMsg.set(c.title + ' challenge conquered!');
        this.celebrationXp.set(c.xpReward);
        this._totalXp.update(v => v + c.xpReward);
        this.celebrating.set(true);
      }
      return { ...c, completedDays: days, status: done ? 'completed' as const : 'active' as const };
    });
    this._activeChallenges.set(list);
    this.saveState(list);
  }

  abandonChallenge(id: string): void {
    const list = this._activeChallenges().filter(c => c.id !== id);
    this._activeChallenges.set(list);
    this.saveState(list);
  }

  isActive(id: string): boolean {
    return this._activeChallenges().some(c => c.id === id && c.status === 'active');
  }

  alreadyCheckedIn(c: ActiveChallenge): boolean {
    const today = new Date().toISOString().split('T')[0];
    return c.completedDays.includes(today);
  }

  daysPassed(c: ActiveChallenge): number {
    const start = new Date(c.startDate);
    const today = new Date();
    const diff = Math.floor((today.getTime() - start.getTime()) / 86400000);
    return Math.min(diff + 1, c.durationDays);
  }

  progressPct(c: ActiveChallenge): number {
    return Math.round((c.completedDays.length / c.durationDays) * 100);
  }

  dayCircles(c: ActiveChallenge): { index: number; state: 'done' | 'today' | 'future' }[] {
    const today = new Date().toISOString().split('T')[0];
    const start = new Date(c.startDate);
    return Array.from({ length: c.durationDays }, (_, i) => {
      const dayStr = new Date(start.getTime() + i * 86400000).toISOString().split('T')[0];
      const state = c.completedDays.includes(dayStr)
        ? 'done'
        : dayStr === today
          ? 'today'
          : 'future';
      return { index: i, state };
    });
  }

  difficultyLabel(d: string): string {
    return { easy: '🌱 Easy', medium: '⚡ Medium', hard: '🔥 Hard' }[d] ?? d;
  }

  difficultyColor(d: string): string {
    return { easy: '#10b981', medium: '#f59e0b', hard: '#FF5C5C' }[d] ?? '#999';
  }

  difficultyBg(d: string): string {
    return { easy: '#10b98118', medium: '#f59e0b18', hard: '#FF5C5C18' }[d] ?? '#99999918';
  }

  private checkExpiredChallenges(): void {
    const today = new Date();
    const list = this._activeChallenges().map(c => {
      if (c.status !== 'active') return c;
      const end = new Date(c.startDate);
      end.setDate(end.getDate() + c.durationDays);
      if (today > end && c.completedDays.length < c.durationDays) {
        return { ...c, status: 'failed' as const };
      }
      return c;
    });
    this._activeChallenges.set(list.filter(c => c.status !== 'failed'));
    this.saveState(list.filter(c => c.status !== 'failed'));
  }

  private saveState(challenges: ActiveChallenge[]): void {
    this.userState.save<ChallengesState>(CHALLENGES_KEY, {
      challenges,
      totalXp: this._totalXp(),
    }).subscribe({ error: () => { /* best-effort persistence */ } });
  }
}

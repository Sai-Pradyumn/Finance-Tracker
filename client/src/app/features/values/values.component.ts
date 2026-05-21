import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { DashboardAnalytics, CategoryExpenseSummary } from '../../shared/types/index';

// ─── Constants ───────────────────────────────────────────────────────────────

const LS_KEY = 'ft_values';

interface LifeValue {
  id: string;
  label: string;
  icon: string;
  color: string;
  categories: string[];
}

const LIFE_VALUES: LifeValue[] = [
  { id: 'health',     label: 'Health & Wellness',       icon: '💚', color: '#10B981', categories: ['health', 'fitness', 'medical', 'sport', 'wellness'] },
  { id: 'family',     label: 'Family & Relationships',  icon: '❤️',  color: '#EC4899', categories: ['family', 'children', 'gift', 'dining'] },
  { id: 'freedom',    label: 'Financial Freedom',       icon: '🦅', color: '#6366F1', categories: ['investment', 'saving', 'insurance'] },
  { id: 'experience', label: 'Experiences & Travel',    icon: '✈️',  color: '#F59E0B', categories: ['travel', 'entertainment', 'event', 'leisure'] },
  { id: 'growth',     label: 'Personal Growth',         icon: '📚', color: '#8B5CF6', categories: ['education', 'book', 'course', 'skill'] },
  { id: 'comfort',    label: 'Home & Comfort',          icon: '🏠', color: '#06B6D4', categories: ['home', 'rent', 'utilities', 'household', 'decor'] },
  { id: 'status',     label: 'Status & Style',          icon: '✨', color: '#F97316', categories: ['fashion', 'shopping', 'luxury', 'grooming'] },
  { id: 'purpose',    label: 'Purpose & Giving',        icon: '🌟', color: '#EF4444', categories: ['donation', 'charity', 'social', 'community'] },
];

interface ValueAlignment {
  value: LifeValue;
  spendPct: number;
  idealPct: number;
  alignmentPct: number; // 0-100 how close actual is to ideal
  totalSpend: number;
  gap: 'over' | 'under' | 'aligned';
}

// ─── Component ───────────────────────────────────────────────────────────────

@Component({
  selector: 'app-values',
  standalone: true,
  imports: [DecimalPipe, FormsModule, CurrencyFormatPipe, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Values Alignment</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Does your money reflect what you truly care about?</p>
        </div>
      </div>

      <!-- ── STEP 1: Pick values ── -->
      @if (!savedValues()) {
        <div class="ft-card space-y-5">
          <div>
            <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.25rem; color: var(--color-text-primary);">
              What matters most to you?
            </h2>
            <p class="text-sm mt-1" style="color: var(--color-text-muted);">Select your top 3 life values. We'll measure how well your spending aligns with them.</p>
          </div>

          <!-- Value selection grid -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            @for (v of allValues; track v.id) {
              <button
                (click)="toggleValue(v.id)"
                class="ft-card text-left transition-all"
                [style]="isSelected(v.id)
                  ? 'border: 2px solid ' + v.color + '; background: ' + v.color + '14; cursor: pointer;'
                  : selectedCount() >= 3 && !isSelected(v.id)
                    ? 'border: 1px solid var(--color-border); opacity: 0.4; cursor: not-allowed;'
                    : 'border: 1px solid var(--color-border); cursor: pointer;'"
                [disabled]="selectedCount() >= 3 && !isSelected(v.id)">
                <div class="text-2xl mb-2">{{ v.icon }}</div>
                <div class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ v.label }}</div>
                @if (isSelected(v.id)) {
                  <div class="text-xs font-bold mt-1" [style]="'color: ' + v.color">
                    #{{ selectionRank(v.id) }}
                  </div>
                }
              </button>
            }
          </div>

          <!-- Selection counter -->
          <div class="flex items-center justify-between">
            <p class="text-sm" style="color: var(--color-text-muted);">
              {{ selectedCount() }}/3 selected
              @if (selectedCount() < 3) {
                — pick {{ 3 - selectedCount() }} more
              }
            </p>
            <button
              class="btn btn-primary px-6 py-2"
              [disabled]="selectedCount() !== 3"
              [style]="selectedCount() !== 3 ? 'opacity: 0.4; cursor: not-allowed;' : ''"
              (click)="saveValues()">
              Set My Values →
            </button>
          </div>
        </div>
      }

      <!-- ── STEP 2: Alignment dashboard ── -->
      @if (savedValues()) {

        <!-- Loading -->
        @if (isLoading()) {
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            @for (i of [1,2,3]; track i) {
              <div class="ft-card shimmer" style="height: 140px;"></div>
            }
          </div>
          <div class="ft-card shimmer" style="height: 200px;"></div>
        }

        <!-- Error -->
        @else if (error()) {
          <div class="ft-card text-center">
            <div class="text-4xl mb-3">⚠️</div>
            <p class="text-sm" style="color: var(--color-text-muted);">Failed to load analytics. Please try again.</p>
            <button class="btn btn-primary mt-4 px-6 py-2" (click)="loadAnalytics()">Retry</button>
          </div>
        }

        <!-- Main content -->
        @else {
          <!-- Overall score hero -->
          <div class="ft-card" style="background: linear-gradient(135deg, var(--color-surface) 0%, var(--color-bg) 100%);">

            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Overall Alignment Score</p>
                <div class="flex items-end gap-3">
                  <span style="font-family: 'JetBrains Mono', monospace; font-size: 3.5rem; font-weight: 700; line-height: 1; color: {{ overallScoreColor() }};">
                    {{ overallScore() | number:'1.0-0' }}
                  </span>
                  <span class="text-2xl font-bold mb-1" style="color: var(--color-text-muted);">/100</span>
                </div>
                <p class="text-sm mt-1 font-semibold" [style]="'color: ' + overallScoreColor()">{{ overallScoreLabel() }}</p>
              </div>
              <div class="text-right">
                <p class="text-xs" style="color: var(--color-text-muted);">Based on monthly spending</p>
                <p class="text-xs mt-1" style="color: var(--color-text-muted);">Ideal allocation per value: 33%</p>
                <button class="btn btn-ghost text-xs mt-3 px-4 py-1.5" (click)="resetValues()">Edit Values</button>
              </div>
            </div>

            <!-- Score bar -->
            <app-progress-bar class="mt-4" [percentage]="overallScore()" [color]="overallScoreColor()" [showLabel]="false"></app-progress-bar>
          </div>

          <!-- Value alignment cards -->
          <div class="grid grid-cols-1 gap-4">
            @for (alignment of alignments(); track alignment.value.id) {
              <div class="ft-card" style="position:relative;">
                <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + alignment.value.color + ';box-shadow:0 0 0 3px ' + alignment.value.color + '2e,0 0 10px ' + alignment.value.color + '99;pointer-events:none;'"></div>

                <div class="flex items-start justify-between gap-4 mb-4">
                  <div class="flex items-center gap-3">
                    <span class="text-2xl">{{ alignment.value.icon }}</span>
                    <div>
                      <h3 class="font-bold" style="font-family: 'Syne', sans-serif; color: var(--color-text-primary);">
                        {{ alignment.value.label }}
                      </h3>
                      <p class="text-xs" style="color: var(--color-text-muted);">
                        {{ alignment.totalSpend | currencyFormat }} spent this month
                      </p>
                    </div>
                  </div>
                  <div class="text-right flex-shrink-0">
                    <div class="text-xl font-bold" style="font-family: 'JetBrains Mono', monospace;"
                      [style]="'color: ' + alignment.value.color">
                      {{ alignment.alignmentPct | number:'1.0-0' }}%
                    </div>
                    <div class="text-xs" style="color: var(--color-text-muted);">aligned</div>
                  </div>
                </div>

                <!-- Dual bar: actual vs ideal -->
                <div class="space-y-2">
                  <div class="flex items-center gap-3">
                    <span class="text-xs w-12 text-right flex-shrink-0" style="color: var(--color-text-muted);">Actual</span>
                    <app-progress-bar class="flex-1" [percentage]="clamp(alignment.spendPct * 2, 0, 100)" [color]="alignment.value.color" [showLabel]="false"></app-progress-bar>
                    <span class="text-xs w-10 flex-shrink-0" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                      {{ alignment.spendPct | number:'1.1-1' }}%
                    </span>
                  </div>
                  <div class="flex items-center gap-3">
                    <span class="text-xs w-12 text-right flex-shrink-0" style="color: var(--color-text-muted);">Ideal</span>
                    <app-progress-bar class="flex-1" [percentage]="66" color="var(--color-border)" [showLabel]="false"></app-progress-bar>
                    <span class="text-xs w-10 flex-shrink-0" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-muted);">33%</span>
                  </div>
                </div>

                <!-- Gap insight -->
                <div class="mt-3 p-3 rounded-lg" style="background: var(--color-bg);">
                  <p class="text-xs" style="color: var(--color-text-secondary);">
                    @if (alignment.gap === 'under') {
                      You say you value <strong>{{ alignment.value.label }}</strong> but only spend <strong>{{ alignment.spendPct | number:'1.1-1' }}%</strong> here — {{ (33 - alignment.spendPct) | number:'1.1-1' }}% short of ideal.
                    } @else if (alignment.gap === 'over') {
                      Your spending on <strong>{{ alignment.value.label }}</strong> is <strong>{{ alignment.spendPct | number:'1.1-1' }}%</strong> — {{ (alignment.spendPct - 33) | number:'1.1-1' }}% above your ideal share.
                    } @else {
                      Your spending on <strong>{{ alignment.value.label }}</strong> closely matches your stated priority. Keep it up!
                    }
                  </p>
                </div>
              </div>
            }
          </div>

          <!-- All-categories breakdown -->
          @if (topCategories().length > 0) {
            <div class="ft-card">
              <h3 class="font-bold mb-4" style="font-family: 'Syne', sans-serif; font-weight: 700; color: var(--color-text-primary);">
                Where Your Money Actually Goes
              </h3>
              <div class="space-y-3">
                @for (cat of topCategories().slice(0, 8); track cat.categoryId) {
                  <div class="flex items-center gap-3">
                    <span class="text-xs w-28 truncate flex-shrink-0" style="color: var(--color-text-secondary);">{{ cat.categoryName }}</span>
                    <app-progress-bar class="flex-1" [percentage]="clamp(cat.percentage, 0, 100)" [color]="categoryColor(cat.categoryId)" [showLabel]="false"></app-progress-bar>
                    <span class="text-xs w-10 text-right flex-shrink-0" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                      {{ cat.percentage | number:'1.0-0' }}%
                    </span>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Main insight card -->
          @if (biggestGap()) {
            <div class="ft-card" style="border: 1px solid #FF5C5C40; background: #FF5C5C08;">
              <div class="flex gap-3">
                <span class="text-2xl flex-shrink-0">💡</span>
                <div>
                  <p class="font-semibold text-sm" style="color: var(--color-text-primary);">Key Insight</p>
                  <p class="text-sm mt-1" style="color: var(--color-text-secondary);">{{ biggestGap() }}</p>
                </div>
              </div>
            </div>
          }
        }
      }
    </div>
  `,
})
export class ValuesComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);
  private readonly toast = inject(ToastService);

  // ── Signals ──────────────────────────────────────────────────────────────
  readonly allValues = LIFE_VALUES;
  readonly selectedIds = signal<string[]>([]);
  readonly savedValues = signal<string[] | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal(false);
  readonly dashboard = signal<DashboardAnalytics | null>(null);

  // ── Computed ─────────────────────────────────────────────────────────────
  readonly selectedCount = computed(() => this.selectedIds().length);

  readonly topCategories = computed<CategoryExpenseSummary[]>(() => {
    return this.dashboard()?.topCategories ?? [];
  });

  readonly alignments = computed<ValueAlignment[]>(() => {
    const vals = this.savedValues();
    const cats = this.topCategories();
    if (!vals || cats.length === 0) return [];

    const total = cats.reduce((s, c) => s + c.total, 0);
    const idealPct = 33;

    return vals.map(vid => {
      const lifeVal = LIFE_VALUES.find(v => v.id === vid)!;
      const matched = cats.filter(c =>
        lifeVal.categories.some(kw => c.categoryId.toLowerCase().includes(kw))
      );
      const spendTotal = matched.reduce((s, c) => s + c.total, 0);
      const spendPct = total > 0 ? (spendTotal / total) * 100 : 0;

      // How aligned: closer actual is to ideal (33%), higher the score
      const diff = Math.abs(spendPct - idealPct);
      const alignmentPct = Math.max(0, 100 - (diff / idealPct) * 100);

      const gap: 'over' | 'under' | 'aligned' =
        spendPct < idealPct - 5 ? 'under' :
        spendPct > idealPct + 5 ? 'over' : 'aligned';

      return { value: lifeVal, spendPct, idealPct, alignmentPct, totalSpend: spendTotal, gap };
    });
  });

  readonly overallScore = computed(() => {
    const al = this.alignments();
    if (al.length === 0) return 0;
    return al.reduce((s, a) => s + a.alignmentPct, 0) / al.length;
  });

  readonly overallScoreColor = computed(() => {
    const s = this.overallScore();
    if (s >= 70) return '#10B981';
    if (s >= 45) return '#F59E0B';
    return '#FF5C5C';
  });

  readonly overallScoreLabel = computed(() => {
    const s = this.overallScore();
    if (s >= 75) return 'Excellent — Your spending reflects your values';
    if (s >= 50) return 'Good — Some gaps to address';
    if (s >= 25) return 'Fair — Notable misalignment detected';
    return 'Poor — Spending conflicts with stated values';
  });

  readonly biggestGap = computed((): string => {
    const al = this.alignments();
    if (al.length === 0) return '';
    const underSpent = al.filter(a => a.gap === 'under').sort((a, b) => a.spendPct - b.spendPct)[0];
    const overSpent  = al.filter(a => a.gap === 'over').sort((a, b) => b.spendPct - a.spendPct)[0];
    if (underSpent && overSpent) {
      return `You say you value "${underSpent.value.label}" but spend only ${underSpent.spendPct.toFixed(1)}% there, while "${overSpent.value.label}" takes ${overSpent.spendPct.toFixed(1)}% of your budget.`;
    }
    if (underSpent) {
      return `You say you value "${underSpent.value.label}" but only ${underSpent.spendPct.toFixed(1)}% of spending reflects that. Try redirecting from low-priority categories.`;
    }
    if (overSpent) {
      return `Your spending on "${overSpent.value.label}" is ${overSpent.spendPct.toFixed(1)}% — well above the ideal 33%. Consider rebalancing.`;
    }
    return 'Your spending is well-balanced across your chosen values. Keep it up!';
  });

  // ── Lifecycle ────────────────────────────────────────────────────────────
  ngOnInit(): void {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as string[];
        this.savedValues.set(parsed);
        this.loadAnalytics();
      } catch {
        localStorage.removeItem(LS_KEY);
      }
    }
  }

  // ── Methods ──────────────────────────────────────────────────────────────
  isSelected(id: string): boolean {
    return this.selectedIds().includes(id);
  }

  selectionRank(id: string): number {
    return this.selectedIds().indexOf(id) + 1;
  }

  toggleValue(id: string): void {
    const current = this.selectedIds();
    if (current.includes(id)) {
      this.selectedIds.set(current.filter(v => v !== id));
    } else if (current.length < 3) {
      this.selectedIds.set([...current, id]);
    }
  }

  saveValues(): void {
    if (this.selectedIds().length !== 3) return;
    localStorage.setItem(LS_KEY, JSON.stringify(this.selectedIds()));
    this.savedValues.set(this.selectedIds());
    this.loadAnalytics();
  }

  resetValues(): void {
    localStorage.removeItem(LS_KEY);
    this.savedValues.set(null);
    this.selectedIds.set([]);
    this.dashboard.set(null);
  }

  loadAnalytics(): void {
    this.isLoading.set(true);
    this.error.set(false);
    this.analytics.getDashboard().pipe(
      catchError(() => {
        this.error.set(true);
        this.toast.error('Failed to load analytics data');
        return of(null);
      })
    ).subscribe(data => {
      this.isLoading.set(false);
      if (data) this.dashboard.set(data);
    });
  }

  categoryColor(categoryId: string): string {
    for (const lv of LIFE_VALUES) {
      if (lv.categories.some(kw => categoryId.toLowerCase().includes(kw))) return lv.color;
    }
    return '#6B7280';
  }

  clamp(val: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, val));
  }
}

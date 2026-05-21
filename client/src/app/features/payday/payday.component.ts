import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { ExpenseService } from '../expenses/services/expense.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { Expense, getCategoryById } from '../../shared/types/index';

// ─── Constants ───────────────────────────────────────────────────────────────

const LS_KEY = 'ft_payday_day';

interface WindowStats {
  id: string;
  label: string;
  description: string;
  icon: string;
  color: string;
  totalSpend: number;
  avgDailySpend: number;
  days: number;
  topCategories: { name: string; total: number }[];
  expenses: Expense[];
}

// ─── Component ───────────────────────────────────────────────────────────────

@Component({
  selector: 'app-payday',
  standalone: true,
  imports: [DecimalPipe, FormsModule, CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Payday Pattern</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">How does your salary date change your spending behavior?</p>
        </div>
      </div>

      <!-- ── Payday Input Form (no payday set) ── -->
      @if (!paydayDay()) {
        <div class="ft-card text-center space-y-5">
          <div class="text-5xl">💸</div>
          <div>
            <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.375rem; color: var(--color-text-primary);">
              When do you get paid?
            </h2>
            <p class="text-sm mt-2" style="color: var(--color-text-muted);">
              Enter your salary day to reveal spending patterns around payday.
            </p>
          </div>
          <div class="flex flex-col items-center gap-4">
            <div class="ft-field" style="max-width: 200px; width: 100%;">
              <label class="ft-label">Day of Month (1–31)</label>
              <input
                type="number"
                class="ft-input text-center"
                min="1"
                max="31"
                [(ngModel)]="paydayInput"
                placeholder="e.g. 25"
                style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 700; text-align: center;"
              />
            </div>
            <button
              class="btn btn-primary px-8 py-2.5"
              [disabled]="!isValidPayday()"
              [style]="!isValidPayday() ? 'opacity: 0.4; cursor: not-allowed;' : ''"
              (click)="savePayday()">
              Analyse My Payday →
            </button>
          </div>
        </div>
      }

      <!-- ── Main Dashboard ── -->
      @if (paydayDay()) {

        <!-- Loading shimmer -->
        @if (isLoading()) {
          <div class="ft-card shimmer" style="height: 120px;"></div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            @for (i of [1,2,3,4]; track i) {
              <div class="ft-card shimmer" style="height: 130px;"></div>
            }
          </div>
          <div class="ft-card shimmer" style="height: 220px;"></div>
        }

        <!-- Error state -->
        @else if (error()) {
          <div class="ft-card text-center">
            <div class="text-4xl mb-3">⚠️</div>
            <p class="text-sm" style="color: var(--color-text-muted);">Failed to load expenses. Please try again.</p>
            <button class="btn btn-primary mt-4 px-6 py-2" (click)="loadExpenses()">Retry</button>
          </div>
        }

        <!-- Data loaded -->
        @else {
          <!-- Hero: payday info + splurge stat -->
          <div class="ft-card" style="background: linear-gradient(135deg, var(--color-surface) 0%, var(--color-bg) 100%);">

            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">
                  Payday: {{ paydayDay() }}{{ ordinalSuffix(paydayDay()!) }} of each month
                </p>
                @if (splurgeMultiplier() > 1) {
                  <p style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.5rem; color: var(--color-text-primary);">
                    You spend <span style="color: #FF5C5C;">{{ splurgeMultiplier() | number:'1.1-1' }}x more</span>
                  </p>
                  <p class="text-sm mt-0.5" style="color: var(--color-text-muted);">
                    in the 3 days after payday vs. your tight period
                  </p>
                } @else {
                  <p style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.25rem; color: '#10B981';">
                    Your spending is consistent across the month 🎉
                  </p>
                }
              </div>
              <div class="text-right">
                <p class="text-xs" style="color: var(--color-text-muted);">Extra monthly splurge cost</p>
                <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 700; color: #FF5C5C;">
                  {{ splurgeCost() | currencyFormat }}
                </p>
                <button class="btn btn-ghost text-xs mt-2 px-3 py-1.5" (click)="resetPayday()">Change Payday</button>
              </div>
            </div>
          </div>

          <!-- 4 window cards -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            @for (w of windows(); track w.id) {
              <div class="ft-card" style="position:relative;">
              <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + w.color + ';box-shadow:0 0 0 3px ' + w.color + '2e,0 0 10px ' + w.color + '99;pointer-events:none;'"></div>
                <div class="text-xl mb-2">{{ w.icon }}</div>
                <p class="text-xs font-bold uppercase tracking-wide mb-0.5" style="color: var(--color-text-muted);">{{ w.label }}</p>
                <p class="text-xs mb-2" style="color: var(--color-text-muted);">{{ w.description }}</p>
                <p class="text-base font-bold" style="font-family: 'JetBrains Mono', monospace;"
                  [style]="'color: ' + w.color">
                  {{ w.avgDailySpend | currencyFormat }}/day
                </p>
                <p class="text-xs mt-0.5" style="color: var(--color-text-muted);">{{ w.days }} day window</p>
              </div>
            }
          </div>

          <!-- Bar chart visualization -->
          <div class="ft-card">
            <h3 class="font-bold mb-4" style="font-family: 'Syne', sans-serif; font-weight: 700; color: var(--color-text-primary);">
              Avg Daily Spend by Cycle Phase
            </h3>
            <div class="space-y-4">
              @for (w of windows(); track w.id) {
                <div class="flex items-center gap-4">
                  <div class="w-24 flex-shrink-0">
                    <p class="text-xs font-semibold truncate" style="color: var(--color-text-secondary);">{{ w.label }}</p>
                    <p class="text-xs" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-muted);">{{ w.avgDailySpend | currencyFormat }}</p>
                  </div>
                  <div class="flex-1 progress-track" style="height: 24px; border-radius: 6px;">
                    <div class="h-full rounded-md flex items-center px-2 transition-all duration-700"
                      [style]="'width: ' + barWidth(w.avgDailySpend) + '%; background: ' + w.color + '; min-width: 8px;'">
                    </div>
                  </div>
                </div>
              }
            </div>
            <p class="text-xs mt-4" style="color: var(--color-text-muted);">
              Based on {{ totalExpenses() }} expenses over the last 90 days
            </p>
          </div>

          <!-- Per-window top categories -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            @for (w of windows(); track w.id) {
              @if (w.topCategories.length > 0) {
                <div class="ft-card">
                  <div class="flex items-center gap-2 mb-3">
                    <span>{{ w.icon }}</span>
                    <h4 class="font-bold text-sm" style="color: var(--color-text-primary);">{{ w.label }} — Top Categories</h4>
                  </div>
                  <div class="space-y-2">
                    @for (cat of w.topCategories.slice(0, 3); track cat.name) {
                      <div class="flex items-center justify-between">
                        <span class="text-xs" style="color: var(--color-text-secondary);">{{ cat.name }}</span>
                        <span class="text-xs font-semibold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                          {{ cat.total | currencyFormat }}
                        </span>
                      </div>
                    }
                  </div>
                </div>
              }
            }
          </div>

          <!-- Insight card -->
          <div class="ft-card" style="border: 1px solid #F59E0B40; background: #F59E0B08;">
            <div class="flex gap-3">
              <span class="text-2xl flex-shrink-0">💡</span>
              <div>
                <p class="font-semibold text-sm" style="color: var(--color-text-primary);">Payday Insight</p>
                <p class="text-sm mt-1" style="color: var(--color-text-secondary);">
                  @if (splurgeMultiplier() > 2) {
                    Your payday splurge of <strong>{{ splurgeCost() | currencyFormat }}</strong> extra per month adds up to
                    <strong>{{ splurgeCost() * 12 | currencyFormat }}</strong> a year. Try the "wait 48 hours" rule before big purchases right after payday.
                  } @else if (splurgeMultiplier() > 1.2) {
                    You spend <strong>{{ splurgeMultiplier() | number:'1.1-1' }}x</strong> more around payday. Setting aside savings immediately after receiving your salary can prevent lifestyle drift.
                  } @else {
                    Impressive! Your spending is remarkably consistent across your pay cycle. You show strong financial discipline.
                  }
                </p>
              </div>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class PaydayComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly toast = inject(ToastService);

  // ── Signals ──────────────────────────────────────────────────────────────
  readonly paydayDay = signal<number | null>(null);
  readonly paydayInput = signal<number | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal(false);
  readonly expenses = signal<Expense[]>([]);

  // ── Computed ─────────────────────────────────────────────────────────────
  readonly totalExpenses = computed(() => this.expenses().length);

  readonly windows = computed<WindowStats[]>(() => {
    const day = this.paydayDay();
    const exps = this.expenses();
    if (!day || exps.length === 0) return [];

    const now = new Date();
    const windowDefs = [
      { id: 'pre',    label: 'Pre-Payday',     description: 'Days -7 to -1',  icon: '😬', color: '#6B7280', dayRange: [-7, -1],   windowDays: 7 },
      { id: 'splurge',label: 'Payday Splurge', description: 'Days 0 to +3',   icon: '🎉', color: '#FF5C5C', dayRange: [0, 3],     windowDays: 4 },
      { id: 'mid',    label: 'Mid Cycle',       description: 'Days +4 to +14', icon: '😌', color: '#F59E0B', dayRange: [4, 14],    windowDays: 11 },
      { id: 'tight',  label: 'Tight Period',    description: 'Days +15 onward', icon: '😤', color: '#10B981', dayRange: [15, 99],  windowDays: 14 },
    ];

    return windowDefs.map(wd => {
      const matched = exps.filter(e => {
        const relDay = this.relativeDay(new Date(e.transactionDate), day);
        return relDay >= wd.dayRange[0] && relDay <= wd.dayRange[1];
      });

      // Approx number of occurrences of this window in 90 days (~3 months)
      const occurrences = 3;
      const totalDaysInWindow = wd.windowDays * occurrences;
      const totalSpend = matched.reduce((s, e) => s + e.amount, 0);
      const avgDailySpend = totalDaysInWindow > 0 ? totalSpend / totalDaysInWindow : 0;

      // Top categories in this window
      const catMap = new Map<string, { name: string; total: number }>();
      for (const e of matched) {
        const cat = getCategoryById(e.categoryId);
        const name = cat?.name ?? e.categoryId;
        const existing = catMap.get(e.categoryId);
        if (existing) existing.total += e.amount;
        else catMap.set(e.categoryId, { name, total: e.amount });
      }
      const topCategories = [...catMap.values()].sort((a, b) => b.total - a.total).slice(0, 3);

      return { ...wd, days: wd.windowDays, totalSpend, avgDailySpend, topCategories, expenses: matched };
    });
  });

  readonly splurgeMultiplier = computed(() => {
    const ws = this.windows();
    const splurge = ws.find(w => w.id === 'splurge');
    const tight = ws.find(w => w.id === 'tight');
    if (!splurge || !tight || tight.avgDailySpend === 0) return 1;
    return splurge.avgDailySpend / tight.avgDailySpend;
  });

  readonly splurgeCost = computed(() => {
    const ws = this.windows();
    const splurge = ws.find(w => w.id === 'splurge');
    const tight = ws.find(w => w.id === 'tight');
    if (!splurge || !tight) return 0;
    const extraPerDay = splurge.avgDailySpend - tight.avgDailySpend;
    return Math.max(0, extraPerDay * 4); // 4-day splurge window per month
  });

  readonly maxAvgDaily = computed(() => {
    const ws = this.windows();
    return Math.max(...ws.map(w => w.avgDailySpend), 1);
  });

  // ── Lifecycle ────────────────────────────────────────────────────────────
  ngOnInit(): void {
    const stored = localStorage.getItem(LS_KEY);
    if (stored) {
      const val = parseInt(stored, 10);
      if (!isNaN(val) && val >= 1 && val <= 31) {
        this.paydayDay.set(val);
        this.loadExpenses();
      }
    }
  }

  // ── Methods ──────────────────────────────────────────────────────────────
  isValidPayday(): boolean {
    const v = this.paydayInput();
    return v !== null && v >= 1 && v <= 31;
  }

  savePayday(): void {
    const v = this.paydayInput();
    if (!this.isValidPayday() || v === null) return;
    localStorage.setItem(LS_KEY, String(v));
    this.paydayDay.set(v);
    this.loadExpenses();
  }

  resetPayday(): void {
    localStorage.removeItem(LS_KEY);
    this.paydayDay.set(null);
    this.paydayInput.set(null);
    this.expenses.set([]);
  }

  loadExpenses(): void {
    this.isLoading.set(true);
    this.error.set(false);

    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 90);

    this.expenseService.getExpenses({
      limit: 400,
      startDate: startDate.toISOString().split('T')[0],
    }).pipe(
      catchError(() => {
        this.error.set(true);
        this.toast.error('Failed to load expense data');
        return of({ items: [] as Expense[], pagination: { total: 0, page: 1, limit: 400, pages: 1 } });
      })
    ).subscribe(result => {
      this.isLoading.set(false);
      this.expenses.set(result.items);
    });
  }

  /** Returns the day relative to the most recent payday. Positive = after payday. */
  relativeDay(date: Date, payday: number): number {
    const d = date.getDate();
    const diff = d - payday;
    // If d < payday, this is pre-payday for current month
    if (diff < -15) return diff + 31; // wrap around (end of previous month)
    if (diff > 20) return diff - 31;  // wrap around (pre-payday for next month)
    return diff;
  }

  barWidth(avgDaily: number): number {
    const max = this.maxAvgDaily();
    if (max === 0) return 0;
    return Math.max(2, (avgDaily / max) * 100);
  }

  ordinalSuffix(n: number): string {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return s[(v - 20) % 10] ?? s[v] ?? s[0];
  }
}

import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ExpenseService } from '../expenses/services/expense.service';
import { UserStateService } from '../../core/services/user-state.service';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { Expense, getCategoryById } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

const REGRET_KEY = 'regret-ratings';

type Rating = 'worth' | 'regret';
type FilterMode = 'all' | 'rated' | 'unrated' | 'regretted';

interface CategoryRegret {
  id: string;
  name: string;
  icon: string;
  color: string;
  total: number;
  regretted: number;
  regretPct: number;
  count: number;
  regretCount: number;
}

@Component({
  selector: 'app-regret',
  standalone: true,
  imports: [DecimalPipe, FormsModule, SkeletonComponent, CurrencyFormatPipe, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Regret Ledger</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Rate your last 90 days of purchases — what was actually worth it?</p>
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
          <div class="text-4xl mb-3">😔</div>
          <p style="color: var(--color-text-muted);" class="text-sm">Failed to load expenses. Please try again.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      } @else {

        <!-- ── Hero Stats ── -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">

          <div class="ft-card">
            <div class="text-2xl mb-2">😬</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Regretted Spend</div>
            <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #FF5C5C;">
              {{ regrettedTotal() | currencyFormat }}
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">
              {{ regrettedPct() | number:'1.0-0' }}% of rated spend
            </div>
          </div>

          <div class="ft-card">
            <div class="text-2xl mb-2">😌</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Worth It Spend</div>
            <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: #10B981;">
              {{ worthTotal() | currencyFormat }}
            </div>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">
              {{ worthPct() | number:'1.0-0' }}% of rated spend
            </div>
          </div>

          <div class="ft-card">
            <div class="text-2xl mb-2">📊</div>
            <div class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Rated Progress</div>
            <div class="text-2xl font-bold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
              {{ ratedCount() }} / {{ expenses().length }}
            </div>
            <app-progress-bar class="mt-2" [percentage]="ratedProgressPct()" color="var(--color-accent)" [showLabel]="false"></app-progress-bar>
            <div class="text-xs mt-1" style="color: var(--color-text-muted);">{{ ratedProgressPct() | number:'1.0-0' }}% rated</div>
          </div>

        </div>

        <!-- ── Top Insight Card ── -->
        @if (topRegretCategory()) {
          <div class="ft-card" style="background: linear-gradient(135deg, rgba(255,92,92,0.06), rgba(255,92,92,0.02)); border: 1px solid rgba(255,92,92,0.2);">
            <div class="flex items-start gap-4">
              <div class="text-3xl">💡</div>
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: #FF5C5C;">Spending Insight</p>
                <p style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.1rem; color: var(--color-text-primary); line-height: 1.4;">
                  You regret <span style="color: #FF5C5C;">{{ topRegretCategory()!.regretPct | number:'1.0-0' }}%</span> of your
                  {{ topRegretCategory()!.name }} spend
                </p>
                <p class="text-sm mt-1" style="color: var(--color-text-secondary);">
                  That's {{ topRegretCategory()!.regretted | currencyFormat }} out of {{ topRegretCategory()!.total | currencyFormat }} spent
                  in this category over the last 90 days.
                </p>
              </div>
            </div>
          </div>
        }

        <!-- ── Category Regret Breakdown ── -->
        @if (categoryBreakdown().length > 0) {
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">By Category</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                  Category Regret Breakdown
                </h3>
              </div>
              <span class="text-2xl">📉</span>
            </div>
            <div class="space-y-3">
              @for (cat of categoryBreakdown(); track cat.id) {
                <div class="flex items-center gap-3">
                  <div class="text-xl w-8 flex-shrink-0 text-center">{{ cat.icon }}</div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center justify-between mb-1">
                      <span class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ cat.name }}</span>
                      <span class="text-xs font-bold ml-2 flex-shrink-0" [style.color]="cat.regretPct > 50 ? '#FF5C5C' : cat.regretPct > 25 ? '#F59E0B' : '#10B981'">
                        {{ cat.regretPct | number:'1.0-0' }}% regret
                      </span>
                    </div>
                    <app-progress-bar [percentage]="cat.regretPct" [color]="cat.regretPct > 50 ? '#FF5C5C' : cat.regretPct > 25 ? '#F59E0B' : '#10B981'" [showLabel]="false"></app-progress-bar>
                    <div class="flex justify-between mt-0.5">
                      <span class="text-xs" style="color: var(--color-text-muted);">
                        {{ cat.regretCount }} of {{ cat.count }} rated purchases
                      </span>
                      <span class="text-xs" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-muted);">
                        {{ cat.regretted | currencyFormat }} regretted
                      </span>
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Expense Feed ── -->
        <div class="ft-card">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Last 90 Days</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                Rate Your Purchases
              </h3>
            </div>
            <!-- Filter Tabs -->
            <div class="flex gap-2 flex-wrap">
              @for (f of filterOptions; track f.value) {
                <button
                  class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all duration-150"
                  [style.background]="filter() === f.value ? '#FF5C5C' : 'var(--color-bg-secondary)'"
                  [style.color]="filter() === f.value ? '#fff' : 'var(--color-text-muted)'"
                  [style.borderColor]="filter() === f.value ? '#FF5C5C' : 'var(--color-border)'"
                  (click)="filter.set(f.value)">
                  {{ f.label }}
                </button>
              }
            </div>
          </div>

          @if (filteredExpenses().length === 0) {
            <div class="py-12 text-center">
              <div class="text-4xl mb-3">🎉</div>
              <p class="text-sm font-semibold" style="color: var(--color-text-muted);">
                @if (filter() === 'unrated') {
                  All expenses rated! You're done.
                } @else if (filter() === 'regretted') {
                  No regretted purchases in this view.
                } @else {
                  No expenses to show.
                }
              </p>
            </div>
          } @else {
            <div class="space-y-3">
              @for (exp of filteredExpenses(); track exp._id) {
                <div class="flex items-center gap-3 p-3 rounded-xl transition-all duration-200"
                  style="border: 1px solid var(--color-border); background: var(--color-bg-secondary);"
                  [style.borderColor]="ratings()[exp._id] === 'regret' ? 'rgba(255,92,92,0.3)' : ratings()[exp._id] === 'worth' ? 'rgba(16,185,129,0.3)' : 'var(--color-border)'"
                  [style.background]="ratings()[exp._id] === 'regret' ? 'rgba(255,92,92,0.04)' : ratings()[exp._id] === 'worth' ? 'rgba(16,185,129,0.04)' : 'var(--color-bg-secondary)'">

                  <!-- Category Icon -->
                  <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-lg"
                    [style.background]="(getCat(exp.categoryId)?.color ?? '#6B7280') + '20'">
                    {{ getCat(exp.categoryId)?.icon ?? '📦' }}
                  </div>

                  <!-- Info -->
                  <div class="flex-1 min-w-0">
                    <div class="font-semibold text-sm truncate" style="color: var(--color-text-primary);">{{ exp.title }}</div>
                    <div class="flex items-center gap-2 mt-0.5">
                      <span class="text-xs" style="color: var(--color-text-muted);">{{ getCat(exp.categoryId)?.name ?? 'Other' }}</span>
                      <span class="text-xs" style="color: var(--color-text-muted);">·</span>
                      <span class="text-xs" style="color: var(--color-text-muted);">{{ formatDate(exp.transactionDate) }}</span>
                    </div>
                  </div>

                  <!-- Amount -->
                  <div class="text-sm font-bold flex-shrink-0" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">
                    {{ exp.amount | currencyFormat }}
                  </div>

                  <!-- Rating Buttons -->
                  <div class="flex gap-1.5 flex-shrink-0">
                    <button
                      class="w-9 h-9 rounded-xl flex items-center justify-center text-base border transition-all duration-150"
                      [style.background]="ratings()[exp._id] === 'worth' ? 'rgba(16,185,129,0.15)' : 'transparent'"
                      [style.borderColor]="ratings()[exp._id] === 'worth' ? '#10B981' : 'var(--color-border)'"
                      [title]="'Worth it'"
                      (click)="rate(exp._id, 'worth')">
                      👍
                    </button>
                    <button
                      class="w-9 h-9 rounded-xl flex items-center justify-center text-base border transition-all duration-150"
                      [style.background]="ratings()[exp._id] === 'regret' ? 'rgba(255,92,92,0.15)' : 'transparent'"
                      [style.borderColor]="ratings()[exp._id] === 'regret' ? '#FF5C5C' : 'var(--color-border)'"
                      [title]="'Regret'"
                      (click)="rate(exp._id, 'regret')">
                      👎
                    </button>
                  </div>

                </div>
              }
            </div>
          }
        </div>

      }
    </div>
  `,
})
export class RegretComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly userState = inject(UserStateService);

  isLoading = signal(true);
  error = signal(false);
  expenses = signal<Expense[]>([]);
  ratings = signal<Record<string, Rating>>({});
  filter = signal<FilterMode>('all');

  readonly filterOptions: { value: FilterMode; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'rated', label: 'Rated' },
    { value: 'unrated', label: 'Unrated' },
    { value: 'regretted', label: 'Regretted' },
  ];

  ngOnInit(): void {
    this.userState.get<Record<string, Rating>>(REGRET_KEY).subscribe({
      next: r => { if (r) this.ratings.set(r); },
      error: () => { /* fresh user / offline — start unrated */ },
    });
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.error.set(false);

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 90);

    this.expenseService.getExpenses({
      limit: 300,
      startDate: startDate.toISOString().slice(0, 10),
      endDate: endDate.toISOString().slice(0, 10),
    }).subscribe({
      next: res => {
        this.expenses.set(res.items);
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.isLoading.set(false);
      },
    });
  }

  private persistRatings(): void {
    this.userState.save(REGRET_KEY, this.ratings()).subscribe({ error: () => { /* best-effort */ } });
  }

  rate(expenseId: string, value: Rating): void {
    const current = this.ratings();
    if (current[expenseId] === value) {
      // toggle off
      const updated = { ...current };
      delete updated[expenseId];
      this.ratings.set(updated);
    } else {
      this.ratings.set({ ...current, [expenseId]: value });
    }
    this.persistRatings();
  }

  getCat = getCategoryById;

  formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  }

  filteredExpenses = computed(() => {
    const all = this.expenses();
    const r = this.ratings();
    const f = this.filter();
    switch (f) {
      case 'rated':    return all.filter(e => r[e._id] !== undefined);
      case 'unrated':  return all.filter(e => r[e._id] === undefined);
      case 'regretted':return all.filter(e => r[e._id] === 'regret');
      default:         return all;
    }
  });

  ratedCount = computed(() => {
    const r = this.ratings();
    return this.expenses().filter(e => r[e._id] !== undefined).length;
  });

  ratedProgressPct = computed(() => {
    const total = this.expenses().length;
    return total > 0 ? Math.round((this.ratedCount() / total) * 100) : 0;
  });

  regrettedTotal = computed(() => {
    const r = this.ratings();
    return this.expenses()
      .filter(e => r[e._id] === 'regret')
      .reduce((sum, e) => sum + e.amount, 0);
  });

  worthTotal = computed(() => {
    const r = this.ratings();
    return this.expenses()
      .filter(e => r[e._id] === 'worth')
      .reduce((sum, e) => sum + e.amount, 0);
  });

  ratedTotal = computed(() => this.regrettedTotal() + this.worthTotal());

  regrettedPct = computed(() => {
    const total = this.ratedTotal();
    return total > 0 ? (this.regrettedTotal() / total) * 100 : 0;
  });

  worthPct = computed(() => {
    const total = this.ratedTotal();
    return total > 0 ? (this.worthTotal() / total) * 100 : 0;
  });

  categoryBreakdown = computed<CategoryRegret[]>(() => {
    const r = this.ratings();
    const map = new Map<string, CategoryRegret>();

    for (const exp of this.expenses()) {
      const rated = r[exp._id];
      if (!rated) continue; // only include rated
      const cat = getCategoryById(exp.categoryId);
      if (!cat) continue;

      if (!map.has(cat.id)) {
        map.set(cat.id, { id: cat.id, name: cat.name, icon: cat.icon, color: cat.color, total: 0, regretted: 0, regretPct: 0, count: 0, regretCount: 0 });
      }
      const entry = map.get(cat.id)!;
      entry.total += exp.amount;
      entry.count++;
      if (rated === 'regret') {
        entry.regretted += exp.amount;
        entry.regretCount++;
      }
    }

    return Array.from(map.values())
      .map(c => ({ ...c, regretPct: c.total > 0 ? (c.regretted / c.total) * 100 : 0 }))
      .filter(c => c.regretCount > 0)
      .sort((a, b) => b.regretPct - a.regretPct);
  });

  topRegretCategory = computed(() => {
    const breakdown = this.categoryBreakdown();
    return breakdown.length > 0 ? breakdown[0] : null;
  });
}

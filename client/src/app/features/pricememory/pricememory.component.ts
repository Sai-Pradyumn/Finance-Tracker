import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
} from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';

import { ExpenseService } from '../expenses/services/expense.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { Expense, getCategoryById } from '../../shared/types/index';

// ── Types ──
type Trend = 'up' | 'stable' | 'down';
type FilterTab = 'all' | 'up' | 'stable' | 'down';

interface PriceItem {
  title: string;
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  occurrences: { amount: number; date: string }[];
  firstPrice: number;
  latestPrice: number;
  changePercent: number;
  trend: Trend;
  totalSpend: number;
  lastDate: string;
  last6Bars: number[]; // last ≤6 occurrence amounts for mini-chart
}

// Compute % change between first-3-avg and last-3-avg
function computeTrend(amounts: number[]): { change: number; trend: Trend } {
  const first3 = amounts.slice(0, 3);
  const last3 = amounts.slice(-3);
  const firstAvg = first3.reduce((s, v) => s + v, 0) / first3.length;
  const lastAvg = last3.reduce((s, v) => s + v, 0) / last3.length;
  const change = firstAvg > 0 ? ((lastAvg - firstAvg) / firstAvg) * 100 : 0;
  let trend: Trend = 'stable';
  if (change > 5) trend = 'up';
  else if (change < -5) trend = 'down';
  return { change, trend };
}

@Component({
  selector: 'app-pricememory',
  standalone: true,
  imports: [DecimalPipe, DatePipe, CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Smart Insights</span>
          <h1 class="ft-page-title">Price Memory</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Track how prices of things you repeatedly buy have changed — your personal inflation rate.</p>
        </div>
      </div>

      @if (isLoading()) {
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          @for (i of [1,2,3]; track i) {
            <div class="ft-card"><div class="shimmer" style="height:80px; border-radius:8px;"></div></div>
          }
        </div>
        <div class="ft-card"><div class="shimmer" style="height:200px; border-radius:8px;"></div></div>
      } @else if (error()) {
        <div class="ft-card text-center">
          <div class="text-4xl mb-3">📊</div>
          <p style="color: var(--color-text-muted);" class="text-sm">Failed to load expense data.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      } @else if (priceItems().length === 0) {
        <div class="ft-card text-center">
          <div style="font-size:3rem; margin-bottom:12px;">🧠</div>
          <p style="font-family:'Syne',sans-serif; font-weight:700; font-size:1rem; color:var(--color-text-primary); margin-bottom:4px;">Not enough repeat purchases yet</p>
          <p class="text-sm" style="color: var(--color-text-muted);">Price Memory tracks items that appear 3+ times. Keep logging expenses and check back!</p>
        </div>
      } @else {

        <!-- ── Hero Stats ── -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div class="ft-card">
            <div style="font-size:1.5rem; margin-bottom:6px;">📈</div>
            <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Getting More Expensive</p>
            <p style="font-family:'JetBrains Mono',monospace; font-size:2rem; font-weight:800; color:#FF5C5C;">
              {{ risingCount() }}
            </p>
            <p class="text-xs" style="color: var(--color-text-muted);">items rising in price</p>
          </div>
          <div class="ft-card">
            <div style="font-size:1.5rem; margin-bottom:6px;">📉</div>
            <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Falling in Price</p>
            <p style="font-family:'JetBrains Mono',monospace; font-size:2rem; font-weight:800; color:#10B981;">
              {{ fallingCount() }}
            </p>
            <p class="text-xs" style="color: var(--color-text-muted);">items costing less</p>
          </div>
          <div class="ft-card">
            <div style="font-size:1.5rem; margin-bottom:6px;">🌡️</div>
            <p class="text-xs font-bold uppercase tracking-widest mb-1" style="color: var(--color-text-muted);">Your Personal Inflation</p>
            <p style="font-family:'JetBrains Mono',monospace; font-size:2rem; font-weight:800;"
              [style.color]="personalInflation() > 0 ? '#FF5C5C' : '#10B981'">
              {{ personalInflation() > 0 ? '+' : '' }}{{ personalInflation() | number:'1.1-1' }}%
            </p>
            <p class="text-xs" style="color: var(--color-text-muted);">weighted avg price change</p>
          </div>
        </div>

        <!-- ── Biggest Price Jumps ── -->
        @if (biggestJumps().length > 0) {
          <div class="ft-card">
            <h2 style="font-family:'Syne',sans-serif; font-weight:700; font-size:1.125rem; color:var(--color-text-primary); margin-bottom:12px;">
              🔥 Biggest Price Jumps
            </h2>
            <div style="display:flex; flex-direction:column; gap:10px;">
              @for (item of biggestJumps(); track item.title) {
                <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; border-radius:10px; background:var(--color-surface);">
                  <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-size:1.25rem;">{{ item.categoryIcon }}</span>
                    <div>
                      <p style="font-size:0.875rem; font-weight:600; color:var(--color-text-primary);">{{ item.title }}</p>
                      <p class="text-xs" style="color: var(--color-text-muted);">
                        {{ item.firstPrice | currencyFormat }} → {{ item.latestPrice | currencyFormat }}
                      </p>
                    </div>
                  </div>
                  <span class="badge" style="background:#FF5C5C22; color:#FF5C5C;">
                    +{{ item.changePercent | number:'1.1-1' }}%
                  </span>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Savings Opportunities ── -->
        @if (savingsOpportunities().length > 0) {
          <div class="ft-card">
            <h2 style="font-family:'Syne',sans-serif; font-weight:700; font-size:1.125rem; color:var(--color-text-primary); margin-bottom:4px;">
              💡 Savings Opportunities
            </h2>
            <p class="text-xs mb-3" style="color: var(--color-text-muted);">Items where recent prices exceed your historical baseline</p>
            <div style="display:flex; flex-direction:column; gap:10px;">
              @for (item of savingsOpportunities(); track item.title) {
                <div style="display:flex; align-items:center; justify-content:space-between; padding:10px 14px; border-radius:10px; background:var(--color-surface);">
                  <div>
                    <p style="font-size:0.875rem; font-weight:600; color:var(--color-text-primary);">{{ item.title }}</p>
                    <p class="text-xs" style="color: var(--color-text-muted);">
                      Avg was {{ item.firstPrice | currencyFormat }}, now {{ item.latestPrice | currencyFormat }}
                    </p>
                  </div>
                  <div style="text-align:right;">
                    <p style="font-family:'JetBrains Mono',monospace; font-size:0.875rem; font-weight:700; color:#F59E0B;">
                      +{{ (item.latestPrice - item.firstPrice) | currencyFormat }}/occurrence
                    </p>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Filter Tabs ── -->
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          @for (tab of filterTabs; track tab.value) {
            <button
              class="btn"
              [class.btn-primary]="activeFilter() === tab.value"
              [class.btn-ghost]="activeFilter() !== tab.value"
              style="padding:6px 14px; font-size:0.75rem;"
              (click)="setFilter(tab.value)">
              {{ tab.label }}
              <span class="badge ml-1" style="font-size:0.65rem; padding:1px 5px;">{{ tab.count() }}</span>
            </button>
          }
        </div>

        <!-- ── Price Item Cards ── -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          @for (item of filteredItems(); track item.title) {
            <div class="ft-card">
              <!-- Header -->
              <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <span style="font-size:1.25rem;">{{ item.categoryIcon }}</span>
                  <div>
                    <p style="font-size:0.9rem; font-weight:700; color:var(--color-text-primary); max-width:160px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                      {{ item.title }}
                    </p>
                    <span class="badge" style="font-size:0.65rem;"
                      [style.background]="item.categoryColor + '22'"
                      [style.color]="item.categoryColor">
                      {{ item.categoryName }}
                    </span>
                  </div>
                </div>
                <div style="text-align:right;">
                  <span
                    style="font-family:'JetBrains Mono',monospace; font-size:0.875rem; font-weight:800;"
                    [style.color]="item.trend === 'up' ? '#FF5C5C' : item.trend === 'down' ? '#10B981' : '#F59E0B'">
                    {{ item.trend === 'up' ? '+' : '' }}{{ item.changePercent | number:'1.1-1' }}%
                  </span>
                  <p class="text-xs" style="color: var(--color-text-muted);">
                    {{ item.trend === 'up' ? '📈' : item.trend === 'down' ? '📉' : '➡️' }}
                  </p>
                </div>
              </div>

              <!-- Mini bar chart (pure CSS) -->
              @if (item.last6Bars.length > 0) {
                <div style="display:flex; align-items:flex-end; gap:4px; height:40px; margin-bottom:10px;">
                  @for (bar of item.last6Bars; track $index) {
                    <div style="flex:1; border-radius:3px 3px 0 0; transition:height 0.3s ease; min-height:4px;"
                      [style.height.%]="getBarHeight(bar, item.last6Bars)"
                      [style.background]="$index === item.last6Bars.length - 1
                        ? (item.trend === 'up' ? '#FF5C5C' : item.trend === 'down' ? '#10B981' : '#6366F1')
                        : 'var(--color-border)'"
                    ></div>
                  }
                </div>
              }

              <!-- Price stats -->
              <div style="display:flex; justify-content:space-between; padding:8px 0; border-top:1px solid var(--color-border);">
                <div style="text-align:center;">
                  <p class="text-xs" style="color: var(--color-text-muted);">First seen</p>
                  <p style="font-family:'JetBrains Mono',monospace; font-size:0.75rem; font-weight:700; color:var(--color-text-primary);">
                    {{ item.firstPrice | currencyFormat }}
                  </p>
                </div>
                <div style="text-align:center; opacity:0.4; font-size:0.75rem; align-self:center;">→</div>
                <div style="text-align:center;">
                  <p class="text-xs" style="color: var(--color-text-muted);">Latest</p>
                  <p style="font-family:'JetBrains Mono',monospace; font-size:0.75rem; font-weight:700;"
                    [style.color]="item.trend === 'up' ? '#FF5C5C' : 'var(--color-text-primary)'">
                    {{ item.latestPrice | currencyFormat }}
                  </p>
                </div>
                <div style="text-align:center;">
                  <p class="text-xs" style="color: var(--color-text-muted);">Last bought</p>
                  <p style="font-size:0.75rem; font-weight:600; color:var(--color-text-secondary);">
                    {{ item.lastDate | date:'d MMM' }}
                  </p>
                </div>
                <div style="text-align:center;">
                  <p class="text-xs" style="color: var(--color-text-muted);">Times bought</p>
                  <p style="font-family:'JetBrains Mono',monospace; font-size:0.75rem; font-weight:700; color:var(--color-text-primary);">
                    {{ item.occurrences.length }}×
                  </p>
                </div>
              </div>
            </div>
          }
        </div>

      } <!-- /else -->

    </div>
  `,
})
export class PricememoryComponent implements OnInit, OnDestroy {
  private readonly expenseSvc = inject(ExpenseService);

  readonly isLoading = signal(true);
  readonly error = signal(false);
  readonly activeFilter = signal<FilterTab>('all');

  private rawItems = signal<PriceItem[]>([]);

  // ── Computed lists ──
  readonly priceItems = computed(() => this.rawItems());

  readonly risingCount = computed(() =>
    this.rawItems().filter(i => i.trend === 'up').length
  );
  readonly fallingCount = computed(() =>
    this.rawItems().filter(i => i.trend === 'down').length
  );

  readonly personalInflation = computed(() => {
    const items = this.rawItems();
    if (!items.length) return 0;
    const totalSpend = items.reduce((s, i) => s + i.totalSpend, 0);
    if (totalSpend === 0) return 0;
    const weighted = items.reduce(
      (s, i) => s + i.changePercent * (i.totalSpend / totalSpend),
      0
    );
    return weighted;
  });

  readonly biggestJumps = computed(() =>
    this.rawItems()
      .filter(i => i.trend === 'up')
      .sort((a, b) => b.changePercent - a.changePercent)
      .slice(0, 3)
  );

  readonly savingsOpportunities = computed(() =>
    this.rawItems()
      .filter(i => i.trend === 'up' && i.latestPrice > i.firstPrice)
      .sort((a, b) => (b.latestPrice - b.firstPrice) - (a.latestPrice - a.firstPrice))
      .slice(0, 4)
  );

  readonly filteredItems = computed(() => {
    const f = this.activeFilter();
    if (f === 'all') return this.rawItems();
    return this.rawItems().filter(i => i.trend === f);
  });

  readonly filterTabs: { value: FilterTab; label: string; count: () => number }[] = [
    { value: 'all',    label: 'All',          count: () => this.rawItems().length },
    { value: 'up',     label: 'Rising 📈',    count: () => this.risingCount() },
    { value: 'stable', label: 'Stable ➡️',   count: () => this.rawItems().filter(i => i.trend === 'stable').length },
    { value: 'down',   label: 'Falling 📉',  count: () => this.fallingCount() },
  ];

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {}

  load(): void {
    this.isLoading.set(true);
    this.error.set(false);

    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 12);

    this.expenseSvc
      .getExpenses({
        limit: 500,
        startDate: startDate.toISOString().split('T')[0],
        endDate: new Date().toISOString().split('T')[0],
      })
      .subscribe({
        next: ({ items }) => {
          this.rawItems.set(this.buildPriceItems(items));
          this.isLoading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.isLoading.set(false);
        },
      });
  }

  private buildPriceItems(expenses: Expense[]): PriceItem[] {
    // Group by title
    const grouped = new Map<string, Expense[]>();
    for (const exp of expenses) {
      const key = exp.title.trim().toLowerCase();
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(exp);
    }

    const result: PriceItem[] = [];

    for (const [, group] of grouped) {
      if (group.length < 3) continue;

      // Sort by date ascending
      const sorted = [...group].sort(
        (a, b) =>
          new Date(a.transactionDate).getTime() -
          new Date(b.transactionDate).getTime()
      );

      const amounts = sorted.map(e => e.amount);
      const { change, trend } = computeTrend(amounts);

      const cat = getCategoryById(sorted[0].categoryId);
      const totalSpend = amounts.reduce((s, v) => s + v, 0);

      result.push({
        title: sorted[0].title,
        categoryId: sorted[0].categoryId,
        categoryName: cat?.name ?? 'Other',
        categoryIcon: cat?.icon ?? '📦',
        categoryColor: cat?.color ?? '#6B7280',
        occurrences: sorted.map(e => ({
          amount: e.amount,
          date: e.transactionDate,
        })),
        firstPrice: amounts[0],
        latestPrice: amounts[amounts.length - 1],
        changePercent: change,
        trend,
        totalSpend,
        lastDate: sorted[sorted.length - 1].transactionDate,
        last6Bars: amounts.slice(-6),
      });
    }

    // Sort by total spend descending
    return result.sort((a, b) => b.totalSpend - a.totalSpend);
  }

  setFilter(f: FilterTab): void {
    this.activeFilter.set(f);
  }

  getBarHeight(val: number, bars: number[]): number {
    const max = Math.max(...bars);
    if (max === 0) return 10;
    return Math.max((val / max) * 100, 5);
  }
}

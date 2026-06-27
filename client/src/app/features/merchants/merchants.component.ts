import {
  Component, inject, signal, computed, OnInit, OnDestroy, AfterViewInit,
  ElementRef, ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { Observable, of } from 'rxjs';
import { Chart, registerables } from 'chart.js';
import { ExpenseService } from '../expenses/services/expense.service';
import { ToastService } from '../../core/services/toast.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { ThemeService } from '../../core/services/theme.service';
import { Expense, ListResult, getCategoryById } from '../../shared/types/index';
import { BannerHeroComponent } from '../../shared/components/banner-hero/banner-hero.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'date' };
const DRILL_SORTS = [{ value: 'date', label: 'Date' }, { value: 'amount', label: 'Amount' }];

Chart.register(...registerables);

interface MerchantStat {
  name: string;
  total: number;
  count: number;
  avgTransaction: number;
  lastSeen: string;
  categoryId: string;
  monthlyBreakdown: { month: string; amount: number }[];
  trend: 'up' | 'down' | 'stable';
}

@Component({
  selector: 'app-merchants',
  standalone: true,
  imports: [FormsModule, DecimalPipe, CurrencyFormatPipe, SkeletonComponent, BannerHeroComponent, ProgressBarComponent, ClickableDirective],
  styles: [`
    .ft-merchant-drill {
      width: 100%; margin-bottom: 1rem; padding: 0.6rem 0.75rem;
      border-radius: 0.75rem; border: 1px solid var(--color-border);
      background: var(--color-bg); color: var(--color-text-secondary);
      font-size: 0.8125rem; font-weight: 700; cursor: pointer;
      transition: border-color 150ms, color 150ms, transform 150ms cubic-bezier(0.34,1.56,0.64,1);
    }
    .ft-merchant-drill:hover { border-color: #FF5C5C; color: #FF5C5C; transform: translateY(-1px); }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ══ HEADER ══ -->
      <app-banner-hero
        gradient="coral"
        eyebrow="Intelligence"
        title="Merchant Intelligence"
        subtitle="Understand exactly where your money flows — merchant by merchant">
        <ng-container bannerRight>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            @for (p of periods; track p.value) {
              <button (click)="period.set(p.value); load()" class="bh-cta-pill"
                [style.background]="period() === p.value ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)'"
                [style.border]="period() === p.value ? '1px solid rgba(255,255,255,0.4)' : '1px solid rgba(255,255,255,0.15)'">
                {{ p.label }}
              </button>
            }
          </div>
        </ng-container>
      </app-banner-hero>

      <!-- ══ KPI CARDS ══ -->
      @if (isLoading()) {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          @for (i of [1,2,3,4]; track i) { <app-skeleton variant="card" /> }
        </div>
      } @else {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center text-xl" style="background:rgba(99,102,241,0.1);">🏪</div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:var(--color-text-primary);">{{ merchants().length }}</div>
              <div class="ft-page-eyebrow" style="margin-top:0.25rem;">Unique Merchants</div>
            </div>
          </div>
          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center text-xl" style="background:rgba(239,68,68,0.1);">💸</div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:#EF4444;">{{ grandTotal() | currencyFormat }}</div>
              <div class="ft-page-eyebrow" style="margin-top:0.25rem;">Total Spent</div>
            </div>
          </div>
          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center text-xl" style="background:rgba(245,158,11,0.1);">🔁</div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:var(--color-text-primary);">{{ grandTotal() > 0 && merchants().length > 0 ? (grandTotal() / merchants().length | currencyFormat) : '₹0' }}</div>
              <div class="ft-page-eyebrow" style="margin-top:0.25rem;">Avg per Merchant</div>
            </div>
          </div>
          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center text-xl" style="background:rgba(16,185,129,0.1);">🎯</div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:#10B981;">{{ top3Concentration() | number:'1.0-0' }}%</div>
              <div class="ft-page-eyebrow" style="margin-top:0.25rem;">Top 3 Concentration</div>
            </div>
          </div>
        </div>
      }

      <!-- ══ SEARCH + LIST ══ -->
      <div class="grid grid-cols-1 lg:grid-cols-5 gap-5">

        <!-- Merchant list — 3 cols -->
        <div class="lg:col-span-3 space-y-4">
          <!-- Search -->
          <div class="relative">
            <svg class="absolute left-3 top-1/2 -translate-y-1/2" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--color-text-muted);">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input [(ngModel)]="searchQuery" type="text" class="ft-input pl-10" placeholder="Search merchants…" />
          </div>

          @if (isLoading()) {
            @for (i of [1,2,3,4,5]; track i) { <div class="shimmer h-20 rounded-2xl"></div> }
          } @else if (filteredMerchants().length === 0) {
            <div class="ft-card flex flex-col items-center py-16 text-center">
              <div class="text-5xl mb-4">🏪</div>
              <p class="font-semibold" style="color:var(--color-text-secondary);">No merchant data yet</p>
              <p class="text-sm mt-1" style="color:var(--color-text-muted);">Add expenses with merchant names to see analytics</p>
            </div>
          } @else {
            <div class="space-y-2">
              @for (m of filteredMerchants(); track m.name; let rank = $index) {
                <div class="ft-card ft-card-lift cursor-pointer"
                  style="padding:1rem;"
                  ftClickable (click)="selectedMerchant.set(m)"
                  [attr.aria-label]="'View details for ' + m.name"
                  [attr.aria-pressed]="selectedMerchant()?.name === m.name"
                  [style.borderColor]="selectedMerchant()?.name === m.name ? '#FF5C5C' : ''"
                  [style.background]="selectedMerchant()?.name === m.name ? 'rgba(255,92,92,0.03)' : ''">

                  <div class="flex items-center gap-3">
                    <!-- Rank badge -->
                    <div class="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 font-black text-sm"
                      [style.background]="rank === 0 ? '#FF5C5C' : rank === 1 ? '#F59E0B' : rank === 2 ? '#6366F1' : 'var(--color-bg-secondary)'"
                      [style.color]="rank < 3 ? '#fff' : 'var(--color-text-muted)'">
                      {{ rank + 1 }}
                    </div>

                    <!-- Merchant icon -->
                    <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-base"
                      [style.background]="getCatColor(m.categoryId) + '18'">
                      {{ getCatIcon(m.categoryId) }}
                    </div>

                    <div class="flex-1 min-w-0">
                      <div class="flex items-center gap-2">
                        <span class="font-bold text-sm truncate" style="color:var(--color-text-primary);">{{ m.name }}</span>
                        <span class="text-sm">
                          @if (m.trend === 'up') { 📈 }
                          @else if (m.trend === 'down') { 📉 }
                          @else { ➡️ }
                        </span>
                      </div>
                      <div class="text-[11px]" style="color:var(--color-text-muted);">
                        {{ m.count }} transaction{{ m.count !== 1 ? 's' : '' }} · avg {{ m.avgTransaction | currencyFormat }}
                      </div>
                    </div>

                    <div class="text-right flex-shrink-0">
                      <div style="font-family:'JetBrains Mono',monospace;font-size:0.9375rem;font-weight:800;color:var(--color-text-primary);">
                        {{ m.total | currencyFormat }}
                      </div>
                      <div class="text-[11px]" style="color:var(--color-text-muted);">
                        {{ grandTotal() > 0 ? ((m.total / grandTotal()) * 100 | number:'1.0-0') : 0 }}% of total
                      </div>
                    </div>
                  </div>

                  <!-- Share bar -->
                  <app-progress-bar class="mt-2.5" [percentage]="grandTotal() > 0 ? (m.total / grandTotal()) * 100 : 0" [color]="rank === 0 ? '#FF5C5C' : rank === 1 ? '#F59E0B' : '#6366F1'" [showLabel]="false"></app-progress-bar>
                </div>
              }
            </div>
          }
        </div>

        <!-- Right panel — 2 cols -->
        <div class="lg:col-span-2 space-y-5">

          @if (selectedMerchant()) {
            <!-- Merchant detail -->
            <div class="ft-card">
              <div class="flex items-center gap-3 mb-4">
                <div class="w-12 h-12 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                  [style.background]="getCatColor(selectedMerchant()!.categoryId) + '18'">
                  {{ getCatIcon(selectedMerchant()!.categoryId) }}
                </div>
                <div>
                  <div class="ft-section-title">{{ selectedMerchant()!.name }}</div>
                  <div class="text-xs" style="color:var(--color-text-muted);">Last seen: {{ selectedMerchant()!.lastSeen }}</div>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2 mb-4">
                <div class="p-3 rounded-xl text-center" style="background:var(--color-bg);">
                  <div class="text-[10px] font-bold uppercase tracking-wider mb-1" style="color:var(--color-text-muted);">Total Spent</div>
                  <div style="font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:800;color:#FF5C5C;">{{ selectedMerchant()!.total | currencyFormat }}</div>
                </div>
                <div class="p-3 rounded-xl text-center" style="background:var(--color-bg);">
                  <div class="text-[10px] font-bold uppercase tracking-wider mb-1" style="color:var(--color-text-muted);">Transactions</div>
                  <div style="font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:800;color:var(--color-text-primary);">{{ selectedMerchant()!.count }}</div>
                </div>
                <div class="p-3 rounded-xl text-center" style="background:var(--color-bg);">
                  <div class="text-[10px] font-bold uppercase tracking-wider mb-1" style="color:var(--color-text-muted);">Avg Transaction</div>
                  <div style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:700;color:var(--color-text-primary);">{{ selectedMerchant()!.avgTransaction | currencyFormat }}</div>
                </div>
                <div class="p-3 rounded-xl text-center" style="background:var(--color-bg);">
                  <div class="text-[10px] font-bold uppercase tracking-wider mb-1" style="color:var(--color-text-muted);">Share of Spend</div>
                  <div style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:700;color:#6366F1;">{{ grandTotal() > 0 ? ((selectedMerchant()!.total / grandTotal()) * 100 | number:'1.1-1') : 0 }}%</div>
                </div>
              </div>

              <!-- Drill into this merchant's transactions -->
              <button type="button" class="ft-merchant-drill" (click)="openMerchantDrill(selectedMerchant()!)">
                View all {{ selectedMerchant()!.count }} transaction{{ selectedMerchant()!.count !== 1 ? 's' : '' }} →
              </button>

              <!-- Monthly breakdown mini-bars -->
              <div>
                <div class="text-xs font-bold mb-2" style="color:var(--color-text-secondary);">Monthly Trend</div>
                <div class="space-y-1.5">
                  @for (mb of selectedMerchant()!.monthlyBreakdown.slice(-6); track mb.month) {
                    @if (mb.amount > 0) {
                      <div class="flex items-center gap-2">
                        <span class="text-[11px] w-10 flex-shrink-0" style="color:var(--color-text-muted);">{{ mb.month }}</span>
                        <app-progress-bar class="flex-1" [percentage]="maxMonthAmount() > 0 ? (mb.amount / maxMonthAmount()) * 100 : 0" color="#FF5C5C" [showLabel]="false"></app-progress-bar>
                        <span class="text-[11px] font-semibold w-16 text-right" style="color:var(--color-text-primary);">{{ mb.amount | currencyFormat }}</span>
                      </div>
                    }
                  }
                </div>
              </div>
            </div>
          } @else {
            <div class="ft-card flex flex-col items-center justify-center py-12 text-center">
              <div class="text-5xl mb-4 animate-float">👆</div>
              <p class="text-sm font-semibold" style="color:var(--color-text-secondary);">Select a merchant</p>
              <p class="text-xs mt-1" style="color:var(--color-text-muted);">Click any merchant to see detailed analytics</p>
            </div>
          }

          <!-- Category breakdown -->
          <div class="ft-card">
            <div class="ft-section-head" style="margin-bottom:1rem;">
              <div class="ft-section-title">Top Categories</div>
            </div>
            @if (isLoading()) { <app-skeleton variant="text" [lines]="5" /> }
            @else {
              <div class="space-y-2">
                @for (cat of topCategories().slice(0, 5); track cat.categoryId) {
                  <div class="flex items-center gap-2">
                    <span class="text-sm w-6 text-center flex-shrink-0">{{ getCatIcon(cat.categoryId) }}</span>
                    <div class="flex-1 min-w-0">
                      <div class="flex justify-between mb-1">
                        <span class="text-xs font-semibold truncate" style="color:var(--color-text-secondary);">{{ cat.name }}</span>
                        <span class="text-xs font-bold ml-2 flex-shrink-0" style="color:var(--color-text-primary);">{{ cat.total | currencyFormat }}</span>
                      </div>
                      <app-progress-bar [percentage]="grandTotal() > 0 ? (cat.total / grandTotal()) * 100 : 0" [color]="getCatColor(cat.categoryId)" [showLabel]="false"></app-progress-bar>
                    </div>
                  </div>
                }
              </div>
            }
          </div>

        </div>
      </div>
    </div>
  `,
})
export class MerchantsComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly toast          = inject(ToastService);
  private readonly themeService   = inject(ThemeService);
  private readonly drill          = inject(DrillDownService);

  readonly isLoading       = signal(true);
  readonly period          = signal('3m');
  readonly searchQuery     = '';
  readonly selectedMerchant = signal<MerchantStat | null>(null);
  private rawMerchants     = signal<MerchantStat[]>([]);
  private rawExpenses      = signal<Expense[]>([]);

  readonly periods = [
    { value: '1m', label: '1 Month' },
    { value: '3m', label: '3 Months' },
    { value: '6m', label: '6 Months' },
    { value: '1y', label: '1 Year' },
  ];

  readonly merchants = computed(() => [...this.rawMerchants()].sort((a, b) => b.total - a.total));
  readonly filteredMerchants = computed(() => {
    const q = this.searchQuery.toLowerCase();
    return this.merchants().filter(m => !q || m.name.toLowerCase().includes(q));
  });

  readonly grandTotal = computed(() => this.merchants().reduce((s, m) => s + m.total, 0));
  readonly top3Concentration = computed(() => {
    const top3 = this.merchants().slice(0, 3).reduce((s, m) => s + m.total, 0);
    return this.grandTotal() > 0 ? (top3 / this.grandTotal()) * 100 : 0;
  });

  readonly topCategories = computed(() => {
    const map = new Map<string, { categoryId: string; name: string; total: number }>();
    for (const m of this.merchants()) {
      const catId = m.categoryId;
      const name  = getCategoryById(catId)?.name ?? catId;
      const entry = map.get(catId) ?? { categoryId: catId, name, total: 0 };
      entry.total += m.total;
      map.set(catId, entry);
    }
    return [...map.values()].sort((a, b) => b.total - a.total);
  });

  readonly maxMonthAmount = computed(() => {
    const m = this.selectedMerchant();
    if (!m) return 0;
    return Math.max(...m.monthlyBreakdown.map(b => b.amount), 1);
  });

  getCatColor(id: string): string { return getCategoryById(id)?.color ?? '#6B7280'; }
  getCatIcon(id: string):  string { return getCategoryById(id)?.icon  ?? '📦'; }

  // ── Drill-down: a merchant → exactly its transactions ───────────────────────
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name,
    glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });

  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }

  openMerchantDrill(m: MerchantStat): void {
    const rows = this.rawExpenses()
      .filter(e => (e.title?.trim() || 'Unknown') === m.name)
      .map(this.expenseRow);
    this.drill.open({
      title: `${m.name} · transactions`,
      subtitle: `${m.count} transaction${m.count !== 1 ? 's' : ''} in the selected window`,
      tone: 'coral',
      totalLabel: 'Total spent',
      hasPeriod: false,
      sorts: DRILL_SORTS,
      defaultSort: 'amount',
      fetch: this.inMemoryFetch(rows),
      fullView: { route: '/expenses', queryParams: { search: m.name } },
      emptyText: 'No transactions for this merchant',
    });
  }

  ngOnInit(): void { this.load(); }

  load(): void {
    this.isLoading.set(true);
    const months = this.period() === '1m' ? 1 : this.period() === '3m' ? 3 : this.period() === '6m' ? 6 : 12;
    const start = new Date();
    start.setMonth(start.getMonth() - months);
    const startDate = start.toISOString().split('T')[0];

    this.expenseService.getExpenses({ limit: 500, startDate }).subscribe({
      next: result => {
        this.rawExpenses.set(result.items);
        const map = new Map<string, MerchantStat>();
        const mnNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

        for (const exp of result.items) {
          const name = exp.title?.trim() || 'Unknown';
          const stat = map.get(name) ?? {
            name, total: 0, count: 0, avgTransaction: 0, lastSeen: '',
            categoryId: exp.categoryId ?? '',
            monthlyBreakdown: Array.from({ length: 12 }, (_, i) => ({ month: mnNames[i], amount: 0 })),
            trend: 'stable' as const,
          };
          stat.total += exp.amount;
          stat.count++;
          const d = new Date(exp.transactionDate);
          stat.monthlyBreakdown[d.getMonth()].amount += exp.amount;
          const expDate = exp.transactionDate;
          if (!stat.lastSeen || expDate > stat.lastSeen) stat.lastSeen = expDate;
          if (!stat.categoryId && exp.categoryId) stat.categoryId = exp.categoryId;
          map.set(name, stat);
        }

        const stats: MerchantStat[] = [];
        for (const stat of map.values()) {
          stat.avgTransaction = stat.count > 0 ? Math.round(stat.total / stat.count) : 0;
          stat.lastSeen = stat.lastSeen ? new Date(stat.lastSeen).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'N/A';

          // Trend: compare last 2 months
          const now = new Date();
          const thisMonth = stat.monthlyBreakdown[now.getMonth()].amount;
          const lastMonth = stat.monthlyBreakdown[(now.getMonth() + 11) % 12].amount;
          stat.trend = thisMonth > lastMonth * 1.1 ? 'up' : thisMonth < lastMonth * 0.9 ? 'down' : 'stable';

          stats.push(stat);
        }
        this.rawMerchants.set(stats);
        this.isLoading.set(false);
      },
      error: () => { this.isLoading.set(false); this.toast.error('Failed to load merchant data'); },
    });
  }
}

import {
  Component, inject, signal, computed, OnInit, OnDestroy, AfterViewInit,
  ElementRef, ViewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DecimalPipe, DatePipe } from '@angular/common';
import { Chart, registerables } from 'chart.js';
import { map } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { IncomeService } from '../income/services/income.service';
import { ToastService } from '../../core/services/toast.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { ThemeService } from '../../core/services/theme.service';
import { Expense, Income, getCategoryById } from '../../shared/types/index';
import { BannerHeroComponent } from '../../shared/components/banner-hero/banner-hero.component';

Chart.register(...registerables);

const TXN_SORTS = [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }];

interface DayForecast { label: string; date: Date; inflow: number; outflow: number; net: number; runningBalance: number; events: string[]; }

@Component({
  selector: 'app-cashflow',
  standalone: true,
  imports: [DecimalPipe, DatePipe, CurrencyFormatPipe, SkeletonComponent, BannerHeroComponent],
  styles: [`
    .ft-kpi-drill { cursor: pointer; border: 1px solid var(--color-border); transition: border-color 150ms, transform 150ms cubic-bezier(0.34,1.56,0.64,1), box-shadow 150ms; }
    .ft-kpi-drill:hover { border-color: #FF5C5C; transform: translateY(-2px); box-shadow: 0 10px 28px rgba(0,0,0,0.08); }
    .ft-kpi-drill:focus-visible { outline: 2px solid #FF5C5C; outline-offset: 2px; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ══ HEADER ══ -->
      <app-banner-hero
        gradient="coral"
        eyebrow="Intelligence"
        title="Cash Flow Forecast"
        subtitle="Predict your next 90 days based on income patterns & recurring costs">
        <ng-container bannerRight>
          <div style="display:flex;gap:0.5rem;">
            @for (h of horizons; track h.days) {
              <button (click)="horizon.set(h.days)" class="bh-cta-pill"
                [style.background]="horizon() === h.days ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)'"
                [style.border]="horizon() === h.days ? '1px solid rgba(255,255,255,0.4)' : '1px solid rgba(255,255,255,0.15)'">
                {{ h.label }}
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
          <button type="button" class="ft-card ft-kpi-drill" style="display:flex;flex-direction:column;gap:0.75rem;text-align:left;" (click)="openIncomeDrill()">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:rgba(16,185,129,0.1);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
              </div>
              <span class="badge badge-green">Inflow</span>
            </div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.25rem;font-weight:900;letter-spacing:-0.04em;color:#10B981;">{{ forecastedInflow() | currencyFormat }}</div>
              <span class="ft-page-eyebrow" style="color:var(--color-text-muted);margin-top:0.25rem;">Expected Income →</span>
            </div>
          </button>

          <button type="button" class="ft-card ft-kpi-drill" style="display:flex;flex-direction:column;gap:0.75rem;text-align:left;" (click)="openExpenseDrill()">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:rgba(239,68,68,0.1);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              </div>
              <span class="badge badge-red">Outflow</span>
            </div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.25rem;font-weight:900;letter-spacing:-0.04em;color:#EF4444;">{{ forecastedOutflow() | currencyFormat }}</div>
              <span class="ft-page-eyebrow" style="color:var(--color-text-muted);margin-top:0.25rem;">Expected Expenses →</span>
            </div>
          </button>

          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.75rem;">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center"
                [style.background]="forecastedNet() >= 0 ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)'">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                  [attr.stroke]="forecastedNet() >= 0 ? '#10B981' : '#EF4444'"
                  stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                </svg>
              </div>
              <span [class]="forecastedNet() >= 0 ? 'badge badge-green' : 'badge badge-red'">Net</span>
            </div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.25rem;font-weight:900;letter-spacing:-0.04em;" [style.color]="forecastedNet() >= 0 ? '#10B981' : '#EF4444'">
                {{ forecastedNet() | currencyFormat }}
              </div>
              <span class="ft-page-eyebrow" style="color:var(--color-text-muted);margin-top:0.25rem;">Projected Surplus</span>
            </div>
          </div>

          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.75rem;">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:rgba(99,102,241,0.1);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </div>
              <span class="badge badge-blue">Savings</span>
            </div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.25rem;font-weight:900;letter-spacing:-0.04em;color:var(--color-text-primary);">{{ forecastedSavingsRate() | number:'1.0-0' }}%</div>
              <span class="ft-page-eyebrow" style="color:var(--color-text-muted);margin-top:0.25rem;">Projected Savings Rate</span>
            </div>
          </div>
        </div>
      }

      <!-- ══ MAIN CHART ══ -->
      <div class="ft-card">
        <div class="ft-section-head">
          <div>
            <div class="ft-section-title">Cash Flow Waterfall</div>
            <div class="ft-section-sub">Running balance projection over the next {{ horizon() }} days</div>
          </div>
        </div>
        @if (isLoading()) {
          <app-skeleton variant="chart" />
        } @else {
          <canvas #cashflowChart height="160"></canvas>
        }
      </div>

      <!-- ══ WEEK-BY-WEEK BREAKDOWN ══ -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">

        <div class="ft-card">
          <div class="ft-section-head"><div><div class="ft-section-title">Weekly Breakdown</div></div></div>
          @if (isLoading()) { <app-skeleton variant="text" [lines]="6" /> }
          @else {
            <div class="space-y-2">
              @for (week of weeklyForecast(); track week.label) {
                <div class="p-3 rounded-xl" style="background:var(--color-bg);">
                  <div class="flex items-center justify-between mb-2">
                    <span class="text-xs font-bold" style="color:var(--color-text-secondary);">{{ week.label }}</span>
                    <span class="text-sm font-bold" [style.color]="week.net >= 0 ? '#10B981' : '#EF4444'">
                      {{ week.net >= 0 ? '+' : '' }}{{ week.net | currencyFormat }}
                    </span>
                  </div>
                  <div class="flex gap-3 text-xs" style="color:var(--color-text-muted);">
                    <span class="flex items-center gap-1">
                      <div class="w-2 h-2 rounded-full" style="background:#10B981;"></div>
                      In: {{ week.inflow | currencyFormat }}
                    </span>
                    <span class="flex items-center gap-1">
                      <div class="w-2 h-2 rounded-full" style="background:#EF4444;"></div>
                      Out: {{ week.outflow | currencyFormat }}
                    </span>
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <!-- Upcoming Events -->
        <div class="ft-card">
          <div class="ft-section-head"><div><div class="ft-section-title">Upcoming Financial Events</div></div></div>
          @if (isLoading()) { <app-skeleton variant="text" [lines]="6" /> }
          @else if (upcomingEvents().length === 0) {
            <div class="text-center py-8 text-3xl">📅</div>
          } @else {
            <div class="space-y-2">
              @for (ev of upcomingEvents().slice(0, 8); track ev.date.toISOString() + ev.label) {
                <div class="flex items-center justify-between py-2 px-3 rounded-xl" style="background:var(--color-bg);">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-sm"
                      [style.background]="ev.type === 'income' ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.12)'">
                      {{ ev.type === 'income' ? '💰' : '📤' }}
                    </div>
                    <div class="min-w-0">
                      <div class="text-xs font-semibold truncate" style="color:var(--color-text-primary);">{{ ev.label }}</div>
                      <div class="text-[11px]" style="color:var(--color-text-muted);">{{ ev.date | date:'d MMM' }}</div>
                    </div>
                  </div>
                  <span style="font-family:'JetBrains Mono',monospace;font-size:0.8125rem;font-weight:700;"
                    [style.color]="ev.type === 'income' ? '#10B981' : '#EF4444'">
                    {{ ev.type === 'income' ? '+' : '-' }}{{ ev.amount | currencyFormat }}
                  </span>
                </div>
              }
            </div>
          }
        </div>
      </div>

      <!-- ══ INSIGHT BANNER ══ -->
      @if (!isLoading()) {
        <div class="ft-card" [style.background]="forecastedNet() >= 0 ? 'linear-gradient(135deg,rgba(16,185,129,0.07),rgba(5,150,105,0.04))' : 'linear-gradient(135deg,rgba(239,68,68,0.07),rgba(220,38,38,0.04))'"
          [style.borderColor]="forecastedNet() >= 0 ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)'">
          <div class="flex items-start gap-4">
            <div class="text-2xl flex-shrink-0">{{ forecastedNet() >= 0 ? '📈' : '⚠️' }}</div>
            <div>
              <h3 class="text-sm font-bold mb-1" style="color:var(--color-text-primary);">{{ insightTitle() }}</h3>
              <p class="text-xs leading-relaxed" style="color:var(--color-text-muted);">{{ insightBody() }}</p>
            </div>
          </div>
        </div>
      }

    </div>
  `,
})
export class CashflowComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('cashflowChart') chartRef!: ElementRef<HTMLCanvasElement>;

  private readonly analytics    = inject(AnalyticsService);
  private readonly themeService = inject(ThemeService);
  private readonly toast        = inject(ToastService);
  private readonly expenseService = inject(ExpenseService);
  private readonly incomeService  = inject(IncomeService);
  private readonly drill          = inject(DrillDownService);

  readonly isLoading  = signal(true);
  readonly horizon    = signal(30);
  readonly horizons   = [{ days: 30, label: '30 Days' }, { days: 60, label: '60 Days' }, { days: 90, label: '90 Days' }];

  private monthlyIncome   = 0;
  private monthlyExpenses = 0;
  private subscriptions: any[] = [];

  private chartInstance: Chart | null = null;

  readonly forecastDays = computed(() => this.buildForecast(this.horizon()));

  readonly forecastedInflow  = computed(() => this.forecastDays().reduce((s, d) => s + d.inflow, 0));
  readonly forecastedOutflow = computed(() => this.forecastDays().reduce((s, d) => s + d.outflow, 0));
  readonly forecastedNet     = computed(() => this.forecastedInflow() - this.forecastedOutflow());
  readonly forecastedSavingsRate = computed(() => {
    const inf = this.forecastedInflow();
    return inf > 0 ? ((this.forecastedNet() / inf) * 100) : 0;
  });

  readonly weeklyForecast = computed(() => {
    const days = this.forecastDays();
    const weeks: { label: string; inflow: number; outflow: number; net: number }[] = [];
    for (let i = 0; i < days.length; i += 7) {
      const slice = days.slice(i, i + 7);
      const inflow  = slice.reduce((s, d) => s + d.inflow,  0);
      const outflow = slice.reduce((s, d) => s + d.outflow, 0);
      weeks.push({ label: `Week ${Math.floor(i / 7) + 1} (${slice[0].label})`, inflow, outflow, net: inflow - outflow });
    }
    return weeks;
  });

  readonly upcomingEvents = computed(() => {
    const evs: { date: Date; label: string; amount: number; type: 'income' | 'expense' }[] = [];
    const today = new Date();
    const end = new Date(); end.setDate(end.getDate() + this.horizon());
    const dailyExpense = this.monthlyExpenses / 30;

    // Salary on 1st
    const salaryDate = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    if (salaryDate <= end) evs.push({ date: salaryDate, label: 'Salary Credit', amount: this.monthlyIncome, type: 'income' });

    // Subscriptions
    for (const sub of this.subscriptions) {
      const d = new Date(sub.nextRenewalDate ?? sub.renewalDate ?? sub.nextBillingDate);
      if (d >= today && d <= end) evs.push({ date: d, label: sub.name, amount: sub.amount, type: 'expense' });
    }

    return evs.sort((a, b) => a.date.getTime() - b.date.getTime());
  });

  insightTitle(): string {
    const net = this.forecastedNet();
    const rate = this.forecastedSavingsRate();
    if (net >= 0 && rate >= 20) return 'Strong cash position ahead';
    if (net >= 0 && rate < 20) return 'Positive but slim surplus';
    return 'Cash flow pressure expected';
  }

  insightBody(): string {
    const net = this.forecastedNet();
    const rate = this.forecastedSavingsRate();
    const h = this.horizon();
    if (net >= 0 && rate >= 20) return `Over the next ${h} days you're projected to save ${rate.toFixed(0)}% of income. This is a great window to top up your investments or emergency fund.`;
    if (net >= 0 && rate < 20) return `You'll have a small surplus of ₹${Math.round(net).toLocaleString('en-IN')} over ${h} days. Consider cutting discretionary spend to build a bigger buffer.`;
    return `Expenses are projected to exceed income by ₹${Math.abs(Math.round(net)).toLocaleString('en-IN')} over ${h} days. Review upcoming subscriptions and recurring costs.`;
  }

  // ── Drill-down: the forecast's inflow/outflow → the real records driving it ──
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name, glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });
  private incomeRow = (i: Income): DrillRow => ({
    _id: i._id, title: i.title, amount: i.amount, date: i.transactionDate, subtitle: i.source, glyph: '💰', tone: '#10B981',
  });

  private fetchExpenses = (params: Record<string, string | number | boolean | undefined>) =>
    this.expenseService.list(params).pipe(map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary })));
  private fetchIncome = (params: Record<string, string | number | boolean | undefined>) =>
    this.incomeService.list(params).pipe(map(res => ({ items: res.items.map(this.incomeRow), pagination: res.pagination, summary: res.summary })));

  /** trailing 30 days — the actuals that set the daily inflow/outflow baseline */
  private trailingRange(): { startDate: string; endDate: string } {
    const end = new Date();
    const start = new Date(); start.setDate(start.getDate() - 30);
    return { startDate: start.toISOString(), endDate: end.toISOString() };
  }

  openExpenseDrill(): void {
    const { startDate, endDate } = this.trailingRange();
    this.drill.open({
      title: 'Recent expenses', subtitle: 'Last 30 days — these set your projected daily outflow',
      tone: 'coral', totalLabel: 'Spent', hasPeriod: true, initialParams: { startDate, endDate },
      sorts: TXN_SORTS, defaultSort: 'transactionDate', fetch: this.fetchExpenses,
      fullView: { route: '/expenses' }, emptyText: 'No recent expenses',
    });
  }

  openIncomeDrill(): void {
    const { startDate, endDate } = this.trailingRange();
    this.drill.open({
      title: 'Recent income', subtitle: 'Last 30 days — these set your projected daily inflow',
      tone: 'teal', totalLabel: 'Received', hasPeriod: true, initialParams: { startDate, endDate },
      sorts: TXN_SORTS, defaultSort: 'transactionDate', fetch: this.fetchIncome,
      fullView: { route: '/income' }, emptyText: 'No recent income',
    });
  }

  ngOnInit(): void {
    this.analytics.getDashboard().subscribe({
      next: data => {
        this.monthlyIncome   = (data as any).monthlyIncome   ?? 0;
        this.monthlyExpenses = (data as any).monthlyExpenses ?? 0;
        this.subscriptions   = (data as any).upcomingSubscriptions ?? [];
        this.isLoading.set(false);
        setTimeout(() => this.renderChart(), 60);
      },
      error: () => { this.isLoading.set(false); this.toast.error('Failed to load forecast data'); },
    });
  }

  ngAfterViewInit(): void {}
  ngOnDestroy(): void { this.chartInstance?.destroy(); }

  private buildForecast(days: number): DayForecast[] {
    const dailyIncome  = this.monthlyIncome   / 30;
    const dailyExpense = this.monthlyExpenses / 30;
    const result: DayForecast[] = [];
    let balance = 0;
    const today = new Date();

    for (let i = 0; i < days; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      const dayOfMonth = date.getDate();
      const events: string[] = [];
      let inflow = dailyIncome;
      let outflow = dailyExpense;

      // Salary on 1st
      if (dayOfMonth === 1) { inflow += this.monthlyIncome; events.push('💰 Salary'); }

      // Subscription renewals
      for (const sub of this.subscriptions) {
        const rd = new Date(sub.nextRenewalDate ?? sub.renewalDate ?? sub.nextBillingDate ?? '');
        if (!isNaN(rd.getTime()) && rd.getDate() === dayOfMonth && rd.getMonth() === date.getMonth()) {
          outflow += sub.amount;
          events.push(`📱 ${sub.name}`);
        }
      }

      balance += inflow - outflow;
      const label = i === 0 ? 'Today' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      result.push({ label, date, inflow, outflow, net: inflow - outflow, runningBalance: balance, events });
    }
    return result;
  }

  private renderChart(): void {
    const canvas = this.chartRef?.nativeElement;
    if (!canvas) return;
    const days = this.forecastDays();
    const step = this.horizon() <= 30 ? 1 : this.horizon() <= 60 ? 2 : 3;
    const filtered = days.filter((_, i) => i % step === 0);
    this.chartInstance?.destroy();
    const gridColor = this.themeService.isDark() ? 'rgba(148,163,184,0.1)' : '#f1f5f9';
    const textColor = this.themeService.isDark() ? '#64748b' : '#94a3b8';
    this.chartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: filtered.map(d => d.label),
        datasets: [
          {
            label: 'Running Balance',
            data: filtered.map(d => d.runningBalance),
            borderColor: '#FF5C5C', backgroundColor: 'rgba(255,92,92,0.07)',
            borderWidth: 2.5, fill: true, tension: 0.4, pointRadius: 0, pointHoverRadius: 5,
          },
          {
            label: 'Daily Inflow',
            data: filtered.map(d => d.inflow),
            borderColor: '#10B981', backgroundColor: 'transparent',
            borderWidth: 1.5, borderDash: [5, 4], tension: 0.3, pointRadius: 0,
          },
          {
            label: 'Daily Outflow',
            data: filtered.map(d => d.outflow),
            borderColor: '#EF4444', backgroundColor: 'transparent',
            borderWidth: 1.5, borderDash: [5, 4], tension: 0.3, pointRadius: 0,
          },
        ],
      },
      options: {
        responsive: true, animation: { duration: 700 },
        interaction: { intersect: false, mode: 'index' },
        scales: {
          y: { grid: { color: gridColor }, border: { display: false }, ticks: { color: textColor, font: { size: 11, family: 'Inter' }, callback: v => '₹' + Number(v).toLocaleString('en-IN') } },
          x: { grid: { display: false }, border: { display: false }, ticks: { color: textColor, font: { size: 10, family: 'Inter' }, maxRotation: 0 } },
        },
        plugins: {
          legend: { display: true, labels: { color: textColor, font: { size: 11 }, boxWidth: 12, padding: 16 } },
          tooltip: { backgroundColor: 'rgba(15,23,42,0.9)', padding: 10, cornerRadius: 10 },
        },
      },
    });
  }
}

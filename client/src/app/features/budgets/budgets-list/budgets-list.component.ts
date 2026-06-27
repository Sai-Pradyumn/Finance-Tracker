import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { NgStyle, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { BudgetService } from '../services/budget.service';
import { ExpenseService } from '../../expenses/services/expense.service';
import { ToastService } from '../../../core/services/toast.service';
import { DrillDownService, DrillRow } from '../../../core/services/drill-down.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { MonthYearPickerComponent } from '../../../shared/components/month-year-picker/month-year-picker.component';
import { SelectDropdownComponent, SelectOption } from '../../../shared/components/select-dropdown/select-dropdown.component';
import { SearchInputComponent } from '../../../shared/components/search-input/search-input.component';
import { TooltipDirective } from '../../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../../shared/directives/clickable.directive';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { BannerHeroComponent, BannerKpi } from '../../../shared/components/banner-hero/banner-hero.component';
import { BudgetStatus, ConfirmDialogConfig, Expense, getCategoryById } from '../../../shared/types/index';

const ACCENT = '#10B981';

@Component({
  selector: 'app-budgets-list',
  standalone: true,
  imports: [
    NgStyle, DecimalPipe, FormsModule,
    SkeletonComponent, ConfirmDialogComponent,
    MonthYearPickerComponent, SelectDropdownComponent, SearchInputComponent, TooltipDirective, ClickableDirective,
    CurrencyFormatPipe, BannerHeroComponent,
  ],
  providers: [CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ══ HERO BANNER ══ -->
      <app-banner-hero
        gradient="green"
        eyebrow="Plan & Grow · Budgets"
        title="Budget Control"
        subtitle="Stay within limits and track every rupee you allocate"
        [kpis]="bannerKpis()">
        <button bannerRight class="bh-cta-pill" (click)="navigateToAdd()">
          <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Set Budget
        </button>
      </app-banner-hero>

      <!-- Month / Year Selector -->
      <app-month-year-picker
        [month]="selectedMonth"
        [year]="selectedYear"
        label="Viewing:"
        (monthChange)="selectedMonth = $event"
        (yearChange)="selectedYear = $event"
        (changed)="loadBudgets()"
      >
        <span class="picker-badge">
          {{ budgets().length }} budget{{ budgets().length === 1 ? '' : 's' }} set
        </span>
      </app-month-year-picker>

      <!-- ══ CONTROLS BAR ══ -->
      @if (!isLoading() && budgets().length > 0) {
        <div class="bg-controls">
          <div class="bg-controls-search">
            <app-search-input
              [accent]="accent"
              placeholder="Search categories…"
              [ngModel]="search()"
              (searched)="search.set($event)" />
          </div>
          <div class="bg-controls-right">
            <div class="bg-control-field">
              <app-select-dropdown
                [options]="statusOptions"
                [accent]="accent"
                placeholder="All statuses"
                [ngModel]="statusFilter()"
                (changed)="statusFilter.set($event)" />
            </div>
            <div class="bg-control-field">
              <app-select-dropdown
                [options]="sortOptions"
                [accent]="accent"
                [allowEmpty]="false"
                [ngModel]="sortBy()"
                (changed)="sortBy.set($event)" />
            </div>
            <button class="bg-order-btn" [ftTip]="sortOrder() === 'desc' ? 'High → Low' : 'Low → High'"
              (click)="toggleSortOrder()" aria-label="Toggle sort direction">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
                stroke-linecap="round" stroke-linejoin="round"
                [style.transform]="sortOrder() === 'asc' ? 'rotate(180deg)' : 'rotate(0deg)'"
                style="transition:transform 0.25s cubic-bezier(0.34,1.56,0.64,1);">
                <line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Active filter chips -->
        @if (search() || statusFilter()) {
          <div class="bg-chips">
            @if (search()) {
              <button class="bg-chip" (click)="search.set('')">
                <span>“{{ search() }}”</span>
                <span class="bg-chip-x">×</span>
              </button>
            }
            @if (statusFilter(); as st) {
              <button class="bg-chip" (click)="statusFilter.set('')">
                <span>{{ statusLabel(st) }}</span>
                <span class="bg-chip-x">×</span>
              </button>
            }
            <button class="bg-chip-clear" (click)="clearFilters()">Clear all</button>
            <span class="bg-chip-count">{{ viewBudgets().length }} of {{ budgets().length }}</span>
          </div>
        }
      }

      <!-- Budget Cards Grid -->
      @if (isLoading()) {
        <div class="budget-grid">
          @for (i of [1,2,3,4,5,6]; track i) {
            <div class="ft-card" style="padding:1.125rem;">
              <app-skeleton variant="text" [lines]="3" />
            </div>
          }
        </div>
      } @else if (budgets().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">🎯</div>
            <p class="ft-empty-title">No budgets yet</p>
            <p class="ft-empty-sub">Set spending limits to take control of your finances</p>
            <button class="btn-coral" (click)="navigateToAdd()" style="margin-top: 0.5rem;">Create Your First Budget</button>
          </div>
        </div>
      } @else if (viewBudgets().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">🔍</div>
            <p class="ft-empty-title">No budgets match your filters</p>
            <p class="ft-empty-sub">Try a different search or status</p>
            <button class="btn-coral" (click)="clearFilters()" style="margin-top: 0.5rem;">Clear filters</button>
          </div>
        </div>
      } @else {
        <div class="budget-grid">
          @for (budget of viewBudgets(); track budget._id) {
            <div class="budget-card" ftClickable
              [attr.aria-label]="'View spending for ' + getCategoryName(budget.categoryId)"
              [class.budget-card--over]="budget.isOverBudget"
              [class.budget-card--warn]="!budget.isOverBudget && budget.utilization > 80"
              (click)="openBudgetDrill(budget)">

              <!-- Color accent bar -->
              <div class="budget-card__bar"
                [style.background]="budget.isOverBudget ? '#EF4444' : budget.utilization > 80 ? '#F59E0B' : '#10B981'">
              </div>

              <div class="budget-card__inner">
                <!-- Header -->
                <div class="budget-card__head">
                  <div class="budget-cat-wrap">
                    <div class="budget-cat-icon" [style.background]="getCategoryColor(budget.categoryId) + '20'">
                      {{ getCategoryIcon(budget.categoryId) }}
                    </div>
                    <div>
                      <p class="budget-cat-period">{{ budget.period }}</p>
                      <p class="budget-cat-name">{{ getCategoryName(budget.categoryId) }}</p>
                    </div>
                  </div>
                  <div class="budget-card__actions">
                    <button (click)="$event.stopPropagation(); navigateToEdit(budget._id)" class="budget-action-btn" ftTip="Edit">✏️</button>
                    <button (click)="$event.stopPropagation(); confirmDelete(budget._id)" class="budget-action-btn" ftTip="Delete">🗑</button>
                  </div>
                </div>

                <!-- Amounts -->
                <div class="budget-amounts">
                  <span class="budget-spent">{{ budget.spentAmount | currencyFormat }}</span>
                  <span class="budget-of">of {{ budget.amount | currencyFormat }}</span>
                </div>

                <!-- Progress track -->
                <div class="budget-track">
                  <div class="budget-track-fill"
                    [style.width]="(budget.utilization > 100 ? 100 : budget.utilization) + '%'"
                    [style.background]="budget.isOverBudget ? 'linear-gradient(90deg,#EF4444,#DC2626)' : budget.utilization > 80 ? 'linear-gradient(90deg,#F59E0B,#D97706)' : 'linear-gradient(90deg,#10B981,#059669)'">
                    <div class="budget-track-glow"></div>
                  </div>
                </div>

                <!-- Footer -->
                <div class="budget-card__foot">
                  <span class="budget-pct"
                    [style.color]="budget.isOverBudget ? '#EF4444' : budget.utilization > 80 ? '#F59E0B' : '#10B981'">
                    {{ budget.utilization | number:'1.0-0' }}% used
                  </span>
                  @if (budget.isOverBudget) {
                    <span class="budget-badge budget-badge--red">Over budget</span>
                  } @else if (budget.utilization > 80) {
                    <span class="budget-badge budget-badge--yellow">Near limit</span>
                  } @else {
                    <span class="budget-badge budget-badge--green">On track</span>
                  }
                </div>

                <!-- Remaining + drill hint -->
                <div class="budget-card__meta">
                  <span class="budget-remaining">
                    {{ budget.isOverBudget ? 'Over by ' : '' }}{{ budget.isOverBudget ? ((budget.spentAmount - budget.amount) | currencyFormat) : ((budget.remainingAmount) | currencyFormat) + ' left' }}
                  </span>
                  <span class="budget-drill-hint">View expenses →</span>
                </div>

                <!-- Alert threshold -->
                @if (!budget.isOverBudget && budget.alertThreshold && budget.utilization >= budget.alertThreshold) {
                  <div class="budget-alert">
                    ⚠ Approaching limit ({{ budget.alertThreshold }}%)
                  </div>
                }
              </div>
            </div>
          }
        </div>
      }

    </div>

    @if (showDeleteConfirm()) {
      <app-confirm-dialog
        [config]="deleteConfig"
        (confirmed)="deleteBudget()"
        (cancelled)="showDeleteConfirm.set(false)"
      />
    }

    <style>
      .picker-badge {
        margin-left: auto;
        display: inline-flex;
        align-items: center;
        padding: 0.25rem 0.75rem;
        border-radius: 9999px;
        background: var(--color-bg-secondary);
        border: 1px solid var(--color-border);
        font-size: 0.8125rem;
        color: var(--color-text-secondary);
      }

      /* ══ CONTROLS ══ */
      .bg-controls {
        display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;
      }
      .bg-controls-search { flex: 1; min-width: 220px; }
      .bg-controls-right { display: flex; align-items: center; gap: 0.625rem; }
      .bg-control-field { width: 165px; }
      .bg-order-btn {
        width: 42px; height: 42px; flex-shrink: 0;
        border-radius: 0.875rem;
        display: flex; align-items: center; justify-content: center;
        border: 1.5px solid color-mix(in srgb, ${ACCENT} 18%, transparent);
        background: var(--color-surface);
        color: ${ACCENT};
        cursor: pointer;
        transition: border-color 0.2s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s ease;
      }
      .bg-order-btn:hover {
        border-color: color-mix(in srgb, ${ACCENT} 40%, transparent);
        transform: translateY(-1px);
        box-shadow: 0 4px 16px color-mix(in srgb, ${ACCENT} 14%, transparent);
      }
      @media (max-width: 640px) {
        .bg-controls-right { width: 100%; }
        .bg-control-field { flex: 1; width: auto; }
      }

      /* ══ CHIPS ══ */
      .bg-chips { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
      .bg-chip {
        display: inline-flex; align-items: center; gap: 0.4rem;
        padding: 0.3rem 0.7rem; border-radius: 9999px;
        background: color-mix(in srgb, ${ACCENT} 10%, transparent);
        border: 1px solid color-mix(in srgb, ${ACCENT} 28%, transparent);
        color: ${ACCENT}; font-size: 0.78rem; font-weight: 600; cursor: pointer;
        transition: background 0.15s ease, transform 0.15s ease;
      }
      .bg-chip:hover { background: color-mix(in srgb, ${ACCENT} 18%, transparent); transform: translateY(-1px); }
      .bg-chip-x { font-size: 0.95rem; line-height: 1; opacity: 0.8; }
      .bg-chip-clear {
        font-size: 0.78rem; font-weight: 600; color: var(--color-text-muted);
        background: none; border: none; cursor: pointer; padding: 0.3rem 0.4rem;
      }
      .bg-chip-clear:hover { color: var(--color-text-primary); }
      .bg-chip-count { margin-left: auto; font-size: 0.78rem; color: var(--color-text-muted); }

      /* ══ BUDGET GRID ══ */
      .budget-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 1rem;
      }

      .budget-card {
        position: relative;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: 1rem;
        overflow: hidden;
        cursor: pointer;
        text-align: left;
        transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1),
                    box-shadow 0.25s ease,
                    border-color 0.25s ease;
      }
      .budget-card:hover {
        transform: translateY(-3px);
        box-shadow: 0 12px 40px rgba(0,0,0,0.18);
        border-color: rgba(16,185,129,0.25);
      }
      .budget-card:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
      .budget-card--over:hover { border-color: rgba(239,68,68,0.3) !important; box-shadow: 0 12px 40px rgba(239,68,68,0.1) !important; }
      .budget-card--warn:hover { border-color: rgba(245,158,11,0.3) !important; box-shadow: 0 12px 40px rgba(245,158,11,0.1) !important; }

      .budget-card__bar {
        position: absolute;
        left: 0; top: 0; bottom: 0;
        width: 4px;
        border-radius: 4px 0 0 4px;
        transition: width 0.25s cubic-bezier(0.34,1.56,0.64,1);
      }
      .budget-card:hover .budget-card__bar { width: 6px; }

      .budget-card__inner {
        padding: 1.125rem 1.125rem 1.125rem 1.375rem;
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }

      .budget-card__head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 0.75rem;
      }
      .budget-cat-wrap {
        display: flex;
        align-items: center;
        gap: 0.625rem;
        flex: 1;
        min-width: 0;
      }
      .budget-cat-icon {
        width: 36px; height: 36px;
        border-radius: 10px;
        display: flex; align-items: center; justify-content: center;
        font-size: 1.25rem;
        flex-shrink: 0;
        transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1);
      }
      .budget-card:hover .budget-cat-icon { transform: scale(1.1) rotate(-4deg); }
      .budget-cat-period {
        font-size: 0.625rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--color-text-muted);
        margin-bottom: 2px;
      }
      .budget-cat-name {
        font-size: 0.9375rem;
        font-weight: 600;
        color: var(--color-text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .budget-card__actions {
        display: flex;
        align-items: center;
        gap: 4px;
        opacity: 0;
        transform: translateX(6px);
        transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.34,1.56,0.64,1);
      }
      .budget-card:hover .budget-card__actions,
      .budget-card:focus-within .budget-card__actions { opacity: 1; transform: translateX(0); }

      .budget-action-btn {
        width: 28px; height: 28px;
        border-radius: 8px;
        display: flex; align-items: center; justify-content: center;
        background: var(--color-surface-raised);
        border: 1px solid var(--color-border);
        cursor: pointer;
        font-size: 0.875rem;
        transition: background 0.15s, transform 0.18s cubic-bezier(0.34,1.56,0.64,1);
      }
      .budget-action-btn:hover { background: var(--color-surface); transform: scale(1.15); }

      .budget-amounts {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
      }
      .budget-spent {
        font-family: 'JetBrains Mono', monospace;
        font-size: 1.375rem;
        font-weight: 900;
        letter-spacing: -0.04em;
        color: var(--color-text-primary);
      }
      .budget-of {
        font-size: 0.8125rem;
        color: var(--color-text-muted);
      }

      .budget-track {
        height: 4px;
        background: var(--color-border);
        border-radius: 999px;
        overflow: hidden;
        transition: height 0.25s cubic-bezier(0.34,1.56,0.64,1);
      }
      .budget-card:hover .budget-track { height: 6px; }
      .budget-track-fill {
        height: 100%;
        border-radius: 999px;
        position: relative;
        transition: width 0.6s cubic-bezier(0.34,1.56,0.64,1);
      }
      .budget-track-glow {
        position: absolute;
        right: 0; top: 50%;
        transform: translateY(-50%);
        width: 8px; height: 8px;
        border-radius: 50%;
        background: rgba(255,255,255,0.8);
        filter: blur(2px);
        opacity: 0;
        transition: opacity 0.25s;
      }
      .budget-card:hover .budget-track-glow { opacity: 1; }

      .budget-card__foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .budget-pct {
        font-size: 0.75rem;
        font-weight: 700;
      }

      .budget-badge {
        font-size: 0.6875rem;
        font-weight: 700;
        padding: 2px 10px;
        border-radius: 999px;
      }
      .budget-badge--green { background: rgba(16,185,129,0.12); color: #10B981; border: 1px solid rgba(16,185,129,0.25); }
      .budget-badge--yellow { background: rgba(245,158,11,0.12); color: #F59E0B; border: 1px solid rgba(245,158,11,0.25); }
      .budget-badge--red { background: rgba(239,68,68,0.12); color: #EF4444; border: 1px solid rgba(239,68,68,0.25); }

      .budget-card__meta {
        display: flex; align-items: center; justify-content: space-between;
        font-size: 0.75rem;
      }
      .budget-remaining { color: var(--color-text-muted); }
      .budget-drill-hint {
        color: ${ACCENT}; font-weight: 600; opacity: 0;
        transform: translateX(-4px);
        transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
      }
      .budget-card:hover .budget-drill-hint { opacity: 1; transform: translateX(0); }

      .budget-alert {
        margin-top: 0.25rem;
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        padding: 0.3rem 0.75rem;
        border-radius: 9999px;
        background: rgba(245,158,11,0.1);
        border: 1px solid rgba(245,158,11,0.3);
        color: #b45309;
        font-size: 0.75rem;
        font-weight: 500;
      }
    </style>
  `,
})
export class BudgetsListComponent implements OnInit {
  private readonly budgetService = inject(BudgetService);
  private readonly expenseService = inject(ExpenseService);
  private readonly drill = inject(DrillDownService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly currencyPipe = inject(CurrencyFormatPipe);

  readonly accent = ACCENT;

  readonly budgets = signal<BudgetStatus[]>([]);
  readonly isLoading = signal(false);
  readonly showDeleteConfirm = signal(false);

  // ── List controls ──
  readonly search = signal('');
  readonly statusFilter = signal('');
  readonly sortBy = signal('utilization');
  readonly sortOrder = signal<'asc' | 'desc'>('desc');

  readonly statusOptions: SelectOption[] = [
    { value: 'on-track', label: 'On track', icon: '🟢' },
    { value: 'near', label: 'Near limit', icon: '🟡' },
    { value: 'over', label: 'Over budget', icon: '🔴' },
  ];
  readonly sortOptions: SelectOption[] = [
    { value: 'utilization', label: 'Utilization' },
    { value: 'spentAmount', label: 'Spent' },
    { value: 'amount', label: 'Budget' },
    { value: 'remainingAmount', label: 'Remaining' },
    { value: 'categoryName', label: 'Category' },
  ];

  selectedMonth = new Date().getMonth() + 1;
  selectedYear = new Date().getFullYear();

  private budgetToDelete: string | null = null;

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Budget',
    message: 'Are you sure you want to delete this budget?',
    confirmLabel: 'Delete',
    isDanger: true,
  };

  readonly viewBudgets = computed<BudgetStatus[]>(() => {
    let list = [...this.budgets()];
    const q = this.search().trim().toLowerCase();
    if (q) list = list.filter(b => this.getCategoryName(b.categoryId).toLowerCase().includes(q));

    const st = this.statusFilter();
    if (st === 'over') list = list.filter(b => b.isOverBudget);
    else if (st === 'near') list = list.filter(b => !b.isOverBudget && b.utilization > 80);
    else if (st === 'on-track') list = list.filter(b => !b.isOverBudget && b.utilization <= 80);

    const key = this.sortBy();
    const dir = this.sortOrder() === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (key === 'categoryName') {
        const av = this.getCategoryName(a.categoryId).toLowerCase();
        const bv = this.getCategoryName(b.categoryId).toLowerCase();
        return av < bv ? -dir : av > bv ? dir : 0;
      }
      const av = (a as unknown as Record<string, number>)[key] ?? 0;
      const bv = (b as unknown as Record<string, number>)[key] ?? 0;
      return (av - bv) * dir;
    });
    return list;
  });

  readonly bannerKpis = computed<BannerKpi[]>(() => {
    if (this.isLoading() || this.budgets().length === 0) return [];
    const remaining = this.totalBudgeted() - this.totalSpent();
    return [
      { label: 'Budgeted', value: this.currencyPipe.transform(this.totalBudgeted()) ?? '' },
      { label: 'Spent', value: this.currencyPipe.transform(this.totalSpent()) ?? '', color: 'rgba(255,120,120,0.9)' },
      { label: 'Remaining', value: this.currencyPipe.transform(remaining) ?? '', color: remaining >= 0 ? 'rgba(160,255,220,0.95)' : 'rgba(255,120,120,0.9)' },
      { label: 'Budgets', value: String(this.budgets().length) },
    ];
  });

  totalBudgeted(): number {
    return this.budgets().reduce((s, b) => s + b.amount, 0);
  }

  totalSpent(): number {
    return this.budgets().reduce((s, b) => s + b.spentAmount, 0);
  }

  ngOnInit(): void {
    this.loadBudgets();
  }

  loadBudgets(): void {
    this.isLoading.set(true);
    this.budgetService.getBudgetStatus(this.selectedYear, this.selectedMonth).subscribe({
      next: data => {
        this.budgets.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load budgets');
      },
    });
  }

  // ── Controls ──
  toggleSortOrder(): void {
    this.sortOrder.update(o => (o === 'asc' ? 'desc' : 'asc'));
  }

  clearFilters(): void {
    this.search.set('');
    this.statusFilter.set('');
  }

  statusLabel(value: string): string {
    return this.statusOptions.find(o => o.value === value)?.label ?? value;
  }

  // ── Drill-down: budget bar → that category's expenses for the period ──
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id,
    title: e.title,
    amount: e.amount,
    date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name,
    glyph: getCategoryById(e.categoryId)?.icon ?? '📦',
    tone: '#FF4757',
  });

  openBudgetDrill(budget: BudgetStatus): void {
    const startDate = new Date(this.selectedYear, this.selectedMonth - 1, 1, 0, 0, 0, 0).toISOString();
    const endDate = new Date(this.selectedYear, this.selectedMonth, 0, 23, 59, 59, 999).toISOString();
    const periodLabel = new Date(this.selectedYear, this.selectedMonth - 1, 1)
      .toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

    this.drill.open({
      title: `${this.getCategoryName(budget.categoryId)} · expenses`,
      subtitle: `${periodLabel} · ${this.currencyPipe.transform(budget.spentAmount)} of ${this.currencyPipe.transform(budget.amount)} budget`,
      tone: 'coral',
      totalLabel: 'Total spent',
      initialParams: { categoryId: budget.categoryId, startDate, endDate },
      sorts: [
        { value: 'transactionDate', label: 'Date' },
        { value: 'amount', label: 'Amount' },
      ],
      defaultSort: 'amount',
      hasPeriod: true,
      fetch: params => this.expenseService.list(params).pipe(
        map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary }))),
      fullView: { route: '/expenses', queryParams: { categoryId: budget.categoryId } },
      emptyText: 'No expenses in this category for this period',
    });
  }

  navigateToAdd(): void {
    void this.router.navigate(['/budgets/new']);
  }

  navigateToEdit(id: string): void {
    void this.router.navigate(['/budgets', id, 'edit']);
  }

  confirmDelete(id: string): void {
    this.budgetToDelete = id;
    this.showDeleteConfirm.set(true);
  }

  deleteBudget(): void {
    if (!this.budgetToDelete) return;
    this.showDeleteConfirm.set(false);
    this.budgetService.deleteBudget(this.budgetToDelete).subscribe({
      next: () => {
        this.toast.success('Budget deleted');
        this.loadBudgets();
      },
      error: () => this.toast.error('Failed to delete budget'),
    });
    this.budgetToDelete = null;
  }

  getCategoryName(id: string): string {
    return getCategoryById(id)?.name ?? 'Other';
  }

  getCategoryIcon(id: string): string {
    return getCategoryById(id)?.icon ?? '📦';
  }

  getCategoryColor(id: string): string {
    return getCategoryById(id)?.color ?? '#6B7280';
  }
}

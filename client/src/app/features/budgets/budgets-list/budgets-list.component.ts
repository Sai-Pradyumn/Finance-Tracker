import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { NgClass, NgStyle, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { BudgetService } from '../services/budget.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { MonthYearPickerComponent } from '../../../shared/components/month-year-picker/month-year-picker.component';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { BannerHeroComponent, BannerKpi } from '../../../shared/components/banner-hero/banner-hero.component';
import { BudgetStatus, ConfirmDialogConfig, getCategoryById } from '../../../shared/types/index';

@Component({
  selector: 'app-budgets-list',
  standalone: true,
  imports: [
    NgClass, NgStyle, DecimalPipe,
    SkeletonComponent, EmptyStateComponent, ConfirmDialogComponent,
    MonthYearPickerComponent, CurrencyFormatPipe,
    BannerHeroComponent,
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
          {{ budgets().length }} budgets set
        </span>
      </app-month-year-picker>

      <!-- Budget Cards Grid -->
      @if (isLoading()) {
        <app-skeleton variant="text" [lines]="4" />
      } @else if (budgets().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">🎯</div>
            <p class="ft-empty-title">No budgets yet</p>
            <p class="ft-empty-sub">Set spending limits to take control of your finances</p>
            <button class="btn-coral" (click)="navigateToAdd()" style="margin-top: 0.5rem;">Create Your First Budget</button>
          </div>
        </div>
      } @else {
        <div class="budget-grid">
          @for (budget of budgets(); track budget._id) {
            <div class="budget-card" [class.budget-card--over]="budget.isOverBudget" [class.budget-card--warn]="!budget.isOverBudget && budget.utilization > 80">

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
                    <button (click)="navigateToEdit(budget._id)" class="budget-action-btn" title="Edit">✏️</button>
                    <button (click)="confirmDelete(budget._id)" class="budget-action-btn" title="Delete">🗑</button>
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
        transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1),
                    box-shadow 0.25s ease,
                    border-color 0.25s ease;
      }
      .budget-card:hover {
        transform: translateY(-3px);
        box-shadow: 0 12px 40px rgba(0,0,0,0.18);
        border-color: rgba(16,185,129,0.25);
      }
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
        transition: opacity 0.18s;
      }
      .budget-card:hover .budget-card__actions { opacity: 1; }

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
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly currencyPipe = inject(CurrencyFormatPipe);

  readonly budgets = signal<BudgetStatus[]>([]);
  readonly isLoading = signal(false);
  readonly showDeleteConfirm = signal(false);

  selectedMonth = new Date().getMonth() + 1;
  selectedYear = new Date().getFullYear();

  private budgetToDelete: string | null = null;

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Budget',
    message: 'Are you sure you want to delete this budget?',
    confirmLabel: 'Delete',
    isDanger: true,
  };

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

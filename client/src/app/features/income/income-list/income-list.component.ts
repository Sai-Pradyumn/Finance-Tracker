import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IncomeService } from '../services/income.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SearchInputComponent } from '../../../shared/components/search-input/search-input.component';
import { SelectDropdownComponent, SelectOption } from '../../../shared/components/select-dropdown/select-dropdown.component';
import { DateRangeComponent } from '../../../shared/components/date-range/date-range.component';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { DateFormatPipe } from '../../../shared/pipes/date-format.pipe';
import { Income, PaginationMeta, INCOME_SOURCES, ConfirmDialogConfig } from '../../../shared/types/index';
import { BookmarkBtnComponent } from '../../../shared/components/bookmark-btn/bookmark-btn.component';
import { PdfExportService } from '../../../core/services/pdf-export.service';

@Component({
  selector: 'app-income-list',
  standalone: true,
  imports: [
    RouterLink, FormsModule,
    SkeletonComponent, EmptyStateComponent, ConfirmDialogComponent,
    SearchInputComponent, SelectDropdownComponent, DateRangeComponent,
    CurrencyFormatPipe, DateFormatPipe, BookmarkBtnComponent,
  ],
  styles: [`
    /* ── Banner ──────────────────────────────────────────────── */
    .il-banner-wrap {
      position: relative;
      border-radius: 1.5rem;
      z-index: 2;
    }
    .il-banner-bg {
      position: absolute;
      inset: 0;
      border-radius: 1.5rem;
      overflow: hidden;
      z-index: 0;
      background: linear-gradient(135deg, #16A34A 0%, #047857 55%, #065F46 100%);
    }
    .il-banner-texture {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px);
      background-size: 22px 22px;
      pointer-events: none;
    }
    .il-banner-ring {
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      border: 1.5px solid rgba(255,255,255,0.13);
      animation: ilFloat 11s ease-in-out infinite;
    }
    .il-banner-ring-1 { width: 300px; height: 300px; top: -80px; right: -80px; animation-duration: 11s; }
    .il-banner-ring-2 { width: 190px; height: 190px; top: -30px; right: -20px; animation-duration: 8s; animation-delay: -3s; }
    .il-banner-ring-3 { width: 130px; height: 130px; bottom: -50px; left: -40px; border-color: rgba(255,255,255,0.08); animation-duration: 14s; animation-delay: -6s; }
    @keyframes ilFloat {
      0%,100% { transform: translate(0,0) rotate(0deg); }
      33% { transform: translate(4px,-6px) rotate(4deg); }
      66% { transform: translate(-3px,4px) rotate(-3deg); }
    }
    .il-banner-content {
      position: relative;
      z-index: 10;
      padding: 1.75rem 2rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
    }
    .il-banner-label {
      font-size: 0.625rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.65);
      margin-bottom: 0.5rem;
      display: block;
    }
    .il-banner-amount {
      font-family: 'JetBrains Mono', monospace;
      font-size: 2.25rem;
      font-weight: 800;
      color: #fff;
      letter-spacing: -0.04em;
      line-height: 1;
    }
    .il-kpi-row {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-top: 0.875rem;
      flex-wrap: wrap;
    }
    .il-kpi {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      background: rgba(255,255,255,0.12);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255,255,255,0.18);
      font-size: 0.72rem;
      font-weight: 700;
      color: rgba(255,255,255,0.9);
    }
    .il-banner-icon {
      width: 3.25rem;
      height: 3.25rem;
      border-radius: 1rem;
      background: rgba(255,255,255,0.15);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255,255,255,0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    /* ── Filter Card ─────────────────────────────────────────── */
    .il-filter-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.125rem 1.25rem;
    }
    .il-filter-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 0.875rem;
      flex-wrap: wrap;
    }
    .il-filter-label {
      font-size: 0.625rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }
    .il-export-row { display: flex; align-items: center; gap: 0.5rem; }
    .il-export-btn {
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      border: 1.5px solid var(--color-border);
      background: transparent;
      font-size: 0.7rem;
      font-weight: 700;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .il-export-btn:hover { background: var(--color-bg-secondary); border-color: rgba(16,185,129,0.3); }
    .il-export-pdf {
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      color: #fff;
      border-color: transparent;
    }
    .il-export-pdf:hover { box-shadow: 0 3px 10px rgba(99,102,241,0.3); border-color: transparent; }

    /* ── List Rows ───────────────────────────────────────────── */
    .il-list-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      overflow: hidden;
    }
    .il-row {
      position: relative;
      display: flex;
      align-items: center;
      gap: 0.875rem;
      padding: 0.875rem 1.25rem;
      border-top: 1px solid var(--color-border);
      transition: background 0.15s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), padding-left 0.18s ease;
      cursor: default;
    }
    .il-row:first-child { border-top: none; }
    .il-row::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 3px;
      background: #10B981;
      transform: scaleY(0);
      transform-origin: center;
      transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
      border-radius: 0 2px 2px 0;
    }
    .il-row:hover { background: rgba(16,185,129,0.04); padding-left: 1.5rem; }
    .il-row:hover::before { transform: scaleY(1); }
    .il-src-icon {
      width: 2.25rem;
      height: 2.25rem;
      border-radius: 0.75rem;
      background: rgba(16,185,129,0.1);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
    }
    .il-row:hover .il-src-icon { transform: scale(1.1) rotate(-4deg); }
    .il-amount {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.9375rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: #10B981;
      flex-shrink: 0;
      transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
    }
    .il-row:hover .il-amount { transform: scale(1.04); }
    .il-actions {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      opacity: 0;
      flex-shrink: 0;
      transition: opacity 0.18s ease;
    }
    .il-row:hover .il-actions { opacity: 1; }
    .il-action-btn {
      width: 1.875rem;
      height: 1.875rem;
      border-radius: 0.625rem;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--color-surface-raised);
      border: 1px solid var(--color-border);
      color: var(--color-text-muted);
      cursor: pointer;
      text-decoration: none;
      transition: all 0.15s ease;
    }
    .il-action-btn.edit:hover { border-color: rgba(16,185,129,0.4); color: #10B981; background: rgba(16,185,129,0.08); }
    .il-action-btn.delete:hover { border-color: rgba(239,68,68,0.4); color: #EF4444; background: rgba(239,68,68,0.08); }

    /* ── Pagination ──────────────────────────────────────────── */
    .il-page-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.4rem 0.875rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: var(--color-surface);
      font-size: 0.775rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all 0.18s ease;
    }
    .il-page-btn:hover:not(:disabled) { border-color: rgba(16,185,129,0.35); color: #10B981; }
    .il-page-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    /* ── Add button ──────────────────────────────────────────── */
    .il-add-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1.25rem;
      border-radius: 2rem;
      background: linear-gradient(135deg, #10B981 0%, #00D4AA 100%);
      color: #fff;
      font-size: 0.875rem;
      font-weight: 700;
      text-decoration: none;
      border: none;
      box-shadow: 0 4px 16px rgba(16,185,129,0.3);
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .il-add-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(16,185,129,0.4); }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #10B981;">Transactions</span>
          <h1 class="ft-page-title">Income</h1>
          <p style="font-size: 0.8125rem; color: var(--color-text-muted); margin-top: 0.2rem;">{{ pagination()?.total ?? 0 }} total entries</p>
        </div>
        <a routerLink="/income/new" class="il-add-btn">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Income
        </a>
      </div>

      <!-- Emerald gradient banner -->
      @if (!isLoading() && incomes().length > 0) {
        <div class="il-banner-wrap">
          <div class="il-banner-bg">
            <div class="il-banner-texture"></div>
            <div class="il-banner-ring il-banner-ring-1"></div>
            <div class="il-banner-ring il-banner-ring-2"></div>
            <div class="il-banner-ring il-banner-ring-3"></div>
          </div>
          <div class="il-banner-content">
            <div>
              <span class="il-banner-label">Total Income · This View</span>
              <div class="il-banner-amount">+{{ totalAmount() | currencyFormat }}</div>
              <div class="il-kpi-row">
                <span class="il-kpi">📊 {{ incomes().length }} entries</span>
                <span class="il-kpi">⌀ {{ pageAvg() | currencyFormat }}</span>
              </div>
            </div>
            <div class="il-banner-icon hidden sm:flex">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>
              </svg>
            </div>
          </div>
        </div>
      }

      <!-- Filters card -->
      <div class="il-filter-card">
        <div class="il-filter-header">
          <span class="il-filter-label">Filters</span>
          @if (incomes().length > 0) {
            <div class="il-export-row">
              <button class="il-export-btn" (click)="exportCSV()">↓ CSV</button>
              <button class="il-export-btn il-export-pdf" (click)="exportPDF()">↓ PDF</button>
            </div>
          }
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <app-search-input [(ngModel)]="searchQuery" (searched)="onSearch()" placeholder="Search income…" />
          <app-select-dropdown [(ngModel)]="selectedSource" (changed)="onFilterChange()" [options]="sourceOptions" placeholder="All Sources" />
        </div>
        <div class="mt-3">
          <app-date-range
            [startDate]="startDate"
            [endDate]="endDate"
            (startDateChange)="startDate = $event"
            (endDateChange)="endDate = $event"
            (changed)="onFilterChange()"
          />
        </div>
      </div>

      <!-- List -->
      @if (isLoading()) {
        <app-skeleton variant="table" />
      } @else if (incomes().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">💵</div>
            <p class="ft-empty-title">No income recorded</p>
            <p class="ft-empty-sub">Start tracking your earnings to see insights</p>
            <a routerLink="/income/new" class="il-add-btn" style="margin-top: 0.5rem;">Add Income</a>
          </div>
        </div>
      } @else {
        <div class="il-list-card">
          @for (income of incomes(); track income._id) {
            <div class="il-row">
              <div class="il-src-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="1" x2="12" y2="23"/>
                  <path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
                </svg>
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ income.title }}</span>
                  <span class="badge badge-green text-[10px] flex-shrink-0">{{ getSourceLabel(income.source) }}</span>
                  @if (income.isRecurring) {
                    <span class="badge badge-blue text-[10px] flex-shrink-0">{{ income.recurringInterval }}</span>
                  }
                  @if (income.countInTotals === false) {
                    <span class="badge text-[10px] flex-shrink-0" style="background: rgba(107,114,128,0.12); color: #6B7280; border: 1px solid rgba(107,114,128,0.2);">Excluded</span>
                  }
                </div>
                <div class="flex items-center gap-2 mt-0.5">
                  <span class="text-xs" style="color: var(--color-text-muted);">{{ income.transactionDate | dateFormat:'medium' }}</span>
                  @if (income.notes) {
                    <span class="text-[10px]" style="color: var(--color-text-muted);">· {{ income.notes }}</span>
                  }
                </div>
              </div>
              <div class="il-amount">+{{ income.amount | currencyFormat }}</div>
              <div class="il-actions">
                <app-bookmark-btn
                  [itemId]="income._id"
                  itemType="income"
                  [label]="income.title"
                  [amount]="income.amount"
                  [date]="income.transactionDate"
                />
                <a [routerLink]="['/income', income._id, 'edit']" class="il-action-btn edit">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </a>
                <button (click)="confirmDelete(income)" class="il-action-btn delete">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>
                  </svg>
                </button>
              </div>
            </div>
          }
        </div>

        <!-- Pagination -->
        @if ((pagination()?.pages ?? 0) > 1) {
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium" style="color: var(--color-text-muted);">
              Page {{ currentPage() }} of {{ pagination()?.pages }}
            </span>
            <div class="flex items-center gap-2">
              <button class="il-page-btn" [disabled]="currentPage() === 1" (click)="goToPage(currentPage() - 1)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>
                Prev
              </button>
              <button class="il-page-btn" [disabled]="currentPage() === pagination()?.pages" (click)="goToPage(currentPage() + 1)">
                Next
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            </div>
          </div>
        }
      }
    </div>

    @if (showDeleteConfirm()) {
      <app-confirm-dialog
        [config]="deleteConfig"
        (confirmed)="deleteIncome()"
        (cancelled)="showDeleteConfirm.set(false)"
      />
    }
  `,
})
export class IncomeListComponent implements OnInit {
  private readonly incomeService = inject(IncomeService);
  private readonly toast         = inject(ToastService);
  private readonly pdfExport     = inject(PdfExportService);

  readonly incomes     = signal<Income[]>([]);
  readonly pagination  = signal<PaginationMeta | null>(null);
  readonly isLoading   = signal(false);
  readonly currentPage = signal(1);
  readonly showDeleteConfirm = signal(false);

  searchQuery    = '';
  selectedSource = '';
  startDate      = '';
  endDate        = '';

  private incomeToDelete: string | null = null;

  readonly sourceOptions: SelectOption[] = INCOME_SOURCES.map(s => ({
    value: s.value,
    label: s.label,
  }));

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Income',
    message: 'Are you sure you want to delete this income entry?',
    confirmLabel: 'Delete',
    isDanger: true,
  };

  readonly totalAmount = computed(() =>
    this.incomes().reduce((sum, i) => sum + i.amount, 0)
  );

  readonly pageAvg = computed(() => {
    const list = this.incomes();
    return list.length ? this.totalAmount() / list.length : 0;
  });

  ngOnInit(): void {
    this.loadIncomes();
  }

  private loadIncomes(): void {
    this.isLoading.set(true);
    this.incomeService.getIncomes({
      page: this.currentPage(),
      limit: 15,
      search: this.searchQuery || undefined,
      source: this.selectedSource || undefined,
      startDate: this.startDate || undefined,
      endDate: this.endDate || undefined,
    }).subscribe({
      next: result => {
        this.incomes.set(result.items);
        this.pagination.set(result.pagination);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load income');
      },
    });
  }

  onSearch(): void {
    this.currentPage.set(1);
    this.loadIncomes();
  }

  onFilterChange(): void {
    this.currentPage.set(1);
    this.loadIncomes();
  }

  goToPage(page: number): void {
    this.currentPage.set(page);
    this.loadIncomes();
  }

  getSourceLabel(source: string): string {
    return INCOME_SOURCES.find(s => s.value === source)?.label ?? source;
  }

  exportPDF(): void {
    if (!this.incomes().length) return;
    this.pdfExport.exportIncome(this.incomes(), 'Income');
    this.toast.success('PDF downloaded');
  }

  exportCSV(): void {
    const rows = this.incomes();
    const header = ['Date', 'Title', 'Source', 'Amount', 'Recurring', 'Notes'];
    const lines = rows.map(i => [
      new Date(i.transactionDate).toLocaleDateString(),
      `"${i.title.replace(/"/g, '""')}"`,
      this.getSourceLabel(i.source),
      i.amount.toFixed(2),
      i.isRecurring ? 'Yes' : 'No',
      `"${(i.notes ?? '').replace(/"/g, '""')}"`,
    ].join(','));
    const csv  = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `income_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  confirmDelete(income: Income): void {
    this.incomeToDelete = income._id;
    this.showDeleteConfirm.set(true);
  }

  deleteIncome(): void {
    if (!this.incomeToDelete) return;
    this.showDeleteConfirm.set(false);
    this.incomeService.deleteIncome(this.incomeToDelete).subscribe({
      next: () => {
        this.toast.success('Income deleted');
        this.loadIncomes();
      },
      error: () => this.toast.error('Failed to delete income'),
    });
    this.incomeToDelete = null;
  }
}

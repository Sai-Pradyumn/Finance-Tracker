import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgStyle } from '@angular/common';
import { ExpenseService } from '../services/expense.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SearchInputComponent } from '../../../shared/components/search-input/search-input.component';
import { SelectDropdownComponent, SelectOption } from '../../../shared/components/select-dropdown/select-dropdown.component';
import { DateRangeComponent } from '../../../shared/components/date-range/date-range.component';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { DateFormatPipe } from '../../../shared/pipes/date-format.pipe';
import { Expense, PaginationMeta, EXPENSE_CATEGORIES, PAYMENT_METHODS, ConfirmDialogConfig, getCategoryById } from '../../../shared/types/index';
import { BookmarkBtnComponent } from '../../../shared/components/bookmark-btn/bookmark-btn.component';
import { PdfExportService } from '../../../core/services/pdf-export.service';

@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [
    RouterLink, FormsModule, NgStyle,
    SkeletonComponent, EmptyStateComponent, ConfirmDialogComponent,
    SearchInputComponent, SelectDropdownComponent, DateRangeComponent,
    CurrencyFormatPipe, DateFormatPipe, BookmarkBtnComponent,
  ],
  styles: [`
    /* ── Banner ── */
    .el-banner {
      position: relative;
      border-radius: 1.5rem;
      overflow: hidden;
      background: linear-gradient(135deg, #FF5C5C 0%, #C0392B 100%);
      padding: 1.75rem 2rem;
      box-shadow: 0 8px 32px rgba(255,92,92,0.3);
    }
    .el-banner-texture {
      position: absolute; inset: 0; pointer-events: none;
      background-image: radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px);
      background-size: 22px 22px;
    }
    .el-banner-ring {
      position: absolute; border-radius: 9999px; pointer-events: none;
      border: 1.5px solid rgba(255,255,255,0.12);
    }
    .el-banner-ring-1 { width: 280px; height: 280px; top: -100px; right: -80px; }
    .el-banner-ring-2 { width: 180px; height: 180px; top: -50px; right: -20px; opacity: 0.7; }
    .el-banner-ring-3 { width: 120px; height: 120px; bottom: -40px; left: -30px; border-color: rgba(255,255,255,0.07); }

    /* ── Rows ── */
    .el-row {
      display: flex; align-items: center; gap: 1rem;
      padding: 0.875rem 1.25rem;
      transition: background 0.15s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), padding-left 0.18s ease;
      cursor: default; position: relative;
    }
    .el-row::before {
      content: '';
      position: absolute; left: 0; top: 15%; height: 70%; width: 3px;
      border-radius: 0 2px 2px 0;
      background: #FF5C5C;
      transform: scaleY(0);
      transition: transform 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .el-row:hover { background: rgba(255,92,92,0.04); padding-left: 1.5rem; }
    .el-row:hover::before { transform: scaleY(1); }

    /* ── Actions ── */
    .el-actions { display: flex; align-items: center; gap: 0.25rem; opacity: 0; transition: opacity 0.15s; flex-shrink: 0; }
    .el-row:hover .el-actions { opacity: 1; }
    .el-action-btn {
      width: 30px; height: 30px; border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
      background: var(--color-surface-raised);
      border: 1px solid var(--color-border);
      color: var(--color-text-muted);
      transition: border-color 0.15s, color 0.15s, transform 0.15s;
      cursor: pointer; text-decoration: none;
    }
    .el-action-btn:hover { transform: translateY(-1px); }
    .el-action-btn.edit:hover  { border-color: rgba(255,92,92,0.4); color: #FF5C5C; }
    .el-action-btn.delete:hover { border-color: rgba(239,68,68,0.4); color: #EF4444; }

    /* ── KPI chip ── */
    .el-kpi {
      display: flex; flex-direction: column; gap: 2px;
      padding: 0.625rem 1rem; border-radius: 12px;
      background: rgba(255,255,255,0.1);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255,255,255,0.15);
      flex-shrink: 0;
    }
    .el-kpi-label { font-size: 0.6rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.09em; color: rgba(255,255,255,0.7); }
    .el-kpi-value { font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 700; color: #fff; line-height: 1; }

    /* ── Category icon ── */
    .el-cat-icon {
      width: 38px; height: 38px; border-radius: 10px;
      display: flex; align-items: center; justify-content: center;
      font-size: 1.125rem; flex-shrink: 0;
      transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
    }
    .el-row:hover .el-cat-icon { transform: scale(1.1) rotate(-4deg); }

    /* ── Amount ── */
    .el-amount {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.9375rem; font-weight: 700;
      letter-spacing: -0.025em; color: #FF4757;
      flex-shrink: 0;
      transition: transform 0.15s;
    }
    .el-row:hover .el-amount { transform: scale(1.04); }

    /* ── Export chips ── */
    .el-export-btn {
      display: inline-flex; align-items: center; gap: 0.375rem;
      padding: 0.375rem 0.875rem; border-radius: 8px;
      font-size: 0.75rem; font-weight: 600;
      border: 1px solid var(--color-border);
      background: var(--color-surface); color: var(--color-text-secondary);
      cursor: pointer; transition: background 0.15s, border-color 0.15s, transform 0.15s;
    }
    .el-export-btn:hover { background: var(--color-bg-secondary); border-color: var(--color-border-strong); transform: translateY(-1px); }
    .el-export-pdf { background: linear-gradient(135deg, #6366f1, #8b5cf6); color: #fff; border: none; }
    .el-export-pdf:hover { opacity: 0.9; }

    /* ── Filter pill ── */
    .el-filter-chip {
      display: inline-flex; align-items: center; gap: 0.375rem;
      padding: 0.25rem 0.75rem; border-radius: 9999px;
      font-size: 0.75rem; font-weight: 600;
      background: rgba(255,92,92,0.1); color: #FF5C5C;
      border: 1px solid rgba(255,92,92,0.2);
    }

    /* ── Page numbers ── */
    .el-page-btn {
      width: 32px; height: 32px; border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
      font-size: 0.8125rem; font-weight: 600;
      border: 1px solid var(--color-border-strong);
      background: var(--color-surface); color: var(--color-text-secondary);
      cursor: pointer; transition: background 0.15s, transform 0.15s;
    }
    .el-page-btn:hover:not(.active) { background: var(--color-bg-secondary); transform: translateY(-1px); }
    .el-page-btn.active { background: #FF5C5C; color: #fff; border-color: #FF5C5C; box-shadow: 0 4px 12px rgba(255,92,92,0.3); }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ══ Banner ══ -->
      <div class="el-banner">
        <div class="el-banner-texture"></div>
        <div class="el-banner-ring el-banner-ring-1"></div>
        <div class="el-banner-ring el-banner-ring-2"></div>
        <div class="el-banner-ring el-banner-ring-3"></div>

        <div class="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p style="font-size: 0.65rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: rgba(255,255,255,0.65); margin-bottom: 0.375rem;">Money In & Out · Expenses</p>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 2.5rem; font-weight: 900; color: #fff; letter-spacing: -0.04em; line-height: 1;">
              −{{ pageTotal() | currencyFormat }}
            </div>
            <p style="font-size: 0.8rem; color: rgba(255,255,255,0.65); margin-top: 0.375rem;">{{ pagination()?.total ?? 0 }} total entries</p>
          </div>

          <div class="flex items-center gap-2 flex-wrap">
            <div class="el-kpi">
              <span class="el-kpi-label">This Page</span>
              <span class="el-kpi-value">{{ expenses().length }}</span>
            </div>
            @if (expenses().length > 0) {
              <div class="el-kpi">
                <span class="el-kpi-label">Avg</span>
                <span class="el-kpi-value">{{ pageAvg() | currencyFormat }}</span>
              </div>
            }
            <a routerLink="/expenses/new"
              style="display:inline-flex;align-items:center;gap:0.375rem;background:rgba(255,255,255,0.95);color:#C0392B;border-radius:2rem;padding:0.625rem 1.25rem;font-size:0.875rem;font-weight:800;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,0.15);transition:all 0.2s cubic-bezier(0.34,1.56,0.64,1);"
              onmouseenter="this.style.transform='translateY(-2px) scale(1.03)';this.style.boxShadow='0 8px 24px rgba(0,0,0,0.2)'"
              onmouseleave="this.style.transform='';this.style.boxShadow='0 4px 14px rgba(0,0,0,0.15)'">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Add Expense
            </a>
          </div>
        </div>
      </div>

      <!-- ══ Filters ══ -->
      <div class="ft-card" style="padding: 1rem;">
        <div class="flex items-center justify-between mb-3">
          <span style="font-size: 0.75rem; font-weight: 700; color: var(--color-text-muted); text-transform: uppercase; letter-spacing: 0.07em;">Filters</span>
          <div class="flex items-center gap-2">
            @if (expenses().length > 0) {
              <button class="el-export-btn" (click)="exportCSV()">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                CSV
              </button>
              <button class="el-export-btn el-export-pdf" (click)="exportPDF()">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                PDF
              </button>
            }
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <app-search-input [(ngModel)]="searchQuery" (searched)="onSearch()" placeholder="Search expenses…" />
          <app-select-dropdown [(ngModel)]="selectedCategory" (changed)="onFilterChange()" [options]="categoryOptions" placeholder="All Categories" />
        </div>
        <div class="mt-3">
          <app-date-range
            [startDate]="startDate" [endDate]="endDate"
            (startDateChange)="startDate = $event" (endDateChange)="endDate = $event"
            (changed)="onFilterChange()"
          />
        </div>
        @if (hasActiveFilters()) {
          <div class="flex items-center gap-2 flex-wrap mt-3">
            <span style="font-size: 0.7rem; font-weight: 700; text-transform: uppercase; color: var(--color-text-muted);">Active:</span>
            @if (searchQuery) { <span class="el-filter-chip">🔍 {{ searchQuery }}</span> }
            @if (selectedCategory) { <span class="el-filter-chip">📂 {{ getCategoryName(selectedCategory) }}</span> }
            @if (startDate || endDate) { <span class="el-filter-chip">📅 {{ startDate || '…' }} → {{ endDate || '…' }}</span> }
            <button style="margin-left:auto;background:none;border:none;cursor:pointer;font-size:0.8125rem;font-weight:700;color:#FF5C5C;" (click)="clearFilters()">Clear all</button>
          </div>
        }
      </div>

      <!-- ══ List ══ -->
      @if (isLoading()) {
        <app-skeleton variant="table" />
      } @else if (expenses().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">💸</div>
            <p class="ft-empty-title">No expenses found</p>
            <p class="ft-empty-sub">{{ hasActiveFilters() ? 'Try adjusting your filters' : 'Start tracking your spending' }}</p>
            @if (!hasActiveFilters()) {
              <a routerLink="/expenses/new" class="btn-coral" style="margin-top: 0.5rem;">Add Your First Expense</a>
            }
          </div>
        </div>
      } @else {
        <div class="ft-card" style="padding: 0; overflow: hidden;">
          @for (expense of expenses(); track expense._id; let first = $first) {
            <div class="el-row" [style.border-top]="first ? 'none' : '1px solid var(--color-border)'">

              <!-- Category icon -->
              <div class="el-cat-icon" [ngStyle]="{ background: getCategoryColor(expense.categoryId) + '18' }">
                {{ getCategoryIcon(expense.categoryId) }}
              </div>

              <!-- Info -->
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">{{ expense.title }}</span>
                  <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0"
                    [ngStyle]="{ background: getCategoryColor(expense.categoryId) + '18', color: getCategoryColor(expense.categoryId) }">
                    {{ getCategoryName(expense.categoryId) }}
                  </span>
                  @if (expense.isRecurring) {
                    <span class="badge badge-blue text-[10px] flex-shrink-0">🔁 Recurring</span>
                  }
                  @if (expense.countInTotals === false) {
                    <span class="badge text-[10px] flex-shrink-0" style="background:rgba(107,114,128,0.12);color:#6B7280;border:1px solid rgba(107,114,128,0.2);">Excluded</span>
                  }
                  @for (tag of expense.tags.slice(0, 2); track tag) {
                    <span class="badge badge-gray text-[10px] flex-shrink-0">{{ tag }}</span>
                  }
                </div>
                <div class="flex items-center gap-3 mt-0.5">
                  <span class="text-xs" style="color: var(--color-text-muted);">{{ expense.transactionDate | dateFormat:'medium' }}</span>
                  @if (expense.paymentMethod) {
                    <span class="text-[10px] font-medium" style="color: var(--color-text-muted);">· {{ formatPaymentMethod(expense.paymentMethod) }}</span>
                  }
                </div>
              </div>

              <!-- Amount -->
              <div class="el-amount">−{{ expense.amount | currencyFormat }}</div>

              <!-- Actions -->
              <div class="el-actions">
                <app-bookmark-btn [itemId]="expense._id" itemType="expense" [label]="expense.title" [amount]="expense.amount" [date]="expense.transactionDate" />
                <a [routerLink]="['/expenses', expense._id, 'edit']" class="el-action-btn edit">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </a>
                <button (click)="confirmDelete(expense)" class="el-action-btn delete">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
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
              {{ (currentPage() - 1) * pageSize + 1 }}–{{ Math.min(currentPage() * pageSize, pagination()?.total ?? 0) }}
              of {{ pagination()?.total ?? 0 }}
            </span>
            <div class="flex items-center gap-1">
              <button class="btn btn-secondary btn-sm" [disabled]="currentPage() === 1" (click)="goToPage(currentPage() - 1)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                Prev
              </button>
              @for (page of pageNumbers(); track page) {
                <button class="el-page-btn" [class.active]="page === currentPage()" (click)="goToPage(page)">{{ page }}</button>
              }
              <button class="btn btn-secondary btn-sm" [disabled]="currentPage() === pagination()?.pages" (click)="goToPage(currentPage() + 1)">
                Next
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            </div>
          </div>
        }
      }
    </div>

    @if (showDeleteConfirm()) {
      <app-confirm-dialog [config]="deleteConfig" (confirmed)="deleteExpense()" (cancelled)="showDeleteConfirm.set(false)" />
    }
  `,
})
export class ExpenseListComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly toast          = inject(ToastService);
  private readonly pdfExport      = inject(PdfExportService);

  readonly expenses    = signal<Expense[]>([]);
  readonly pagination  = signal<PaginationMeta | null>(null);
  readonly isLoading   = signal(false);
  readonly currentPage = signal(1);
  readonly showDeleteConfirm = signal(false);

  searchQuery      = '';
  selectedCategory = '';
  startDate        = '';
  endDate          = '';
  pageSize         = 15;

  private expenseToDelete: string | null = null;

  readonly Math = Math;

  readonly categoryOptions: SelectOption[] = EXPENSE_CATEGORIES.map(c => ({ value: c.id, label: c.name, icon: c.icon }));

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Expense',
    message: 'Are you sure you want to delete this expense? This action cannot be undone.',
    confirmLabel: 'Delete', cancelLabel: 'Cancel', isDanger: true,
  };

  readonly pageTotal = computed(() => this.expenses().reduce((sum, e) => sum + e.amount, 0));
  readonly pageAvg   = computed(() => {
    const list = this.expenses();
    return list.length ? this.pageTotal() / list.length : 0;
  });

  readonly pageNumbers = computed(() => {
    const pages = this.pagination()?.pages ?? 0;
    const current = this.currentPage();
    const nums: number[] = [];
    for (let i = Math.max(1, current - 2); i <= Math.min(pages, current + 2); i++) nums.push(i);
    return nums;
  });

  readonly hasActiveFilters = computed(() =>
    !!(this.searchQuery || this.selectedCategory || this.startDate || this.endDate)
  );

  ngOnInit(): void { this.loadExpenses(); }

  private loadExpenses(): void {
    this.isLoading.set(true);
    this.expenseService.getExpenses({
      page: this.currentPage(), limit: this.pageSize,
      search: this.searchQuery || undefined,
      categoryId: this.selectedCategory || undefined,
      startDate: this.startDate || undefined,
      endDate: this.endDate || undefined,
    }).subscribe({
      next: result => { this.expenses.set(result.items); this.pagination.set(result.pagination); this.isLoading.set(false); },
      error: () => { this.isLoading.set(false); this.toast.error('Failed to load expenses'); },
    });
  }

  onSearch(): void      { this.currentPage.set(1); this.loadExpenses(); }
  onFilterChange(): void { this.currentPage.set(1); this.loadExpenses(); }

  clearFilters(): void {
    this.searchQuery = ''; this.selectedCategory = ''; this.startDate = ''; this.endDate = '';
    this.currentPage.set(1); this.loadExpenses();
  }

  goToPage(page: number): void { this.currentPage.set(page); this.loadExpenses(); }

  confirmDelete(expense: Expense): void { this.expenseToDelete = expense._id; this.showDeleteConfirm.set(true); }

  deleteExpense(): void {
    if (!this.expenseToDelete) return;
    this.showDeleteConfirm.set(false);
    this.expenseService.deleteExpense(this.expenseToDelete).subscribe({
      next: () => { this.toast.success('Expense deleted successfully'); this.loadExpenses(); },
      error: () => this.toast.error('Failed to delete expense'),
    });
    this.expenseToDelete = null;
  }

  getCategoryName(id: string): string  { return getCategoryById(id)?.name  ?? 'Other'; }
  getCategoryIcon(id: string): string  { return getCategoryById(id)?.icon  ?? '📦'; }
  getCategoryColor(id: string): string { return getCategoryById(id)?.color ?? '#6B7280'; }

  formatPaymentMethod(method: string): string {
    return PAYMENT_METHODS.find(p => p.value === method)?.label ?? method;
  }

  exportPDF(): void {
    if (!this.expenses().length) return;
    this.pdfExport.exportExpenses(this.expenses(), 'Expenses');
    this.toast.success('PDF downloaded');
  }

  exportCSV(): void {
    const rows = this.expenses();
    const header = ['Date', 'Title', 'Category', 'Payment Method', 'Amount', 'Tags', 'Recurring', 'Notes'];
    const lines = rows.map(e => [
      new Date(e.transactionDate).toLocaleDateString(),
      `"${e.title.replace(/"/g, '""')}"`,
      getCategoryById(e.categoryId)?.name ?? e.categoryId,
      this.formatPaymentMethod(e.paymentMethod),
      e.amount.toFixed(2),
      `"${(e.tags ?? []).join(', ')}"`,
      e.isRecurring ? 'Yes' : 'No',
      `"${(e.notes ?? '').replace(/"/g, '""')}"`,
    ].join(','));
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `expenses_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }
}

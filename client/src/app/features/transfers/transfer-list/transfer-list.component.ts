import { Component, inject, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, switchMap, tap, catchError, forkJoin, map } from 'rxjs';
import { TransferService } from '../services/transfer.service';
import { ToastService } from '../../../core/services/toast.service';
import { PdfExportService } from '../../../core/services/pdf-export.service';
import { createListQuery } from '../../../core/services/list-query.controller';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { ListToolbarComponent, SortOption } from '../../../shared/components/list-toolbar/list-toolbar.component';
import { BulkActionBarComponent } from '../../../shared/components/bulk-action-bar/bulk-action-bar.component';
import { SelectDropdownComponent, SelectOption } from '../../../shared/components/select-dropdown/select-dropdown.component';
import { TooltipDirective } from '../../../shared/directives/tooltip.directive';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { DateFormatPipe } from '../../../shared/pipes/date-format.pipe';
import { Transfer, ListResult, ListSummary, PaginationMeta, ConfirmDialogConfig, TransferType } from '../../../shared/types/index';

const EMPTY: ListResult<Transfer> = {
  items: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 }, summary: { sum: 0, count: 0, avg: 0, min: 0, max: 0 },
};

@Component({
  selector: 'app-transfer-list',
  standalone: true,
  imports: [
    RouterLink, FormsModule,
    SkeletonComponent, ConfirmDialogComponent,
    ListToolbarComponent, BulkActionBarComponent, SelectDropdownComponent, TooltipDirective,
    CurrencyFormatPipe, DateFormatPipe,
  ],
  styles: [`
    .tl-banner-wrap { position: relative; border-radius: 1.5rem; z-index: 2; overflow: hidden; }
    .tl-banner-bg { position: absolute; inset: 0; border-radius: 1.5rem; overflow: hidden; z-index: 0; background: linear-gradient(135deg, #7C3AED 0%, #4C1D95 55%, #3B0764 100%); }
    .tl-banner-texture { position: absolute; inset: 0; background-image: radial-gradient(circle, rgba(255,255,255,0.055) 1px, transparent 1px); background-size: 22px 22px; pointer-events: none; }
    .tl-banner-ring { position: absolute; border-radius: 50%; pointer-events: none; border: 1.5px solid rgba(255,255,255,0.12); }
    .tl-ring-1 { width: 320px; height: 320px; top: -90px; right: -90px; }
    .tl-ring-2 { width: 200px; height: 200px; top: -30px; right: -20px; }
    .tl-banner-content { position: relative; z-index: 10; padding: 1.75rem 2rem; display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; flex-wrap: wrap; }
    .tl-banner-label { font-size: 0.625rem; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: rgba(255,255,255,0.65); margin-bottom: 0.5rem; display: block; }
    .tl-banner-amount { font-family: 'JetBrains Mono', monospace; font-size: 2.25rem; font-weight: 800; color: #fff; letter-spacing: -0.04em; line-height: 1; }
    .tl-kpi-row { display: flex; align-items: center; gap: 0.625rem; margin-top: 0.875rem; flex-wrap: wrap; }
    .tl-kpi { display: flex; align-items: center; gap: 0.375rem; padding: 0.3rem 0.75rem; border-radius: 99px; background: rgba(255,255,255,0.12); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.18); font-size: 0.72rem; font-weight: 700; color: rgba(255,255,255,0.9); }
    .tl-row { position: relative; display: flex; align-items: center; gap: 0.875rem; padding: 0.875rem 1.25rem; border-top: 1px solid var(--color-border); transition: background 0.15s ease, padding-left 0.18s ease; }
    .tl-row:first-child { border-top: none; }
    .tl-row::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: #8B5CF6; transform: scaleY(0); transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); border-radius: 0 2px 2px 0; }
    .tl-row:hover { background: rgba(139,92,246,0.04); padding-left: 1.5rem; }
    .tl-row:hover::before { transform: scaleY(1); }
    .tl-row.sel { background: rgba(139,92,246,0.07); }
    .tl-type-icon { width: 2.5rem; height: 2.5rem; border-radius: 0.75rem; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; flex-shrink: 0; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
    .tl-row:hover .tl-type-icon { transform: scale(1.1) rotate(-5deg); }
    .tl-amount { font-family: 'JetBrains Mono', monospace; font-size: 0.9375rem; font-weight: 800; letter-spacing: -0.025em; flex-shrink: 0; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
    .tl-row:hover .tl-amount { transform: scale(1.04); }
    .tl-right { display: flex; align-items: center; gap: 0.6rem; flex-shrink: 0; margin-left: auto; }
    .tl-tray { display: flex; align-items: center; gap: 0.3rem; max-width: 0; overflow: hidden; opacity: 0; transition: max-width 0.34s cubic-bezier(0.22,1,0.36,1), opacity 0.22s ease; }
    .tl-row:hover .tl-tray { max-width: 10rem; opacity: 1; }
    .tl-tray > * { transform: translateX(10px); opacity: 0; transition: transform 0.32s cubic-bezier(0.34,1.56,0.64,1), opacity 0.26s ease; }
    .tl-row:hover .tl-tray > * { transform: translateX(0); opacity: 1; }
    .tl-row:hover .tl-tray > *:nth-child(1) { transition-delay: 0.05s; }
    .tl-row:hover .tl-tray > *:nth-child(2) { transition-delay: 0.11s; }
    .tl-row:hover .tl-tray > *:nth-child(3) { transition-delay: 0.17s; }
    .tl-action-btn { width: 1.95rem; height: 1.95rem; border-radius: 0.625rem; display: flex; align-items: center; justify-content: center; background: var(--color-surface-raised); border: 1px solid var(--color-border); color: var(--color-text-muted); cursor: pointer; text-decoration: none; transition: border-color 0.16s, color 0.16s, transform 0.16s cubic-bezier(0.34,1.56,0.64,1), background 0.16s; }
    .tl-action-btn:hover { transform: translateY(-2px) scale(1.06); }
    .tl-action-btn.edit:hover { border-color: rgba(139,92,246,0.4); color: #8B5CF6; background: rgba(139,92,246,0.08); }
    .tl-action-btn.delete:hover { border-color: rgba(239,68,68,0.4); color: #EF4444; background: rgba(239,68,68,0.08); }
    .tl-export-btn { padding: 0.3rem 0.75rem; border-radius: 99px; border: none; background: linear-gradient(135deg, #6366f1, #8b5cf6); font-size: 0.7rem; font-weight: 700; color: #fff; cursor: pointer; transition: all 0.18s ease; box-shadow: 0 2px 8px rgba(99,102,241,0.3); }
    .tl-export-btn:hover { box-shadow: 0 4px 14px rgba(99,102,241,0.45); transform: translateY(-1px); }
    .tl-export-ghost { background: transparent; border: 1.5px solid var(--color-border); color: var(--color-text-secondary); box-shadow: none; }
    .tl-add-btn { display: inline-flex; align-items: center; gap: 0.375rem; padding: 0.5rem 1.25rem; border-radius: 2rem; background: linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%); color: #fff; font-size: 0.875rem; font-weight: 700; text-decoration: none; border: none; box-shadow: 0 4px 16px rgba(139,92,246,0.35); transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1); }
    .tl-add-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(139,92,246,0.5); }
    .tl-type-badge { display: inline-flex; align-items: center; font-size: 0.625rem; font-weight: 700; padding: 0.175rem 0.5rem; border-radius: 99px; flex-shrink: 0; }
  `],
  template: `
    <div class="ft-page stagger">

      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #8B5CF6;">Money In &amp; Out</span>
          <h1 class="ft-page-title">Transfers</h1>
          <p style="font-size: 0.8125rem; color: var(--color-text-muted); margin-top: 0.2rem;">{{ summary().count }} entries · {{ lq.periodLabel() }}</p>
        </div>
        <a routerLink="/transfers/new" class="tl-add-btn">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Record Transfer
        </a>
      </div>

      <div class="tl-banner-wrap">
        <div class="tl-banner-bg">
          <div class="tl-banner-texture"></div>
          <div class="tl-banner-ring tl-ring-1"></div>
          <div class="tl-banner-ring tl-ring-2"></div>
        </div>
        <div class="tl-banner-content">
          <div>
            <span class="tl-banner-label">Volume moved · {{ lq.periodLabel() }}</span>
            <div class="tl-banner-amount">{{ summary().sum | currencyFormat }}</div>
            <div class="tl-kpi-row">
              <span class="tl-kpi">📊 {{ summary().count }} transfers</span>
              <span class="tl-kpi">⌀ {{ summary().avg | currencyFormat }}</span>
              <span class="tl-kpi">⬆ {{ summary().max | currencyFormat }}</span>
            </div>
          </div>
        </div>
      </div>

      <div class="ft-card" style="padding:1rem;display:flex;flex-direction:column;gap:0.75rem;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
          <span style="font-size:0.75rem;font-weight:700;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.07em;">Find &amp; filter</span>
          <div class="flex items-center gap-2">
            <button class="tl-export-btn tl-export-ghost" (click)="exportCSV()" [disabled]="!summary().count">↓ CSV</button>
            <button class="tl-export-btn" (click)="exportPDF()" [disabled]="!summary().count">↓ PDF</button>
          </div>
        </div>
        <app-list-toolbar [lq]="lq" [sorts]="sorts" [accent]="accent" searchPlaceholder="Search account, memo, amount…">
          <div style="width:13rem;">
            <app-select-dropdown [accent]="accent" [options]="typeOptions" placeholder="All types"
              [ngModel]="lq.getFilter('transferType') ?? ''" (changed)="lq.setFilter('transferType', $event)" />
          </div>
          <input type="number" class="ft-input" style="width:6.5rem;padding:0.5rem 0.625rem;font-size:0.82rem;" placeholder="Min ₹"
                 [ngModel]="lq.getFilter('minAmount') ?? ''" (ngModelChange)="lq.setFilter('minAmount', $event)" aria-label="Minimum amount" />
          <input type="number" class="ft-input" style="width:6.5rem;padding:0.5rem 0.625rem;font-size:0.82rem;" placeholder="Max ₹"
                 [ngModel]="lq.getFilter('maxAmount') ?? ''" (ngModelChange)="lq.setFilter('maxAmount', $event)" aria-label="Maximum amount" />
        </app-list-toolbar>
      </div>

      @if (loading()) {
        <app-skeleton variant="table" />
      } @else if (transfers().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">↔️</div>
            <p class="ft-empty-title">No transfers recorded</p>
            <p class="ft-empty-sub">{{ lq.hasActiveFilters() ? 'Try adjusting your filters or period' : 'Record money movements between accounts or people' }}</p>
            @if (!lq.hasActiveFilters()) { <a routerLink="/transfers/new" class="tl-add-btn" style="margin-top:0.5rem;">Record Transfer</a> }
            @else { <button class="btn btn-ghost btn-sm" style="margin-top:0.5rem;" (click)="lq.clearAll()">Clear filters</button> }
          </div>
        </div>
      } @else {
        <div style="display:flex;align-items:center;gap:0.625rem;padding:0 0.25rem;">
          <input type="checkbox" [checked]="allOnPageSelected()" (change)="toggleSelectAll()" aria-label="Select all on page" />
          <span style="font-size:0.78rem;color:var(--color-text-muted);">Showing {{ transfers().length }} of {{ pagination().total }} · sorted by {{ activeSortLabel() }} {{ lq.sortOrder() === 'asc' ? '↑' : '↓' }}</span>
        </div>

        <div class="ft-card" style="padding:0;overflow:hidden;">
          @for (transfer of transfers(); track transfer._id) {
            <div class="tl-row" [class.sel]="selected().has(transfer._id)">
              <input type="checkbox" [checked]="selected().has(transfer._id)" (change)="toggleSelect(transfer._id)" aria-label="Select transfer" />
              <div class="tl-type-icon" [style.background]="typeColor(transfer.transferType) + '18'">{{ typeIcon(transfer.transferType) }}</div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold" style="color: var(--color-text-primary);">
                    {{ transfer.fromAccount }}<span style="color: var(--color-text-muted); font-weight: 400;"> → </span>{{ transfer.toAccount }}
                  </span>
                  <span class="tl-type-badge" [style.background]="typeColor(transfer.transferType) + '18'" [style.color]="typeColor(transfer.transferType)">{{ typeLabel(transfer.transferType) }}</span>
                </div>
                <div class="flex items-center gap-2 mt-0.5">
                  <span style="font-size: 0.6875rem; font-weight: 500; color: var(--color-text-muted);">{{ transfer.transactionDate | dateFormat:'medium' }}</span>
                  @if (transfer.notes) { <span style="font-size: 0.6875rem; color: var(--color-text-muted);">· {{ transfer.notes }}</span> }
                </div>
              </div>
              <div class="tl-right">
                <div class="tl-amount" [style.color]="typeColor(transfer.transferType)">
                  {{ transfer.transferType === 'to_person' ? '−' : transfer.transferType === 'from_person' ? '+' : '↔' }}{{ transfer.amount | currencyFormat }}
                </div>
                <div class="tl-tray">
                  <button (click)="duplicate(transfer)" class="tl-action-btn edit" ftTip="Duplicate" aria-label="Duplicate">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
                  </button>
                  <a [routerLink]="['/transfers', transfer._id, 'edit']" class="tl-action-btn edit" ftTip="Edit" aria-label="Edit">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  </a>
                  <button (click)="confirmDelete(transfer)" class="tl-action-btn delete" ftTip="Delete" aria-label="Delete">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                  </button>
                </div>
              </div>
            </div>
          }
        </div>

        <app-bulk-action-bar [count]="selected().size" (cleared)="clearSelection()">
          <button class="btn btn-danger btn-sm" (click)="bulkDelete()">Delete selected</button>
        </app-bulk-action-bar>

        @if (pagination().pages > 1) {
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium" style="color: var(--color-text-muted);">{{ (lq.page() - 1) * lq.limit() + 1 }}–{{ Math.min(lq.page() * lq.limit(), pagination().total) }} of {{ pagination().total }}</span>
            <div class="flex items-center gap-1">
              <button class="btn btn-secondary btn-sm" [disabled]="lq.page() === 1" (click)="lq.prevPage()">‹ Prev</button>
              <span class="text-sm" style="padding:0 0.5rem;color:var(--color-text-secondary);">{{ lq.page() }} / {{ pagination().pages }}</span>
              <button class="btn btn-secondary btn-sm" [disabled]="lq.page() >= pagination().pages" (click)="lq.nextPage()">Next ›</button>
            </div>
          </div>
        }
      }
    </div>

    @if (showDeleteConfirm()) {
      <app-confirm-dialog [config]="deleteConfig" (confirmed)="deleteTransfer()" (cancelled)="showDeleteConfirm.set(false)" />
    }
  `,
})
export class TransferListComponent {
  private readonly transferService = inject(TransferService);
  private readonly toast = inject(ToastService);
  private readonly pdfExport = inject(PdfExportService);

  readonly accent = '#8B5CF6';
  readonly Math = Math;

  readonly typeOptions: SelectOption[] = [
    { value: 'own_account', label: '🏦 Own account' },
    { value: 'to_person', label: '↗️ Sent to person' },
    { value: 'from_person', label: '↙️ Received from person' },
  ];

  readonly sorts: SortOption[] = [
    { value: 'transactionDate', label: 'Date' },
    { value: 'amount', label: 'Amount' },
    { value: 'createdAt', label: 'Recently added' },
    { value: 'fromAccount', label: 'From' },
    { value: 'toAccount', label: 'To' },
  ];

  readonly lq = createListQuery({
    defaultSort: 'transactionDate',
    defaultPeriod: 'month',
    pageSize: 15,
    filterKeys: ['transferType', 'minAmount', 'maxAmount'],
    labelFor: (key, value) => {
      switch (key) {
        case 'transferType': return this.typeLabel(value as TransferType);
        case 'minAmount': return `≥ ${value}`;
        case 'maxAmount': return `≤ ${value}`;
        default: return `${key}: ${value}`;
      }
    },
  });

  private readonly result = signal<ListResult<Transfer>>(EMPTY);
  readonly loading = signal(false);
  readonly selected = signal<Set<string>>(new Set());
  readonly showDeleteConfirm = signal(false);
  private readonly reloadTick = signal(0);
  private transferToDelete: string | null = null;

  readonly transfers = computed(() => this.result().items);
  readonly summary = computed<ListSummary>(() => this.result().summary);
  readonly pagination = computed<PaginationMeta>(() => this.result().pagination);
  readonly allOnPageSelected = computed(() => this.transfers().length > 0 && this.transfers().every(t => this.selected().has(t._id)));
  readonly activeSortLabel = computed(() => this.sorts.find(s => s.value === this.lq.sortBy())?.label ?? 'date');

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Transfer', message: 'Are you sure you want to delete this transfer? It will be moved to Trash.',
    confirmLabel: 'Delete', cancelLabel: 'Cancel', isDanger: true,
  };

  constructor() {
    toObservable(computed(() => ({ params: this.lq.params(), _tick: this.reloadTick() }))).pipe(
      tap(() => this.loading.set(true)),
      switchMap(({ params }) => this.transferService.list(params).pipe(
        catchError(() => { this.toast.error('Failed to load transfers'); return of(EMPTY); }))),
      takeUntilDestroyed(),
    ).subscribe(res => { this.result.set(res); this.loading.set(false); });
  }

  private reload(): void { this.reloadTick.update(n => n + 1); }

  toggleSelect(id: string): void {
    this.selected.update(s => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  }
  toggleSelectAll(): void {
    this.selected.update(s => {
      if (this.allOnPageSelected()) return new Set();
      const next = new Set(s); this.transfers().forEach(t => next.add(t._id)); return next;
    });
  }
  clearSelection(): void { this.selected.set(new Set()); }

  confirmDelete(transfer: Transfer): void { this.transferToDelete = transfer._id; this.showDeleteConfirm.set(true); }

  deleteTransfer(): void {
    if (!this.transferToDelete) return;
    this.showDeleteConfirm.set(false);
    const id = this.transferToDelete; this.transferToDelete = null;
    this.transferService.deleteTransfer(id).subscribe({
      next: () => { this.toast.success('Transfer deleted'); this.reload(); },
      error: () => this.toast.error('Failed to delete transfer'),
    });
  }

  bulkDelete(): void {
    const ids = [...this.selected()];
    if (!ids.length) return;
    forkJoin(ids.map(id => this.transferService.deleteTransfer(id))).subscribe({
      next: () => { this.toast.success(`Deleted ${ids.length} transfer${ids.length === 1 ? '' : 's'}`); this.clearSelection(); this.reload(); },
      error: () => this.toast.error('Some deletions failed'),
    });
  }

  duplicate(t: Transfer): void {
    const copy: Partial<Transfer> = {
      amount: t.amount, fromAccount: t.fromAccount, toAccount: t.toAccount,
      transferType: t.transferType, transactionDate: new Date().toISOString(), notes: t.notes,
    };
    this.transferService.createTransfer(copy).subscribe({
      next: () => { this.toast.success('Transfer duplicated'); this.reload(); },
      error: () => this.toast.error('Failed to duplicate'),
    });
  }

  private fetchAllMatching() {
    const total = this.pagination().total || this.transfers().length;
    const per = 100;
    const pages = Math.max(1, Math.ceil(total / per));
    const calls = Array.from({ length: pages }, (_, i) =>
      this.transferService.list({ ...this.lq.params(), page: i + 1, limit: per }).pipe(map(r => r.items)));
    return forkJoin(calls).pipe(map(chunks => chunks.flat()));
  }

  exportPDF(): void {
    this.fetchAllMatching().subscribe(rows => {
      if (!rows.length) return;
      this.pdfExport.exportTransfers(rows, `Transfers · ${this.lq.periodLabel()}`);
      this.toast.success(`PDF · ${rows.length} transfers`);
    });
  }
  exportCSV(): void { this.fetchAllMatching().subscribe(rows => this.downloadCSV(rows)); }

  private downloadCSV(rows: Transfer[]): void {
    if (!rows.length) return;
    const header = ['Date', 'From', 'To', 'Type', 'Amount', 'Notes'];
    const lines = rows.map(t => [
      new Date(t.transactionDate).toLocaleDateString(),
      `"${t.fromAccount.replace(/"/g, '""')}"`,
      `"${t.toAccount.replace(/"/g, '""')}"`,
      this.typeLabel(t.transferType),
      t.amount.toFixed(2),
      `"${(t.notes ?? '').replace(/"/g, '""')}"`,
    ].join(','));
    const csv = [header.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `transfers_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
    this.toast.success(`CSV · ${rows.length} transfers`);
  }

  typeIcon(type: TransferType): string { return type === 'own_account' ? '🏦' : type === 'to_person' ? '↗️' : '↙️'; }
  typeColor(type: TransferType): string { return type === 'own_account' ? '#8B5CF6' : type === 'to_person' ? '#F97316' : '#10B981'; }
  typeLabel(type: TransferType): string { return type === 'own_account' ? 'Own account' : type === 'to_person' ? 'Sent out' : 'Received'; }
}

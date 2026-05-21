import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TransferService } from '../services/transfer.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SearchInputComponent } from '../../../shared/components/search-input/search-input.component';
import { SelectDropdownComponent, SelectOption } from '../../../shared/components/select-dropdown/select-dropdown.component';
import { DateRangeComponent } from '../../../shared/components/date-range/date-range.component';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { DateFormatPipe } from '../../../shared/pipes/date-format.pipe';
import { Transfer, PaginationMeta, ConfirmDialogConfig, TransferType } from '../../../shared/types/index';
import { PdfExportService } from '../../../core/services/pdf-export.service';

@Component({
  selector: 'app-transfer-list',
  standalone: true,
  imports: [
    RouterLink, FormsModule,
    SkeletonComponent, EmptyStateComponent, ConfirmDialogComponent,
    SearchInputComponent, SelectDropdownComponent, DateRangeComponent,
    CurrencyFormatPipe, DateFormatPipe,
  ],
  styles: [`
    /* ── Banner ──────────────────────────────────────────────── */
    .tl-banner-wrap { position: relative; border-radius: 1.5rem; z-index: 2; }
    .tl-banner-bg {
      position: absolute;
      inset: 0;
      border-radius: 1.5rem;
      overflow: hidden;
      z-index: 0;
      background: linear-gradient(135deg, #7C3AED 0%, #4C1D95 55%, #3B0764 100%);
    }
    .tl-banner-texture {
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(255,255,255,0.055) 1px, transparent 1px);
      background-size: 22px 22px;
      pointer-events: none;
    }
    .tl-banner-ring {
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      border: 1.5px solid rgba(255,255,255,0.12);
      animation: tlFloat 11s ease-in-out infinite;
    }
    .tl-ring-1 { width: 320px; height: 320px; top: -90px; right: -90px; animation-duration: 12s; }
    .tl-ring-2 { width: 200px; height: 200px; top: -30px; right: -20px; animation-duration: 9s; animation-delay: -4s; }
    .tl-ring-3 { width: 140px; height: 140px; bottom: -55px; left: -45px; border-color: rgba(255,255,255,0.07); animation-duration: 15s; animation-delay: -7s; }
    @keyframes tlFloat {
      0%,100% { transform: translate(0,0) rotate(0deg); }
      33% { transform: translate(4px,-7px) rotate(5deg); }
      66% { transform: translate(-4px,4px) rotate(-4deg); }
    }
    .tl-banner-content {
      position: relative;
      z-index: 10;
      padding: 1.75rem 2rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
      flex-wrap: wrap;
    }
    .tl-banner-label {
      font-size: 0.625rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.65);
      margin-bottom: 0.5rem;
      display: block;
    }
    .tl-banner-amount {
      font-family: 'JetBrains Mono', monospace;
      font-size: 2.25rem;
      font-weight: 800;
      color: #fff;
      letter-spacing: -0.04em;
      line-height: 1;
    }
    .tl-kpi-row {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-top: 0.875rem;
      flex-wrap: wrap;
    }
    .tl-kpi {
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
    .tl-type-stats {
      display: flex;
      gap: 1.25rem;
      flex-shrink: 0;
    }
    .tl-type-stat { text-align: center; }
    .tl-type-label {
      font-size: 0.6rem;
      font-weight: 600;
      color: rgba(255,255,255,0.6);
      margin-bottom: 2px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    .tl-type-value {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.125rem;
      font-weight: 800;
      color: #fff;
    }

    /* ── Filter Card ─────────────────────────────────────────── */
    .tl-filter-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.125rem 1.25rem;
    }
    .tl-filter-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 0.875rem;
      flex-wrap: wrap;
    }
    .tl-filter-label {
      font-size: 0.625rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }
    .tl-export-btn {
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      border: none;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      font-size: 0.7rem;
      font-weight: 700;
      color: #fff;
      cursor: pointer;
      transition: all 0.18s ease;
      box-shadow: 0 2px 8px rgba(99,102,241,0.3);
    }
    .tl-export-btn:hover { box-shadow: 0 4px 14px rgba(99,102,241,0.45); transform: translateY(-1px); }

    /* ── List Rows ───────────────────────────────────────────── */
    .tl-list-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      overflow: hidden;
    }
    .tl-row {
      position: relative;
      display: flex;
      align-items: center;
      gap: 0.875rem;
      padding: 0.875rem 1.25rem;
      border-top: 1px solid var(--color-border);
      transition: background 0.15s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), padding-left 0.18s ease;
    }
    .tl-row:first-child { border-top: none; }
    .tl-row::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 3px;
      background: #8B5CF6;
      transform: scaleY(0);
      transform-origin: center;
      transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
      border-radius: 0 2px 2px 0;
    }
    .tl-row:hover { background: rgba(139,92,246,0.04); padding-left: 1.5rem; }
    .tl-row:hover::before { transform: scaleY(1); }
    .tl-type-icon {
      width: 2.5rem;
      height: 2.5rem;
      border-radius: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
      flex-shrink: 0;
      transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
    }
    .tl-row:hover .tl-type-icon { transform: scale(1.1) rotate(-5deg); }
    .tl-amount {
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.9375rem;
      font-weight: 700;
      letter-spacing: -0.025em;
      flex-shrink: 0;
      transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
    }
    .tl-row:hover .tl-amount { transform: scale(1.04); }
    .tl-actions {
      display: flex;
      align-items: center;
      gap: 0.25rem;
      opacity: 0;
      flex-shrink: 0;
      transition: opacity 0.18s ease;
    }
    .tl-row:hover .tl-actions { opacity: 1; }
    .tl-action-btn {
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
    .tl-action-btn.edit:hover { border-color: rgba(139,92,246,0.4); color: #8B5CF6; background: rgba(139,92,246,0.08); }
    .tl-action-btn.delete:hover { border-color: rgba(239,68,68,0.4); color: #EF4444; background: rgba(239,68,68,0.08); }

    /* ── Pagination / Add btn ────────────────────────────────── */
    .tl-page-btn {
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
    .tl-page-btn:hover:not(:disabled) { border-color: rgba(139,92,246,0.35); color: #8B5CF6; }
    .tl-page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .tl-add-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.5rem 1.25rem;
      border-radius: 2rem;
      background: linear-gradient(135deg, #7C3AED 0%, #8B5CF6 100%);
      color: #fff;
      font-size: 0.875rem;
      font-weight: 700;
      text-decoration: none;
      border: none;
      box-shadow: 0 4px 16px rgba(139,92,246,0.35);
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    .tl-add-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(139,92,246,0.5); }
    .tl-type-badge {
      display: inline-flex;
      align-items: center;
      font-size: 0.625rem;
      font-weight: 700;
      padding: 0.175rem 0.5rem;
      border-radius: 99px;
      flex-shrink: 0;
    }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #8B5CF6;">Transactions</span>
          <h1 class="ft-page-title">Transfers</h1>
          <p style="font-size: 0.8125rem; color: var(--color-text-muted); margin-top: 0.2rem;">{{ pagination()?.total ?? 0 }} total entries</p>
        </div>
        <a routerLink="/transfers/new" class="tl-add-btn">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Record Transfer
        </a>
      </div>

      <!-- Violet gradient banner -->
      @if (!isLoading() && transfers().length > 0) {
        <div class="tl-banner-wrap">
          <div class="tl-banner-bg">
            <div class="tl-banner-texture"></div>
            <div class="tl-banner-ring tl-ring-1"></div>
            <div class="tl-banner-ring tl-ring-2"></div>
            <div class="tl-banner-ring tl-ring-3"></div>
          </div>
          <div class="tl-banner-content">
            <div>
              <span class="tl-banner-label">Total Transferred · This View</span>
              <div class="tl-banner-amount">{{ totalAmount() | currencyFormat }}</div>
              <div class="tl-kpi-row">
                <span class="tl-kpi">📊 {{ transfers().length }} entries</span>
              </div>
            </div>
            <div class="tl-type-stats">
              <div class="tl-type-stat">
                <p class="tl-type-label">Own Account</p>
                <p class="tl-type-value">{{ countByType('own_account') }}</p>
              </div>
              <div class="tl-type-stat">
                <p class="tl-type-label">Sent Out</p>
                <p class="tl-type-value">{{ countByType('to_person') }}</p>
              </div>
              <div class="tl-type-stat">
                <p class="tl-type-label">Received</p>
                <p class="tl-type-value">{{ countByType('from_person') }}</p>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Filters card -->
      <div class="tl-filter-card">
        <div class="tl-filter-header">
          <span class="tl-filter-label">Filters</span>
          @if (transfers().length > 0) {
            <button class="tl-export-btn" (click)="exportPDF()">↓ PDF</button>
          }
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <app-search-input [(ngModel)]="searchQuery" (searched)="onSearch()" placeholder="Search by account or memo…" />
          <app-select-dropdown [(ngModel)]="selectedType" (changed)="onFilterChange()" [options]="typeOptions" placeholder="All Types" />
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
      } @else if (transfers().length === 0) {
        <div class="ft-card">
          <app-empty-state
            icon="↔️"
            title="No transfers recorded"
            description="Record money movements between accounts or people"
          >
            <a routerLink="/transfers/new" class="tl-add-btn">Record Transfer</a>
          </app-empty-state>
        </div>
      } @else {
        <div class="tl-list-card">
          @for (transfer of transfers(); track transfer._id) {
            <div class="tl-row">
              <div class="tl-type-icon" [style.background]="typeColor(transfer.transferType) + '18'">
                {{ typeIcon(transfer.transferType) }}
              </div>

              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-sm font-semibold" style="color: var(--color-text-primary);">
                    {{ transfer.fromAccount }}
                    <span style="color: var(--color-text-muted); font-weight: 400;"> → </span>
                    {{ transfer.toAccount }}
                  </span>
                  <span class="tl-type-badge"
                    [style.background]="typeColor(transfer.transferType) + '18'"
                    [style.color]="typeColor(transfer.transferType)">
                    {{ typeLabel(transfer.transferType) }}
                  </span>
                </div>
                <div class="flex items-center gap-2 mt-0.5">
                  <span style="font-size: 0.6875rem; font-weight: 500; color: var(--color-text-muted);">
                    {{ transfer.transactionDate | dateFormat:'medium' }}
                  </span>
                  @if (transfer.notes) {
                    <span style="font-size: 0.6875rem; color: var(--color-text-muted);">· {{ transfer.notes }}</span>
                  }
                </div>
              </div>

              <div class="tl-amount" [style.color]="typeColor(transfer.transferType)">
                {{ transfer.transferType === 'to_person' ? '−' : transfer.transferType === 'from_person' ? '+' : '↔' }}{{ transfer.amount | currencyFormat }}
              </div>

              <div class="tl-actions">
                <a [routerLink]="['/transfers', transfer._id, 'edit']" class="tl-action-btn edit">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                </a>
                <button (click)="confirmDelete(transfer)" class="tl-action-btn delete">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
                    <path d="M10 11v6"/><path d="M14 11v6"/>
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
              <button class="tl-page-btn" [disabled]="currentPage() === 1" (click)="goToPage(currentPage() - 1)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>
                Prev
              </button>
              <button class="tl-page-btn" [disabled]="currentPage() === pagination()?.pages" (click)="goToPage(currentPage() + 1)">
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
        (confirmed)="deleteTransfer()"
        (cancelled)="showDeleteConfirm.set(false)"
      />
    }
  `,
})
export class TransferListComponent implements OnInit {
  private readonly transferService = inject(TransferService);
  private readonly toast           = inject(ToastService);
  private readonly pdfExport       = inject(PdfExportService);

  readonly transfers    = signal<Transfer[]>([]);
  readonly pagination   = signal<PaginationMeta | null>(null);
  readonly isLoading    = signal(false);
  readonly currentPage  = signal(1);
  readonly showDeleteConfirm = signal(false);

  searchQuery  = '';
  selectedType = '';
  startDate    = '';
  endDate      = '';

  private transferToDelete: string | null = null;

  readonly typeOptions: SelectOption[] = [
    { value: 'own_account', label: 'Own Account (Bank ↔ Bank)' },
    { value: 'to_person',   label: 'Sent to Person' },
    { value: 'from_person', label: 'Received from Person' },
  ];

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Transfer',
    message: 'Are you sure you want to delete this transfer record?',
    confirmLabel: 'Delete',
    isDanger: true,
  };

  readonly totalAmount = computed(() =>
    this.transfers().reduce((sum, t) => sum + t.amount, 0)
  );

  ngOnInit(): void { this.loadTransfers(); }

  private loadTransfers(): void {
    this.isLoading.set(true);
    this.transferService.getTransfers({
      page: this.currentPage(),
      limit: 15,
      search: this.searchQuery || undefined,
      transferType: this.selectedType || undefined,
      startDate: this.startDate || undefined,
      endDate: this.endDate || undefined,
    }).subscribe({
      next: result => {
        this.transfers.set(result.items);
        this.pagination.set(result.pagination);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load transfers');
      },
    });
  }

  onSearch(): void    { this.currentPage.set(1); this.loadTransfers(); }
  onFilterChange(): void { this.currentPage.set(1); this.loadTransfers(); }
  goToPage(page: number): void { this.currentPage.set(page); this.loadTransfers(); }

  countByType(type: TransferType): number {
    return this.transfers().filter(t => t.transferType === type).length;
  }

  typeIcon(type: TransferType): string {
    return type === 'own_account' ? '🏦' : type === 'to_person' ? '↗️' : '↙️';
  }

  typeColor(type: TransferType): string {
    return type === 'own_account' ? '#8B5CF6' : type === 'to_person' ? '#F97316' : '#10B981';
  }

  typeLabel(type: TransferType): string {
    return type === 'own_account' ? 'Own Account' : type === 'to_person' ? 'Sent Out' : 'Received';
  }

  exportPDF(): void {
    if (!this.transfers().length) return;
    this.pdfExport.exportTransfers(this.transfers(), 'Transfers');
    this.toast.success('PDF downloaded');
  }

  confirmDelete(transfer: Transfer): void {
    this.transferToDelete = transfer._id;
    this.showDeleteConfirm.set(true);
  }

  deleteTransfer(): void {
    if (!this.transferToDelete) return;
    this.showDeleteConfirm.set(false);
    this.transferService.deleteTransfer(this.transferToDelete).subscribe({
      next: () => {
        this.toast.success('Transfer deleted');
        this.loadTransfers();
      },
      error: () => this.toast.error('Failed to delete transfer'),
    });
    this.transferToDelete = null;
  }
}

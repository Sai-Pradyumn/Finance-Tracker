import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass, NgStyle, DecimalPipe } from '@angular/common';
import { map } from 'rxjs';
import { ReportService, MonthlyReport } from './services/report.service';
import { ToastService } from '../../core/services/toast.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { IncomeService } from '../income/services/income.service';
import { jsPDF } from 'jspdf';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { MonthYearPickerComponent } from '../../shared/components/month-year-picker/month-year-picker.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { ClickableDirective } from '../../shared/directives/clickable.directive';
import { localIsoDate } from '../../shared/utils/date.utils';
import { Expense, Income, getCategoryById } from '../../shared/types/index';

const RPT_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [FormsModule, NgClass, NgStyle, DecimalPipe, SkeletonComponent, EmptyStateComponent, MonthYearPickerComponent, CurrencyFormatPipe, ProgressBarComponent, ClickableDirective],
  styles: [`
    .rpt-stat { cursor: pointer; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s ease, border-color 0.2s ease; }
    .rpt-stat:hover { transform: translateY(-3px); box-shadow: 0 12px 32px rgba(0,0,0,0.12); }
    .rpt-stat:focus-visible { outline: 2px solid #6366F1; outline-offset: 2px; }
    .rpt-cat-row { cursor: pointer; border-radius: 0.625rem; padding: 0.3rem; margin: -0.3rem; transition: background 0.15s ease; }
    .rpt-cat-row:hover { background: var(--color-bg-secondary); }
    .rpt-cat-row:focus-visible { outline: 2px solid #6366F1; outline-offset: 2px; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color:#FF5C5C;">Insights</span>
          <h1 class="ft-page-title">Reports</h1>
          <p style="font-size:0.875rem;color:var(--color-text-muted);margin-top:0.25rem;">Monthly financial summaries and exports</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap flex-shrink-0">
          <button class="btn btn-secondary flex items-center gap-2" (click)="exportReport('expenses')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Expenses
          </button>
          <button class="btn btn-secondary flex items-center gap-2" (click)="exportReport('income')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Income
          </button>
          <button class="btn btn-primary flex items-center gap-2" style="background: #FF5C5C; box-shadow: 0 4px 16px rgba(255,92,92,0.3);" (click)="exportReport('all')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Export All
          </button>
          <button class="btn btn-primary flex items-center gap-2" style="background:linear-gradient(135deg,#6366f1,#8b5cf6);box-shadow:0 4px 16px rgba(99,102,241,0.3);min-width:120px;"
            (click)="exportPDF()" [disabled]="!report() || isExportingPDF()">
            @if (isExportingPDF()) {
              <span style="width:13px;height:13px;border:2px solid rgba(255,255,255,0.4);border-top-color:#fff;border-radius:50%;display:inline-block;animation:spin 0.7s linear infinite;"></span>
              Generating…
            } @else {
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/>
              </svg>
              PDF Report
            }
          </button>
        </div>
      </div>

      <!-- ── Period selector ── -->
      <app-month-year-picker
        [month]="selectedMonth"
        [year]="selectedYear"
        label="Report for:"
        (monthChange)="selectedMonth = $event"
        (yearChange)="selectedYear = $event"
        (changed)="loadReport()"
      >
        <label class="flex items-center gap-2 cursor-pointer" style="margin-left: auto; font-size: 0.8125rem; color: var(--color-text-secondary); flex-shrink: 0;">
          <input type="checkbox" [(ngModel)]="showComparison" (ngModelChange)="loadReport()" style="accent-color: #FF5C5C; width: 1rem; height: 1rem;" />
          Compare with previous month
        </label>
      </app-month-year-picker>

      @if (isLoading()) {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          @for (i of [1,2,3,4]; track i) {
            <app-skeleton variant="card" />
          }
        </div>
      } @else if (!report()) {
        <div class="ft-card">
          <app-empty-state
            icon="📋"
            title="No data for this period"
            description="Add expenses or income for this month to generate a report"
          />
        </div>
      } @else {

        <!-- ── Stat cards ── -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">

          <!-- Total Income -->
          <div class="ft-card rpt-stat" ftClickable aria-label="View income transactions" style="display:flex;flex-direction:column;gap:0.5rem;"
            (click)="openIncomeDrill()">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background: rgba(22,163,74,0.1);">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#16A34A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>
                </svg>
              </div>
              <span class="badge badge-green">Income</span>
            </div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:#16A34A;">{{ report()!.totalIncome | currencyFormat }}</div>
            <span class="ft-page-eyebrow" style="color:var(--color-text-muted);">Total Income</span>
            @if (showComparison && report()!.previousMonth) {
              <div class="text-xs font-semibold" [style.color]="incomeChange() >= 0 ? '#16A34A' : '#DC2626'">
                {{ incomeChange() >= 0 ? '▲' : '▼' }} {{ Math.abs(incomeChange()) | number:'1.0-0' }}% vs last month
              </div>
            }
          </div>

          <!-- Total Expenses -->
          <div class="ft-card rpt-stat" ftClickable aria-label="View expense transactions" style="display:flex;flex-direction:column;gap:0.5rem;"
            (click)="openExpensesDrill()">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background: rgba(255,92,92,0.1);">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>
                </svg>
              </div>
              <span class="badge badge-red">Expenses</span>
            </div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:#FF5C5C;">{{ report()!.totalExpenses | currencyFormat }}</div>
            <span class="ft-page-eyebrow" style="color:var(--color-text-muted);">Total Expenses</span>
            @if (showComparison && report()!.previousMonth) {
              <div class="text-xs font-semibold" [style.color]="expenseChange() <= 0 ? '#16A34A' : '#DC2626'">
                {{ expenseChange() >= 0 ? '▲' : '▼' }} {{ Math.abs(expenseChange()) | number:'1.0-0' }}% vs last month
              </div>
            }
          </div>

          <!-- Net Savings -->
          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background: rgba(99,102,241,0.1);">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M20 12V22H4V12"/><path d="M22 7H2v5h20V7z"/><path d="M12 22V7"/>
                  <path d="M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z"/>
                </svg>
              </div>
              <span class="badge"
                [style.background]="(report()!.netSavings >= 0 ? '#16A34A' : '#DC2626') + '18'"
                [style.color]="report()!.netSavings >= 0 ? '#16A34A' : '#DC2626'"
                [style.border]="'1px solid ' + (report()!.netSavings >= 0 ? '#16A34A' : '#DC2626') + '30'">
                {{ report()!.netSavings >= 0 ? 'Positive' : 'Negative' }}
              </span>
            </div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;" [style.color]="report()!.netSavings >= 0 ? '#16A34A' : '#DC2626'">
              {{ report()!.netSavings | currencyFormat }}
            </div>
            <span class="ft-page-eyebrow" style="color:var(--color-text-muted);">Net Savings</span>
          </div>

          <!-- Savings Rate -->
          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background: rgba(245,158,11,0.1);">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                </svg>
              </div>
              <span [ngClass]="report()!.savingsRate >= 20 ? 'badge badge-green' : report()!.savingsRate >= 0 ? 'badge badge-yellow' : 'badge badge-red'">
                {{ report()!.savingsRate >= 20 ? 'Great' : report()!.savingsRate >= 10 ? 'Good' : 'Low' }}
              </span>
            </div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;"
              [style.color]="report()!.savingsRate >= 20 ? '#16A34A' : report()!.savingsRate >= 0 ? '#D97706' : '#DC2626'">
              {{ report()!.savingsRate | number:'1.0-0' }}%
            </div>
            <span class="ft-page-eyebrow" style="color:var(--color-text-muted);">Savings Rate</span>
          </div>
        </div>

        <!-- ── Category breakdown ── -->
        <div class="ft-card">
          <div class="ft-section-head">
            <div>
              <div class="ft-section-title">Expense Breakdown</div>
              <div class="ft-section-sub">By category this month</div>
            </div>
            <span class="badge badge-gray">{{ report()!.categoryBreakdown.length }} categories</span>
          </div>

          @if (report()!.categoryBreakdown.length === 0) {
            <app-empty-state icon="📊" title="No category data" />
          } @else {
            <div class="space-y-3">
              @for (cat of report()!.categoryBreakdown; track cat.categoryId) {
                <div class="flex items-center gap-3 rpt-cat-row" ftClickable
                  [attr.aria-label]="'View transactions for ' + cat.categoryName"
                  (click)="openExpensesDrill(cat.categoryId, cat.categoryName)">
                  <div class="w-9 h-9 rounded-xl flex items-center justify-center text-base flex-shrink-0"
                    [ngStyle]="{ background: getCategoryColor(cat.categoryId) + '18' }">
                    {{ getCategoryIcon(cat.categoryId) }}
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="flex justify-between items-baseline mb-1.5">
                      <div class="flex items-center gap-2 min-w-0">
                        <span style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary); truncate;">{{ cat.categoryName }}</span>
                        <span style="font-size: 0.6875rem; color: var(--color-text-muted); flex-shrink: 0;">{{ cat.count }} txns</span>
                      </div>
                      <span style="font-size: 0.8125rem; font-weight: 700; font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary); white-space: nowrap; margin-left: 0.5rem;">
                        {{ cat.total | currencyFormat }}
                        <span style="font-size: 0.6875rem; font-weight: 400; color: var(--color-text-muted);">&nbsp;· {{ cat.percentage | number:'1.0-0' }}%</span>
                      </span>
                    </div>
                    <app-progress-bar [percentage]="cat.percentage" [color]="getCategoryColor(cat.categoryId)" [showLabel]="false"></app-progress-bar>
                  </div>
                </div>
              }
            </div>
          }
        </div>

        <!-- ── Month comparison ── -->
        @if (showComparison && report()!.previousMonth) {
          <div class="ft-card">
            <div class="ft-section-head"><div><div class="ft-section-title">Month-over-Month Comparison</div></div></div>
            <div class="grid grid-cols-3 gap-4">
              <div class="rounded-2xl p-4 text-center" style="background: var(--color-bg-secondary); border: 1px solid var(--color-border);">
                <div style="font-size: 0.6875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.07em; color: var(--color-text-muted); margin-bottom: 0.5rem;">Income</div>
                <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 800; line-height: 1;"
                  [style.color]="incomeChange() >= 0 ? '#16A34A' : '#DC2626'">
                  {{ incomeChange() >= 0 ? '+' : '' }}{{ incomeChange() | number:'1.0-0' }}%
                </div>
              </div>
              <div class="rounded-2xl p-4 text-center" style="background: var(--color-bg-secondary); border: 1px solid var(--color-border);">
                <div style="font-size: 0.6875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.07em; color: var(--color-text-muted); margin-bottom: 0.5rem;">Expenses</div>
                <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 800; line-height: 1;"
                  [style.color]="expenseChange() <= 0 ? '#16A34A' : '#DC2626'">
                  {{ expenseChange() >= 0 ? '+' : '' }}{{ expenseChange() | number:'1.0-0' }}%
                </div>
              </div>
              <div class="rounded-2xl p-4 text-center" style="background: var(--color-bg-secondary); border: 1px solid var(--color-border);">
                <div style="font-size: 0.6875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.07em; color: var(--color-text-muted); margin-bottom: 0.5rem;">Savings</div>
                <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 800; line-height: 1;"
                  [style.color]="savingsChange() >= 0 ? '#16A34A' : '#DC2626'">
                  {{ savingsChange() >= 0 ? '+' : '' }}{{ savingsChange() | number:'1.0-0' }}%
                </div>
              </div>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class ReportsComponent implements OnInit {
  private readonly reportService = inject(ReportService);
  private readonly toast = inject(ToastService);
  private readonly drill = inject(DrillDownService);
  private readonly expenseService = inject(ExpenseService);
  private readonly incomeService = inject(IncomeService);

  readonly report = signal<MonthlyReport | null>(null);
  readonly isLoading = signal(false);
  readonly isExportingPDF = signal(false);

  selectedMonth = new Date().getMonth() + 1;
  selectedYear = new Date().getFullYear();
  showComparison = false;

  readonly Math = Math;

  ngOnInit(): void {
    this.loadReport();
  }

  loadReport(): void {
    this.isLoading.set(true);
    this.reportService.getMonthlyReport(this.selectedYear, this.selectedMonth).subscribe({
      next: data => {
        this.report.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.report.set(null);
        this.isLoading.set(false);
        this.toast.error('Failed to load report');
      },
    });
  }

  exportReport(type: 'expenses' | 'income' | 'all'): void {
    const year = this.selectedYear;
    const month = this.selectedMonth;
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = localIsoDate(new Date(year, month, 0));
    this.reportService.exportCSV(startDate, endDate, type);
    this.toast.success(`Exporting ${type} data...`);
  }

  exportPDF(): void {
    const r = this.report();
    if (!r || this.isExportingPDF()) return;
    this.isExportingPDF.set(true);

    setTimeout(() => {
      try {
        this.buildPDF(r);
        this.toast.success('Premium PDF report downloaded!');
      } catch {
        this.toast.error('PDF generation failed');
      } finally {
        this.isExportingPDF.set(false);
      }
    }, 60);
  }

  private buildPDF(r: MonthlyReport): void {
    const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const fmt = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
    const monthLabel = `${MONTH_NAMES[r.month - 1]} ${r.year}`;
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();

    const RED: [number,number,number]    = [255, 92, 92];
    const GREEN: [number,number,number]  = [22, 163, 74];
    const BLUE: [number,number,number]   = [99, 102, 241];
    const DARK: [number,number,number]   = [15, 23, 42];
    const MUTED: [number,number,number]  = [100, 116, 139];
    const LIGHT: [number,number,number]  = [248, 250, 252];

    const addWatermark = () => {
      doc.saveGraphicsState();
      doc.setTextColor(200, 200, 200);
      doc.setFontSize(52);
      doc.setFont('helvetica', 'bold');
      (doc as unknown as { setGState: (state: unknown) => void }).setGState(
        new (doc as unknown as { GState: new (opts: { opacity: number }) => unknown }).GState({ opacity: 0.06 })
      );
      doc.text('FINANCE TRACKER', W / 2, H / 2 + 10, { align: 'center', angle: 45 });
      doc.restoreGraphicsState();
    };

    const addFooter = (page: number, total: number) => {
      doc.setTextColor(...MUTED);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.line(14, H - 12, W - 14, H - 12);
      doc.setDrawColor(...MUTED);
      doc.text(`FinanceTracker · ${today}`, 14, H - 7);
      doc.text(`Page ${page} of ${total}`, W - 14, H - 7, { align: 'right' });
    };

    // ══════════════════════════════════════════════════════
    // PAGE 1 — COVER
    // ══════════════════════════════════════════════════════
    // Full-page brand background
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, W, H, 'F');

    // Accent stripe
    doc.setFillColor(...RED);
    doc.rect(0, 0, 6, H, 'F');

    // Decorative circle top-right
    doc.setFillColor(255, 92, 92);
    (doc as unknown as { saveGraphicsState: () => void }).saveGraphicsState();
    doc.setFillColor(30, 41, 59);
    doc.circle(W + 10, -10, 55, 'F');
    doc.setFillColor(255, 92, 92);
    doc.circle(W + 10, -10, 38, 'F');
    doc.restoreGraphicsState();

    // FinanceTracker brand
    doc.setTextColor(255, 92, 92);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('FINANCETRACKER', 18, 28);

    // Divider
    doc.setDrawColor(255, 92, 92);
    doc.setLineWidth(0.3);
    doc.line(18, 32, W - 18, 32);

    // Report title
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(32);
    doc.text('Monthly', 18, 80);
    doc.setFontSize(32);
    doc.text('Financial', 18, 96);
    doc.setTextColor(...RED);
    doc.setFontSize(32);
    doc.text('Report', 18, 112);

    // Month badge
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(18, 122, 70, 12, 2, 2, 'F');
    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(monthLabel.toUpperCase(), 53, 130, { align: 'center' });

    // KPI summary preview on cover
    const coverKpis = [
      { label: 'Income',   val: fmt(r.totalIncome),   color: GREEN },
      { label: 'Expenses', val: fmt(r.totalExpenses),  color: RED   },
      { label: 'Net',      val: fmt(r.netSavings),     color: r.netSavings >= 0 ? GREEN : RED },
      { label: 'Rate',     val: `${r.savingsRate.toFixed(0)}%`, color: BLUE },
    ];
    const bW = (W - 36 - 12) / 4;
    coverKpis.forEach((kpi, i) => {
      const bx = 18 + i * (bW + 4);
      doc.setFillColor(30, 41, 59);
      doc.roundedRect(bx, 160, bW, 28, 2, 2, 'F');
      doc.setTextColor(...kpi.color as [number,number,number]);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(kpi.val, bx + bW / 2, 175, { align: 'center' });
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text(kpi.label.toUpperCase(), bx + bW / 2, 183, { align: 'center' });
    });

    // Generated date
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(`Generated on ${today}`, 18, H - 16);

    // ══════════════════════════════════════════════════════
    // PAGE 2 — EXECUTIVE SUMMARY
    // ══════════════════════════════════════════════════════
    doc.addPage();
    addWatermark();

    // Header bar
    doc.setFillColor(...RED);
    doc.rect(0, 0, W, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('FINANCETRACKER  ·  EXECUTIVE SUMMARY', 14, 11.5);
    doc.text(monthLabel.toUpperCase(), W - 14, 11.5, { align: 'right' });

    let y = 28;

    // Section title
    doc.setTextColor(...DARK);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Financial Overview', 14, y);
    y += 10;

    // 4 KPI boxes
    const kpis = [
      { label: 'Total Income',   value: fmt(r.totalIncome),   color: GREEN, sub: 'This month' },
      { label: 'Total Expenses', value: fmt(r.totalExpenses), color: RED,   sub: `${r.categoryBreakdown.length} categories` },
      { label: 'Net Savings',    value: fmt(r.netSavings),    color: r.netSavings >= 0 ? GREEN : RED, sub: r.netSavings >= 0 ? 'Surplus' : 'Deficit' },
      { label: 'Savings Rate',   value: `${r.savingsRate.toFixed(1)}%`, color: BLUE, sub: r.savingsRate >= 20 ? 'Excellent' : r.savingsRate >= 10 ? 'Good' : 'Needs work' },
    ];
    const kW = (W - 28 - 9) / 4;
    kpis.forEach((k, i) => {
      const x = 14 + i * (kW + 3);
      doc.setFillColor(...LIGHT);
      doc.roundedRect(x, y, kW, 28, 2, 2, 'F');
      // Color stripe left
      doc.setFillColor(...k.color as [number,number,number]);
      doc.roundedRect(x, y, 3, 28, 1, 1, 'F');
      // Label
      doc.setTextColor(...MUTED);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text(k.label.toUpperCase(), x + kW / 2, y + 8, { align: 'center' });
      // Value
      doc.setTextColor(...k.color as [number,number,number]);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(k.value, x + kW / 2, y + 18, { align: 'center' });
      // Sub
      doc.setTextColor(...MUTED);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.text(k.sub, x + kW / 2, y + 24, { align: 'center' });
    });
    y += 36;

    // Income vs Expenses Visual Bar
    doc.setTextColor(...DARK);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Income vs Expenses', 14, y);
    y += 7;

    const barMaxW = W - 28;
    const maxVal = Math.max(r.totalIncome, r.totalExpenses, 1);
    const incomeW = (r.totalIncome / maxVal) * barMaxW;
    const expenseW = (r.totalExpenses / maxVal) * barMaxW;

    // Income bar
    doc.setFillColor(220, 252, 231);
    doc.roundedRect(14, y, barMaxW, 10, 2, 2, 'F');
    doc.setFillColor(...GREEN);
    doc.roundedRect(14, y, incomeW, 10, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    if (incomeW > 20) doc.text(`Income: ${fmt(r.totalIncome)}`, 18, y + 6.5);
    y += 13;

    // Expense bar
    doc.setFillColor(254, 226, 226);
    doc.roundedRect(14, y, barMaxW, 10, 2, 2, 'F');
    doc.setFillColor(...RED);
    doc.roundedRect(14, y, expenseW, 10, 2, 2, 'F');
    doc.setTextColor(255, 255, 255);
    if (expenseW > 20) doc.text(`Expenses: ${fmt(r.totalExpenses)}`, 18, y + 6.5);
    y += 18;

    // Month comparison section (if available)
    if (r.previousMonth) {
      doc.setTextColor(...DARK);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('Month-over-Month', 14, y);
      y += 7;

      const changes = [
        { label: 'Income Change',   pct: this.incomeChange(),   positive: true  },
        { label: 'Expense Change',  pct: this.expenseChange(),  positive: false },
        { label: 'Savings Change',  pct: this.savingsChange(),  positive: true  },
      ];
      const cW = (W - 28 - 8) / 3;
      changes.forEach((c, i) => {
        const cx = 14 + i * (cW + 4);
        const good = c.positive ? c.pct >= 0 : c.pct <= 0;
        const col: [number,number,number] = good ? GREEN : RED;
        doc.setFillColor(...LIGHT);
        doc.roundedRect(cx, y, cW, 20, 2, 2, 'F');
        doc.setTextColor(...MUTED);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.text(c.label.toUpperCase(), cx + cW / 2, y + 7, { align: 'center' });
        doc.setTextColor(...col);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text(`${c.pct >= 0 ? '+' : ''}${c.pct.toFixed(1)}%`, cx + cW / 2, y + 15, { align: 'center' });
      });
      y += 28;
    }

    addFooter(2, 3);

    // ══════════════════════════════════════════════════════
    // PAGE 3 — CATEGORY BREAKDOWN
    // ══════════════════════════════════════════════════════
    doc.addPage();
    addWatermark();

    // Header bar
    doc.setFillColor(...RED);
    doc.rect(0, 0, W, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('FINANCETRACKER  ·  CATEGORY ANALYSIS', 14, 11.5);
    doc.text(monthLabel.toUpperCase(), W - 14, 11.5, { align: 'right' });

    y = 28;
    doc.setTextColor(...DARK);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('Expense Breakdown by Category', 14, y);
    y += 10;

    // Visual bar chart
    const cats = r.categoryBreakdown.slice(0, 12);
    const CHART_COLORS: [number,number,number][] = [
      [255,92,92],[99,102,241],[16,185,129],[245,158,11],[236,72,153],
      [6,182,212],[132,204,22],[249,115,22],[139,92,246],[20,184,166],
      [251,191,36],[167,139,250],
    ];
    const maxCat = cats.reduce((m, c) => Math.max(m, c.total), 0) || 1;
    const chartBarW = W - 28 - 40; // space for label on left and amount on right

    for (let i = 0; i < cats.length; i++) {
      if (y > H - 30) { doc.addPage(); addWatermark(); y = 24; }
      const cat = cats[i];
      const col = CHART_COLORS[i % CHART_COLORS.length];
      const filled = (cat.total / maxCat) * chartBarW;

      // Category label
      doc.setTextColor(...DARK);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      const catName = (cat.categoryName || cat.categoryId).slice(0, 22);
      doc.text(catName, 14, y + 5);

      // Background track
      doc.setFillColor(240, 242, 245);
      doc.roundedRect(54, y, chartBarW, 8, 2, 2, 'F');

      // Fill bar
      doc.setFillColor(...col);
      doc.roundedRect(54, y, filled, 8, 2, 2, 'F');

      // Amount
      doc.setTextColor(...DARK);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text(fmt(cat.total), W - 14, y + 5.5, { align: 'right' });

      // Percentage small tag
      doc.setTextColor(...MUTED);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6);
      doc.text(`${cat.percentage.toFixed(1)}%`, W - 14, y + 10.5, { align: 'right' });

      y += 13;
    }

    y += 6;
    // Table header
    doc.setFillColor(240, 242, 245);
    doc.rect(14, y, W - 28, 8, 'F');
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...MUTED);
    doc.text('Category', 18, y + 5.5);
    doc.text('Txns', W - 80, y + 5.5, { align: 'right' });
    doc.text('Amount', W - 50, y + 5.5, { align: 'right' });
    doc.text('Share', W - 16, y + 5.5, { align: 'right' });
    y += 9;

    doc.setFont('helvetica', 'normal');
    for (let i = 0; i < cats.length; i++) {
      if (y > H - 20) break;
      const cat = cats[i];
      const even = i % 2 === 0;
      if (even) { doc.setFillColor(250, 251, 252); doc.rect(14, y, W - 28, 7, 'F'); }
      doc.setTextColor(...DARK);
      doc.setFontSize(7.5);
      doc.text((cat.categoryName || cat.categoryId).slice(0, 30), 18, y + 5);
      doc.setTextColor(...MUTED);
      doc.text(String(cat.count), W - 80, y + 5, { align: 'right' });
      doc.setTextColor(...RED);
      doc.text(fmt(cat.total), W - 50, y + 5, { align: 'right' });
      doc.setTextColor(...BLUE);
      doc.text(`${cat.percentage.toFixed(1)}%`, W - 16, y + 5, { align: 'right' });
      y += 7;
    }

    // Final footer on all pages
    const pageCount = (doc.internal as unknown as { getNumberOfPages: () => number }).getNumberOfPages();
    for (let p = 1; p <= pageCount; p++) {
      doc.setPage(p);
      if (p === 1) continue; // cover page has its own footer
      addFooter(p, pageCount);
    }

    doc.save(`FinanceTracker_Report_${r.year}_${String(r.month).padStart(2,'0')}.pdf`);
  }

  // ── Drill-downs: every report KPI / category row opens its records ──
  private monthRange(): { startDate: string; endDate: string; label: string } {
    const startDate = new Date(this.selectedYear, this.selectedMonth - 1, 1, 0, 0, 0, 0).toISOString();
    const endDate = new Date(this.selectedYear, this.selectedMonth, 0, 23, 59, 59, 999).toISOString();
    return { startDate, endDate, label: `${RPT_MONTHS[this.selectedMonth - 1]} ${this.selectedYear}` };
  }

  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name, glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });

  private incomeRow = (i: Income): DrillRow => ({
    _id: i._id, title: i.title, amount: i.amount, date: i.transactionDate,
    subtitle: i.source, glyph: '💰', tone: '#10B981',
  });

  openExpensesDrill(categoryId?: string, categoryName?: string): void {
    const { startDate, endDate, label } = this.monthRange();
    this.drill.open({
      title: categoryName ? `${categoryName} · expenses` : `Expenses · ${label}`,
      subtitle: label,
      tone: 'coral',
      totalLabel: 'Total spent',
      hasPeriod: true,
      initialParams: categoryId ? { categoryId, startDate, endDate } : { startDate, endDate },
      sorts: [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }],
      defaultSort: categoryId ? 'amount' : 'transactionDate',
      fetch: params => this.expenseService.list(params).pipe(
        map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary }))),
      fullView: { route: '/expenses', queryParams: categoryId ? { categoryId } : { period: 'custom', from: startDate, to: endDate } },
      emptyText: 'No expenses for this selection',
    });
  }

  openIncomeDrill(): void {
    const { startDate, endDate, label } = this.monthRange();
    this.drill.open({
      title: `Income · ${label}`,
      subtitle: label,
      tone: 'teal',
      totalLabel: 'Total income',
      hasPeriod: true,
      initialParams: { startDate, endDate },
      sorts: [{ value: 'transactionDate', label: 'Date' }, { value: 'amount', label: 'Amount' }],
      defaultSort: 'transactionDate',
      fetch: params => this.incomeService.list(params).pipe(
        map(res => ({ items: res.items.map(this.incomeRow), pagination: res.pagination, summary: res.summary }))),
      fullView: { route: '/income', queryParams: { period: 'custom', from: startDate, to: endDate } },
      emptyText: 'No income for this month',
    });
  }

  incomeChange(): number {
    const r = this.report();
    if (!r?.previousMonth || r.previousMonth.totalIncome === 0) return 0;
    return ((r.totalIncome - r.previousMonth.totalIncome) / r.previousMonth.totalIncome) * 100;
  }

  expenseChange(): number {
    const r = this.report();
    if (!r?.previousMonth || r.previousMonth.totalExpenses === 0) return 0;
    return ((r.totalExpenses - r.previousMonth.totalExpenses) / r.previousMonth.totalExpenses) * 100;
  }

  savingsChange(): number {
    const r = this.report();
    if (!r?.previousMonth || r.previousMonth.netSavings === 0) return 0;
    return ((r.netSavings - r.previousMonth.netSavings) / Math.abs(r.previousMonth.netSavings)) * 100;
  }

  getCategoryColor(id: string): string {
    return getCategoryById(id)?.color ?? '#6B7280';
  }

  getCategoryIcon(id: string): string {
    return getCategoryById(id)?.icon ?? '📦';
  }
}

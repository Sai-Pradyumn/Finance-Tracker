import { Injectable } from '@angular/core';
import { jsPDF } from 'jspdf';
import { Expense, Income, Transfer } from '../../shared/types/index';
import { getCategoryById } from '../../shared/types/index';

type RGB = [number, number, number];

const RED:   RGB = [255, 92,  92];
const GREEN: RGB = [22,  163, 74];
const BLUE:  RGB = [99,  102, 241];
const DARK:  RGB = [15,  23,  42];
const MUTED: RGB = [100, 116, 139];
const LIGHT: RGB = [248, 250, 252];

@Injectable({ providedIn: 'root' })
export class PdfExportService {

  exportExpenses(items: Expense[], label = 'Expenses'): void {
    const total  = items.reduce((s, e) => s + e.amount, 0);
    const avg    = items.length ? total / items.length : 0;
    const kpis   = [
      { label: 'Total',     val: this.fmt(total), color: RED   },
      { label: 'Count',     val: String(items.length), color: BLUE  },
      { label: 'Average',   val: this.fmt(avg),   color: MUTED },
    ];
    const rows = items.map(e => [
      new Date(e.transactionDate).toLocaleDateString('en-IN'),
      e.title,
      getCategoryById(e.categoryId)?.name ?? e.categoryId,
      e.paymentMethod,
      this.fmt(e.amount),
    ]);
    this.buildPDF(`${label} Export`, ['Date','Title','Category','Method','Amount'], rows, kpis, `expenses_${this.today()}.pdf`);
  }

  exportIncome(items: Income[], label = 'Income'): void {
    const total = items.reduce((s, i) => s + i.amount, 0);
    const avg   = items.length ? total / items.length : 0;
    const kpis  = [
      { label: 'Total',   val: this.fmt(total), color: GREEN },
      { label: 'Count',   val: String(items.length), color: BLUE  },
      { label: 'Average', val: this.fmt(avg),   color: MUTED },
    ];
    const rows = items.map(i => [
      new Date(i.transactionDate).toLocaleDateString('en-IN'),
      i.title,
      i.source,
      i.isRecurring ? 'Recurring' : 'One-time',
      this.fmt(i.amount),
    ]);
    this.buildPDF(`${label} Export`, ['Date','Title','Source','Type','Amount'], rows, kpis, `income_${this.today()}.pdf`);
  }

  exportTransfers(items: Transfer[], label = 'Transfers'): void {
    const total = items.reduce((s, t) => s + t.amount, 0);
    const kpis  = [
      { label: 'Total',  val: this.fmt(total),        color: BLUE  },
      { label: 'Count',  val: String(items.length),    color: MUTED },
    ];
    const rows = items.map(t => [
      new Date(t.transactionDate).toLocaleDateString('en-IN'),
      t.fromAccount,
      t.toAccount,
      t.transferType,
      this.fmt(t.amount),
    ]);
    this.buildPDF(`${label} Export`, ['Date','From','To','Type','Amount'], rows, kpis, `transfers_${this.today()}.pdf`);
  }

  private buildPDF(
    title: string,
    headers: string[],
    rows: string[][],
    kpis: { label: string; val: string; color: RGB }[],
    filename: string,
  ): void {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const todayStr = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });

    const addWatermark = () => {
      doc.saveGraphicsState();
      (doc as unknown as { setGState: (s: unknown) => void }).setGState(
        new (doc as unknown as { GState: new (o: { opacity: number }) => unknown }).GState({ opacity: 0.05 })
      );
      doc.setTextColor(200, 200, 200);
      doc.setFontSize(48);
      doc.setFont('helvetica', 'bold');
      doc.text('FINANCE TRACKER', W / 2, H / 2, { align: 'center', angle: 45 });
      doc.restoreGraphicsState();
    };

    const addFooter = (page: number, total: number) => {
      doc.setDrawColor(...MUTED);
      doc.setLineWidth(0.2);
      doc.line(14, H - 12, W - 14, H - 12);
      doc.setTextColor(...MUTED);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.text(`FinanceTracker · ${todayStr}`, 14, H - 7);
      doc.text(`Page ${page} of ${total}`, W - 14, H - 7, { align: 'right' });
    };

    // ── COVER PAGE ──────────────────────────────────────────────────
    doc.setFillColor(...DARK);
    doc.rect(0, 0, W, H, 'F');

    // Red accent stripe
    doc.setFillColor(...RED);
    doc.rect(0, 0, 6, H, 'F');

    // Brand
    doc.setTextColor(...RED);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('FINANCETRACKER', 18, 28);
    doc.setDrawColor(...RED);
    doc.setLineWidth(0.3);
    doc.line(18, 32, W - 18, 32);

    // Title
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(28);
    doc.text(title, 18, 80);

    // Date badge
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(18, 90, 80, 10, 2, 2, 'F');
    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`Generated: ${todayStr}`, 58, 97, { align: 'center' });

    // KPI boxes
    const bW = (W - 36 - (kpis.length - 1) * 4) / kpis.length;
    kpis.forEach((kpi, i) => {
      const bx = 18 + i * (bW + 4);
      doc.setFillColor(30, 41, 59);
      doc.roundedRect(bx, 140, bW, 28, 2, 2, 'F');
      doc.setTextColor(...kpi.color);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text(kpi.val, bx + bW / 2, 154, { align: 'center' });
      doc.setTextColor(...MUTED);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text(kpi.label.toUpperCase(), bx + bW / 2, 162, { align: 'center' });
    });

    addFooter(1, 2);

    // ── DATA PAGE ───────────────────────────────────────────────────
    doc.addPage();
    doc.setFillColor(...LIGHT);
    doc.rect(0, 0, W, H, 'F');
    addWatermark();

    // Page header
    doc.setFillColor(...RED);
    doc.rect(0, 0, W, 16, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(title.toUpperCase(), W / 2, 10, { align: 'center' });

    // Table header
    const COL_X = 14;
    const COL_W = (W - 28) / headers.length;
    let y = 26;

    doc.setFillColor(30, 41, 59);
    doc.rect(14, y - 5, W - 28, 10, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    headers.forEach((h, i) => {
      doc.text(h.toUpperCase(), COL_X + i * COL_W + (i > 0 ? 2 : 0), y, { align: i === headers.length - 1 ? 'right' : 'left', maxWidth: COL_W - 2 });
    });
    y += 8;

    // Table rows
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    rows.forEach((row, ri) => {
      if (y > H - 20) {
        addFooter(2, 2);
        doc.addPage();
        doc.setFillColor(...LIGHT);
        doc.rect(0, 0, W, H, 'F');
        addWatermark();
        y = 20;
      }
      const isEven = ri % 2 === 0;
      doc.setFillColor(isEven ? 255 : 243, isEven ? 255 : 244, isEven ? 255 : 246);
      doc.rect(14, y - 4, W - 28, 8, 'F');

      doc.setTextColor(...DARK);
      row.forEach((cell, ci) => {
        const x = COL_X + ci * COL_W + (ci > 0 ? 2 : 0);
        const align = ci === row.length - 1 ? 'right' : 'left';
        doc.text(cell, x, y, { align, maxWidth: COL_W - 4 });
      });
      y += 8;
    });

    addFooter(2, 2);
    doc.save(filename);
  }

  private fmt(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  private today(): string {
    return new Date().toISOString().slice(0, 10);
  }
}

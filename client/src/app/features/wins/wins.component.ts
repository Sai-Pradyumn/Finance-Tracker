import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe, DatePipe } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { WinService, Win, WinCategory } from './win.service';

interface CategoryMeta {
  label: string;
  icon: string;
  color: string;
}

const CATEGORY_META: Record<WinCategory, CategoryMeta> = {
  bill:         { label: 'Bill',         icon: '📄', color: '#60a5fa' },
  salary:       { label: 'Salary',       icon: '💼', color: '#34d399' },
  subscription: { label: 'Subscription', icon: '🔄', color: '#a78bfa' },
  purchase:     { label: 'Purchase',     icon: '🛒', color: '#fb923c' },
  loan:         { label: 'Loan',         icon: '🏦', color: '#f472b6' },
  other:        { label: 'Other',        icon: '⭐', color: '#fbbf24' },
};

const CATEGORIES = (Object.keys(CATEGORY_META) as WinCategory[]);

@Component({
  selector: 'app-wins',
  standalone: true,
  imports: [FormsModule, DecimalPipe, DatePipe, CurrencyFormatPipe, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Hall of Fame</span>
          <h1 class="ft-page-title">Negotiation Wins</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Track every rupee you saved through smart negotiation</p>
        </div>
        <button class="btn-coral flex items-center gap-2" (click)="showForm = !showForm">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Log a Win
        </button>
      </div>

      <!-- ── Total Savings Hero ── -->
      <div class="ft-card" style="background: linear-gradient(135deg, rgba(255,92,92,0.08) 0%, rgba(255,92,92,0.02) 100%); border: 1px solid rgba(255,92,92,0.2); text-align: center; padding: 2rem;">
        <p style="font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-text-muted); margin-bottom: 0.5rem;">Total Negotiation Savings</p>
        <p style="font-family: 'JetBrains Mono', monospace; font-size: 3rem; font-weight: 700; color: #FF5C5C; letter-spacing: -0.03em; line-height: 1.1;">
          {{ totalSavings() | currencyFormat }}
        </p>
        <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.5rem;">
          across {{ wins().length }} {{ wins().length === 1 ? 'negotiation' : 'negotiations' }}
        </p>

        <!-- Streak badge -->
        @if (winsThisWeek() > 0) {
          <div style="display: inline-flex; align-items: center; gap: 0.5rem; margin-top: 1rem; padding: 0.4rem 1rem; background: rgba(251,191,36,0.15); border: 1px solid rgba(251,191,36,0.3); border-radius: 9999px;">
            <span style="font-size: 1rem;">🔥</span>
            <span style="font-size: 0.8rem; font-weight: 600; color: #fbbf24;">{{ winsThisWeek() }} win{{ winsThisWeek() > 1 ? 's' : '' }} this week!</span>
          </div>
        }
      </div>

      <!-- ── Stats Grid ── -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="ft-card">
          <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-muted); margin-bottom: 6px;">Avg Savings / Win</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 700; color: var(--color-text-primary);">
            {{ avgSavings() | currencyFormat }}
          </p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;">per negotiation</p>
        </div>
        <div class="ft-card">
          <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-muted); margin-bottom: 6px;">Best Single Win</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 700; color: #fbbf24;">
            {{ bestWin() | currencyFormat }}
          </p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;">single negotiation</p>
        </div>
        <div class="ft-card">
          <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-muted); margin-bottom: 6px;">This Month</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 700; color: #22c55e;">
            {{ winsThisMonth() }}
          </p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;">{{ savingsThisMonth() | currencyFormat }} saved</p>
        </div>
      </div>

      <!-- ── Add Win Form ── -->
      @if (showForm) {
        <div class="ft-card" style="border: 1px solid rgba(255,92,92,0.3);">
          <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); margin-bottom: 1.25rem;">
            🏆 Record a Negotiation Win
          </h2>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">

            <div class="ft-field" style="grid-column: 1 / -1;">
              <label class="ft-label">What did you negotiate?</label>
              <input class="ft-input" placeholder="e.g. Negotiated internet bill with ISP" [(ngModel)]="form.description" />
            </div>

            <div class="ft-field" style="grid-column: 1 / -1;">
              <label class="ft-label">Category</label>
              <div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">
                @for (cat of categories; track cat) {
                  <button (click)="form.category = cat"
                    style="display: flex; align-items: center; gap: 0.4rem; padding: 0.4rem 0.875rem; border-radius: 9999px; font-size: 0.8rem; font-weight: 600; border: 2px solid; cursor: pointer; transition: all 0.15s;"
                    [style.border-color]="form.category === cat ? getCategoryColor(cat) : 'var(--color-border)'"
                    [style.background]="form.category === cat ? getCategoryColor(cat) + '22' : 'transparent'"
                    [style.color]="form.category === cat ? getCategoryColor(cat) : 'var(--color-text-secondary)'">
                    <span>{{ getCategoryIcon(cat) }}</span>
                    <span>{{ getCategoryLabel(cat) }}</span>
                  </button>
                }
              </div>
            </div>

            <div class="ft-field">
              <label class="ft-label">Original Amount (₹)</label>
              <input class="ft-input" type="number" placeholder="0" [(ngModel)]="form.originalAmount" min="0" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Negotiated Amount (₹)</label>
              <input class="ft-input" type="number" placeholder="0" [(ngModel)]="form.finalAmount" min="0" />
            </div>

            @if (form.originalAmount > 0 && form.finalAmount >= 0 && form.originalAmount > form.finalAmount) {
              <div style="grid-column: 1 / -1; padding: 0.75rem 1rem; background: rgba(34,197,94,0.1); border: 1px solid rgba(34,197,94,0.25); border-radius: 10px; display: flex; align-items: center; gap: 0.5rem;">
                <span style="font-size: 1.25rem;">🎉</span>
                <div>
                  <p style="font-size: 0.8rem; font-weight: 600; color: #22c55e;">You saved {{ (form.originalAmount - form.finalAmount) | currencyFormat }}</p>
                  <p style="font-size: 0.7rem; color: var(--color-text-muted);">{{ savingsPct() | number:'1.0-1' }}% off the original price</p>
                </div>
              </div>
            }

            <div class="ft-field">
              <label class="ft-label">Date</label>
              <input class="ft-input" type="date" [(ngModel)]="form.date" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Note (optional)</label>
              <input class="ft-input" placeholder="e.g. Called retentions team" [(ngModel)]="form.note" />
            </div>
          </div>

          <div class="flex gap-3 mt-5">
            <button class="btn btn-primary" [disabled]="isSaving()" (click)="addWin()">
              @if (isSaving()) { Saving… } @else { Save Win }
            </button>
            <button class="btn btn-ghost" (click)="cancelForm()">Cancel</button>
          </div>
        </div>
      }

      <!-- ── Category Breakdown ── -->
      @if (wins().length > 0) {
        <div class="ft-card">
          <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); margin-bottom: 1rem;">
            Savings by Category
          </h2>
          <div style="display: flex; flex-direction: column; gap: 0.625rem;">
            @for (row of categoryBreakdown(); track row.category) {
              <div style="display: flex; align-items: center; gap: 0.75rem;">
                <span style="font-size: 1.25rem; flex-shrink: 0;">{{ getCategoryIcon(row.category) }}</span>
                <div style="flex: 1; min-width: 0;">
                  <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px;">
                    <span style="font-size: 0.8rem; font-weight: 600; color: var(--color-text-secondary);">{{ getCategoryLabel(row.category) }}</span>
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                      <span style="font-size: 0.7rem; color: var(--color-text-muted);">{{ row.count }} win{{ row.count > 1 ? 's' : '' }}</span>
                      <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary);">{{ row.total | currencyFormat }}</span>
                    </div>
                  </div>
                  <app-progress-bar [percentage]="row.pct" [color]="getCategoryColor(row.category)" [showLabel]="false"></app-progress-bar>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- ── Win Timeline ── -->
      <div class="ft-card">
        <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); margin-bottom: 1rem;">
          Win Timeline
        </h2>

        @if (wins().length === 0) {
          <div style="text-align: center; padding: 2.5rem; color: var(--color-text-muted);">
            <p style="font-size: 2.5rem; margin-bottom: 0.5rem;">🏆</p>
            <p style="font-size: 0.875rem;">No wins logged yet. Every negotiation counts!</p>
          </div>
        } @else {
          <div style="display: flex; flex-direction: column; gap: 0.625rem;">
            @for (win of sortedWins(); track win._id) {
              <div style="display: flex; align-items: flex-start; gap: 1rem; padding: 1rem; border-radius: 12px; border: 1px solid var(--color-border); background: var(--color-bg);">
                <div style="width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; flex-shrink: 0;"
                     [style.background]="getCategoryColor(win.category) + '20'">
                  {{ getCategoryIcon(win.category) }}
                </div>
                <div style="flex: 1; min-width: 0;">
                  <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem;">
                    <div>
                      <p style="font-size: 0.9375rem; font-weight: 600; color: var(--color-text-primary);">{{ win.description }}</p>
                      <div style="display: flex; align-items: center; gap: 0.625rem; margin-top: 0.25rem; flex-wrap: wrap;">
                        <span class="badge" [style.background]="getCategoryColor(win.category) + '20'" [style.color]="getCategoryColor(win.category)" [style.border-color]="getCategoryColor(win.category) + '40'">
                          {{ getCategoryLabel(win.category) }}
                        </span>
                        <span style="font-size: 0.75rem; color: var(--color-text-muted);">{{ win.date | date:'dd MMM yyyy' }}</span>
                      </div>
                      @if (win.note) {
                        <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 0.375rem; font-style: italic;">{{ win.note }}</p>
                      }
                    </div>
                    <div style="text-align: right; flex-shrink: 0;">
                      <p style="font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 700; color: #22c55e;">
                        +{{ (win.originalAmount - win.finalAmount) | currencyFormat }}
                      </p>
                      <p style="font-size: 0.7rem; color: var(--color-text-muted); margin-top: 2px;">
                        <span style="text-decoration: line-through;">{{ win.originalAmount | currencyFormat }}</span>
                        → {{ win.finalAmount | currencyFormat }}
                      </p>
                    </div>
                  </div>
                </div>
                <button (click)="deleteWin(win._id)"
                  style="background: none; border: none; cursor: pointer; color: var(--color-text-muted); padding: 2px; font-size: 1rem; line-height: 1; flex-shrink: 0;">&times;</button>
              </div>
            }
          </div>
        }
      </div>

    </div>
  `,
})
export class WinsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly winService = inject(WinService);

  wins = signal<Win[]>([]);
  isSaving = signal(false);
  showForm = false;
  categories = CATEGORIES;

  form: {
    description: string;
    category: WinCategory;
    originalAmount: number;
    finalAmount: number;
    date: string;
    note: string;
  } = {
    description: '',
    category: 'purchase',
    originalAmount: 0,
    finalAmount: 0,
    date: new Date().toISOString().slice(0, 10),
    note: '',
  };

  sortedWins = computed(() => [...this.wins()].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')));

  totalSavings = computed(() =>
    this.wins().reduce((sum, w) => sum + (w.originalAmount - w.finalAmount), 0)
  );

  avgSavings = computed(() =>
    this.wins().length === 0 ? 0 : this.totalSavings() / this.wins().length
  );

  bestWin = computed(() =>
    this.wins().reduce((best, w) => Math.max(best, w.originalAmount - w.finalAmount), 0)
  );

  winsThisMonth = computed(() => {
    const m = new Date().toISOString().slice(0, 7);
    return this.wins().filter(w => w.date.startsWith(m)).length;
  });

  savingsThisMonth = computed(() => {
    const m = new Date().toISOString().slice(0, 7);
    return this.wins().filter(w => w.date.startsWith(m)).reduce((s, w) => s + (w.originalAmount - w.finalAmount), 0);
  });

  winsThisWeek = computed(() => {
    const now = Date.now();
    const weekAgo = now - 7 * 86400000;
    return this.wins().filter(w => new Date(w.date).getTime() >= weekAgo).length;
  });

  categoryBreakdown = computed(() => {
    const map: Partial<Record<WinCategory, { total: number; count: number }>> = {};
    for (const w of this.wins()) {
      if (!map[w.category]) map[w.category] = { total: 0, count: 0 };
      map[w.category]!.total += w.originalAmount - w.finalAmount;
      map[w.category]!.count++;
    }
    const max = Math.max(...Object.values(map).map(v => v!.total), 1);
    return (Object.entries(map) as [WinCategory, { total: number; count: number }][])
      .sort((a, b) => b[1].total - a[1].total)
      .map(([category, v]) => ({ category, ...v, pct: (v.total / max) * 100 }));
  });

  savingsPct(): number {
    if (!this.form.originalAmount) return 0;
    return ((this.form.originalAmount - this.form.finalAmount) / this.form.originalAmount) * 100;
  }

  getCategoryIcon(cat: WinCategory): string { return CATEGORY_META[cat].icon; }
  getCategoryLabel(cat: WinCategory): string { return CATEGORY_META[cat].label; }
  getCategoryColor(cat: WinCategory): string { return CATEGORY_META[cat].color; }

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.winService.getWins().subscribe({
      next: ws => this.wins.set(ws),
      error: () => this.toast.error('Failed to load your wins'),
    });
  }

  addWin(): void {
    if (!this.form.description.trim()) { this.toast.error('Enter a description'); return; }
    if (!this.form.originalAmount || this.form.originalAmount <= 0) { this.toast.error('Enter the original amount'); return; }
    if (this.form.finalAmount < 0) { this.toast.error('Enter a valid negotiated amount'); return; }
    if (this.form.finalAmount >= this.form.originalAmount) { this.toast.error('Negotiated amount must be less than original'); return; }
    if (this.isSaving()) return;

    this.isSaving.set(true);
    this.winService.create({
      description: this.form.description.trim(),
      category: this.form.category,
      originalAmount: this.form.originalAmount,
      finalAmount: this.form.finalAmount,
      date: this.form.date,
      note: this.form.note.trim() || undefined,
    }).subscribe({
      next: win => {
        this.wins.update(ws => [win, ...ws]);
        const saved = win.originalAmount - win.finalAmount;
        this.toast.success(`Win logged! You saved ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(saved)}`);
        this.isSaving.set(false);
        this.cancelForm();
      },
      error: () => { this.isSaving.set(false); this.toast.error('Could not save your win. Please try again.'); },
    });
  }

  cancelForm(): void {
    this.showForm = false;
    this.form = {
      description: '',
      category: 'purchase',
      originalAmount: 0,
      finalAmount: 0,
      date: new Date().toISOString().slice(0, 10),
      note: '',
    };
  }

  deleteWin(id: string): void {
    const prev = this.wins();
    this.wins.update(ws => ws.filter(w => w._id !== id));   // optimistic
    this.winService.remove(id).subscribe({
      next: () => this.toast.success('Win removed'),
      error: () => { this.wins.set(prev); this.toast.error('Could not remove that win'); },
    });
  }
}

import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { InvisibleService, InvisibleItem, InvisibleCategory as ItemCategory } from './invisible.service';

interface CategoryMeta {
  label: string;
  icon: string;
  description: string;
  tooltip: string;
  color: string;
}

const CATEGORY_META: Record<ItemCategory, CategoryMeta> = {
  cashback:    {
    label: 'Cashback',
    icon: '💳',
    description: 'Credit card & UPI cashbacks',
    tooltip: 'Money returned as a percentage of your spend via credit cards, UPI apps, or debit cards. Completely free income!',
    color: '#60a5fa',
  },
  rewards:     {
    label: 'Rewards',
    icon: '🎁',
    description: 'Loyalty points monetary value',
    tooltip: 'The rupee equivalent of loyalty/reward points you\'ve earned from airlines, hotels, credit cards, or retail programs.',
    color: '#a78bfa',
  },
  employer_pf: {
    label: 'Employer PF',
    icon: '🏢',
    description: "Employer's PF contribution (equal to yours)",
    tooltip: 'Your employer contributes 12% of your basic salary to your EPF account — equal to your own contribution. This is free money that compounds tax-free.',
    color: '#34d399',
  },
  lta:         {
    label: 'LTA',
    icon: '✈️',
    description: 'Leave Travel Allowance entitlement',
    tooltip: 'LTA is a tax-free allowance your employer provides for domestic travel. You can claim it twice in a 4-year block — often overlooked!',
    color: '#fb923c',
  },
  gratuity:    {
    label: 'Gratuity',
    icon: '📈',
    description: 'Monthly gratuity accrual',
    tooltip: 'For every month of service, you accrue 15/26 × (last basic salary) as gratuity. This becomes payable after 5 years of service — it\'s a silent wealth builder.',
    color: '#fbbf24',
  },
  hra_savings: {
    label: 'HRA Savings',
    icon: '🏠',
    description: 'Tax saved via HRA',
    tooltip: 'If you pay rent and claim HRA exemption, you save tax on the exempt portion. The annual tax saved is real money staying in your pocket.',
    color: '#f472b6',
  },
  tax_refund:  {
    label: 'Tax Refund',
    icon: '💰',
    description: 'Income tax refunds',
    tooltip: 'When advance tax or TDS paid exceeds your actual tax liability, the government refunds the excess with interest. Log it here.',
    color: '#22c55e',
  },
  other:       {
    label: 'Other',
    icon: '⚡',
    description: 'Other hidden income',
    tooltip: 'Any other forms of invisible income — meal allowances, phone reimbursements, vehicle allowance, club memberships provided by employer, etc.',
    color: '#94a3b8',
  },
};

const ALL_CATEGORIES = Object.keys(CATEGORY_META) as ItemCategory[];

@Component({
  selector: 'app-invisible',
  standalone: true,
  imports: [FormsModule, CurrencyFormatPipe, ProgressBarComponent],
  styles: [`
    .tooltip-wrap { position: relative; display: inline-flex; align-items: center; }
    .tooltip-wrap .tooltip-box {
      display: none; position: absolute; bottom: calc(100% + 6px); left: 50%;
      transform: translateX(-50%); background: #1e293b; color: #e2e8f0;
      font-size: 0.72rem; line-height: 1.5; padding: 0.5rem 0.75rem;
      border-radius: 8px; width: 220px; z-index: 99; pointer-events: none;
      box-shadow: 0 4px 16px rgba(0,0,0,0.3);
    }
    .tooltip-wrap:hover .tooltip-box { display: block; }
    .tooltip-icon { width: 16px; height: 16px; border-radius: 50%; background: var(--color-border); color: var(--color-text-muted); font-size: 0.65rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; cursor: help; margin-left: 5px; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Hidden Value</span>
          <h1 class="ft-page-title">Invisible Wealth</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Track the hidden income most people never count</p>
        </div>
        <button class="btn-coral flex items-center gap-2" (click)="showForm = !showForm">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Add Item
        </button>
      </div>

      <!-- ── Real Annual Income Hero ── -->
      <div class="ft-card" style="background: linear-gradient(135deg, rgba(96,165,250,0.08) 0%, rgba(167,139,250,0.04) 100%); border: 1px solid rgba(96,165,250,0.2);">
        <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-text-muted); margin-bottom: 0.375rem;">💡 Your Real Annual Income</p>
        <p style="font-size: 0.8rem; color: var(--color-text-muted); margin-bottom: 1rem;">Salary + All Invisible Wealth This Year</p>

        <div style="display: flex; align-items: flex-end; gap: 1.5rem; flex-wrap: wrap;">
          <div>
            <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-bottom: 2px;">Logged Salary (Annual)</p>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <input style="font-family: 'JetBrains Mono', monospace; font-size: 1.25rem; font-weight: 700; color: var(--color-text-primary); background: transparent; border: none; border-bottom: 1px dashed var(--color-border); outline: none; width: 160px; padding: 2px 0;"
                     type="number" placeholder="0" [(ngModel)]="annualSalary" (change)="saveSalary()" />
            </div>
          </div>

          <div style="color: var(--color-text-muted); font-size: 1.25rem; font-weight: 300; padding-bottom: 2px;">+</div>

          <div>
            <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-bottom: 2px;">Invisible Wealth ({{ currentYear }})</p>
            <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.25rem; font-weight: 700; color: #60a5fa;">{{ totalThisYear() | currencyFormat }}</p>
          </div>

          <div style="color: var(--color-text-muted); font-size: 1.25rem; font-weight: 300; padding-bottom: 2px;">=</div>

          <div>
            <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-bottom: 2px;">Real Annual Income</p>
            <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.75rem; font-weight: 700; color: var(--color-text-primary); letter-spacing: -0.02em;">
              {{ (annualSalary + totalThisYear()) | currencyFormat }}
            </p>
          </div>
        </div>
      </div>

      <!-- ── Total This Year ── -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div class="ft-card">
          <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-muted); margin-bottom: 6px;">Total This Year</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 700; color: #60a5fa;">{{ totalThisYear() | currencyFormat }}</p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;">{{ itemsThisYear() }} items tracked</p>
        </div>
        <div class="ft-card">
          <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-muted); margin-bottom: 6px;">This Month</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 700; color: var(--color-text-primary);">{{ totalThisMonth() | currencyFormat }}</p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;">{{ selectedMonthLabel }}</p>
        </div>
        <div class="ft-card">
          <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-muted); margin-bottom: 6px;">All Time</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 700; color: var(--color-text-primary);">{{ totalAllTime() | currencyFormat }}</p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;">{{ items().length }} total items</p>
        </div>
      </div>

      <!-- ── Add Item Form ── -->
      @if (showForm) {
        <div class="ft-card" style="border: 1px solid rgba(96,165,250,0.3);">
          <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); margin-bottom: 1.25rem;">
            ⚡ Log Invisible Wealth
          </h2>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">

            <div class="ft-field" style="grid-column: 1 / -1;">
              <label class="ft-label">Category</label>
              <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 0.5rem;">
                @for (cat of allCategories; track cat) {
                  <button (click)="form.category = cat"
                    style="display: flex; align-items: center; gap: 0.5rem; padding: 0.625rem 0.75rem; border-radius: 10px; border: 2px solid; cursor: pointer; transition: all 0.15s; text-align: left;"
                    [style.border-color]="form.category === cat ? getCategoryColor(cat) : 'var(--color-border)'"
                    [style.background]="form.category === cat ? getCategoryColor(cat) + '18' : 'var(--color-bg)'"
                    [style.color]="form.category === cat ? getCategoryColor(cat) : 'var(--color-text-secondary)'">
                    <span style="font-size: 1rem;">{{ getCategoryIcon(cat) }}</span>
                    <span style="font-size: 0.775rem; font-weight: 600;">{{ getCategoryLabel(cat) }}</span>
                  </button>
                }
              </div>
              @if (form.category) {
                <div style="margin-top: 0.5rem; padding: 0.625rem 0.875rem; background: var(--color-bg); border-radius: 8px; border: 1px solid var(--color-border);">
                  <p style="font-size: 0.75rem; color: var(--color-text-muted);">
                    <strong style="color: var(--color-text-secondary);">{{ getCategoryIcon(form.category) }} {{ getCategoryLabel(form.category) }}:</strong>
                    {{ getCategoryTooltip(form.category) }}
                  </p>
                </div>
              }
            </div>

            <div class="ft-field" style="grid-column: 1 / -1;">
              <label class="ft-label">Label / Description</label>
              <input class="ft-input" [placeholder]="formPlaceholder()" [(ngModel)]="form.label" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Amount (₹)</label>
              <input class="ft-input" type="number" placeholder="0" [(ngModel)]="form.amount" min="0" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Month</label>
              <input class="ft-input" type="month" [(ngModel)]="form.month" />
            </div>

            <div class="ft-field" style="grid-column: 1 / -1;">
              <label class="ft-label">Note (optional)</label>
              <input class="ft-input" placeholder="e.g. HDFC Regalia 5% on travel spend" [(ngModel)]="form.note" />
            </div>
          </div>

          <div class="flex gap-3 mt-5">
            <button class="btn btn-primary" (click)="addItem()">Add to Invisible Wealth</button>
            <button class="btn btn-ghost" (click)="cancelForm()">Cancel</button>
          </div>
        </div>
      }

      <!-- ── Category Breakdown ── -->
      @if (items().length > 0) {
        <div class="ft-card">
          <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); margin-bottom: 1rem;">
            Breakdown by Category
          </h2>
          <div style="display: flex; flex-direction: column; gap: 0.75rem;">
            @for (row of categoryBreakdown(); track row.category) {
              <div style="padding: 0.875rem 1rem; background: var(--color-bg); border-radius: 12px; border: 1px solid var(--color-border);">
                <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 0.75rem; margin-bottom: 0.5rem;">
                  <div style="display: flex; align-items: center; gap: 0.625rem;">
                    <div style="width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 1.125rem; flex-shrink: 0;"
                         [style.background]="getCategoryColor(row.category) + '20'">
                      {{ getCategoryIcon(row.category) }}
                    </div>
                    <div>
                      <div style="display: flex; align-items: center; gap: 4px;">
                        <p style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);">{{ getCategoryLabel(row.category) }}</p>
                        <span class="tooltip-wrap">
                          <span class="tooltip-icon">?</span>
                          <span class="tooltip-box">{{ getCategoryTooltip(row.category) }}</span>
                        </span>
                      </div>
                      <p style="font-size: 0.7rem; color: var(--color-text-muted);">{{ getCategoryDescription(row.category) }}</p>
                    </div>
                  </div>
                  <div style="text-align: right; flex-shrink: 0;">
                    <p style="font-family: 'JetBrains Mono', monospace; font-size: 0.975rem; font-weight: 700; color: var(--color-text-primary);">{{ row.total | currencyFormat }}</p>
                    <p style="font-size: 0.7rem; color: var(--color-text-muted);">{{ row.count }} item{{ row.count > 1 ? 's' : '' }}</p>
                  </div>
                </div>
                <app-progress-bar [percentage]="row.pct" [color]="getCategoryColor(row.category)" [showLabel]="false"></app-progress-bar>
              </div>
            }
          </div>
        </div>
      }

      <!-- ── Month Filter + Items List ── -->
      <div class="ft-card">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.75rem;">
          <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary);">
            All Items ({{ filteredItems().length }})
          </h2>
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <label style="font-size: 0.75rem; color: var(--color-text-muted);">Filter month:</label>
            <input class="ft-input" type="month" [(ngModel)]="filterMonth" style="font-size: 0.8rem; padding: 0.35rem 0.625rem;" />
            @if (filterMonth) {
              <button class="btn btn-ghost" style="font-size: 0.75rem; padding: 0.3rem 0.5rem;" (click)="filterMonth = ''">Clear</button>
            }
          </div>
        </div>

        @if (filteredItems().length === 0) {
          <div style="text-align: center; padding: 2.5rem; color: var(--color-text-muted);">
            <p style="font-size: 2.5rem; margin-bottom: 0.5rem;">💡</p>
            <p style="font-size: 0.875rem;">No items yet. Start tracking your invisible wealth!</p>
          </div>
        } @else {
          <div style="display: flex; flex-direction: column; gap: 0.5rem;">
            @for (item of filteredItems(); track item.id) {
              <div style="display: flex; align-items: center; gap: 0.75rem; padding: 0.875rem; border-radius: 10px; border: 1px solid var(--color-border); background: var(--color-bg);">
                <div style="width: 36px; height: 36px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 1.125rem; flex-shrink: 0;"
                     [style.background]="getCategoryColor(item.category) + '20'">
                  {{ getCategoryIcon(item.category) }}
                </div>
                <div style="flex: 1; min-width: 0;">
                  <p style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);">{{ item.label }}</p>
                  <div style="display: flex; align-items: center; gap: 0.5rem; margin-top: 2px; flex-wrap: wrap;">
                    <span class="badge"
                      [style.background]="getCategoryColor(item.category) + '18'"
                      [style.color]="getCategoryColor(item.category)"
                      [style.border-color]="getCategoryColor(item.category) + '35'">
                      {{ getCategoryLabel(item.category) }}
                    </span>
                    <span style="font-size: 0.7rem; color: var(--color-text-muted);">{{ item.month }}</span>
                    @if (item.note) {
                      <span style="font-size: 0.7rem; color: var(--color-text-muted); font-style: italic;">{{ item.note }}</span>
                    }
                  </div>
                </div>
                <div style="display: flex; align-items: center; gap: 0.75rem; flex-shrink: 0;">
                  <p style="font-family: 'JetBrains Mono', monospace; font-size: 0.95rem; font-weight: 700; color: var(--color-text-primary);">{{ item.amount | currencyFormat }}</p>
                  <button (click)="deleteItem(item.id)"
                    style="background: none; border: none; cursor: pointer; color: var(--color-text-muted); padding: 2px; font-size: 1rem; line-height: 1;">&times;</button>
                </div>
              </div>
            }
          </div>
        }
      </div>

    </div>
  `,
})
export class InvisibleComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly invisible = inject(InvisibleService);

  items = signal<InvisibleItem[]>([]);
  showForm = false;
  allCategories = ALL_CATEGORIES;
  annualSalary = 0;
  filterMonth = '';

  currentYear = new Date().getFullYear().toString();
  currentMonth = new Date().toISOString().slice(0, 7);

  get selectedMonthLabel(): string {
    const m = this.filterMonth || this.currentMonth;
    return new Date(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  form: {
    category: ItemCategory;
    label: string;
    amount: number;
    month: string;
    note: string;
  } = {
    category: 'cashback',
    label: '',
    amount: 0,
    month: new Date().toISOString().slice(0, 7),
    note: '',
  };

  filteredItems = computed(() => {
    const all = [...this.items()].sort((a, b) => b.month.localeCompare(a.month));
    if (!this.filterMonth) return all;
    return all.filter(i => i.month === this.filterMonth);
  });

  totalAllTime = computed(() => this.items().reduce((s, i) => s + i.amount, 0));

  totalThisYear = computed(() => {
    const year = this.currentYear;
    return this.items().filter(i => i.month.startsWith(year)).reduce((s, i) => s + i.amount, 0);
  });

  itemsThisYear = computed(() => {
    const year = this.currentYear;
    return this.items().filter(i => i.month.startsWith(year)).length;
  });

  totalThisMonth = computed(() => {
    const m = this.currentMonth;
    return this.items().filter(i => i.month === m).reduce((s, i) => s + i.amount, 0);
  });

  categoryBreakdown = computed(() => {
    const map: Partial<Record<ItemCategory, { total: number; count: number }>> = {};
    for (const item of this.items()) {
      if (!map[item.category]) map[item.category] = { total: 0, count: 0 };
      map[item.category]!.total += item.amount;
      map[item.category]!.count++;
    }
    const max = Math.max(...Object.values(map).map(v => v!.total), 1);
    return (Object.entries(map) as [ItemCategory, { total: number; count: number }][])
      .sort((a, b) => b[1].total - a[1].total)
      .map(([category, v]) => ({ category, ...v, pct: (v.total / max) * 100 }));
  });

  formPlaceholder(): string {
    const examples: Record<ItemCategory, string> = {
      cashback:    'e.g. HDFC Regalia travel cashback',
      rewards:     'e.g. Air India miles — ₹4,000 value',
      employer_pf: 'e.g. April employer PF contribution',
      lta:         'e.g. LTA for Goa trip (FY 2025-26)',
      gratuity:    'e.g. Monthly gratuity accrual',
      hra_savings: 'e.g. HRA tax exemption — April',
      tax_refund:  'e.g. FY 2024-25 tax refund',
      other:       'e.g. Mobile reimbursement Q1',
    };
    return examples[this.form.category] ?? 'Description';
  }

  getCategoryIcon(cat: ItemCategory): string { return CATEGORY_META[cat].icon; }
  getCategoryLabel(cat: ItemCategory): string { return CATEGORY_META[cat].label; }
  getCategoryDescription(cat: ItemCategory): string { return CATEGORY_META[cat].description; }
  getCategoryTooltip(cat: ItemCategory): string { return CATEGORY_META[cat].tooltip; }
  getCategoryColor(cat: ItemCategory): string { return CATEGORY_META[cat].color; }

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.invisible.getState().subscribe({
      next: (state) => {
        this.items.set(state.items ?? []);
        this.annualSalary = state.annualSalary ?? 0;
      },
      error: () => this.toast.error('Could not load your invisible wealth.'),
    });
  }

  private save(): void {
    this.invisible.saveState({ items: this.items(), annualSalary: this.annualSalary }).subscribe({
      error: () => this.toast.error('Could not save — please retry.'),
    });
  }

  /** Persist the logged annual salary when the user edits it. */
  saveSalary(): void {
    this.annualSalary = Math.max(0, Number(this.annualSalary) || 0);
    this.save();
  }

  addItem(): void {
    if (!this.form.label.trim()) { this.toast.error('Enter a label'); return; }
    if (!this.form.amount || this.form.amount <= 0) { this.toast.error('Enter a valid amount'); return; }
    if (!this.form.month) { this.toast.error('Select a month'); return; }

    const item: InvisibleItem = {
      id: crypto.randomUUID(),
      category: this.form.category,
      label: this.form.label.trim(),
      amount: this.form.amount,
      month: this.form.month,
      note: this.form.note.trim() || undefined,
    };
    this.items.update(is => [item, ...is]);
    this.save();
    this.toast.success(`${this.getCategoryIcon(item.category)} Added ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(item.amount)} in invisible wealth`);
    this.cancelForm();
  }

  cancelForm(): void {
    this.showForm = false;
    this.form = {
      category: 'cashback',
      label: '',
      amount: 0,
      month: new Date().toISOString().slice(0, 7),
      note: '',
    };
  }

  deleteItem(id: string): void {
    this.items.update(is => is.filter(i => i.id !== id));
    this.save();
    this.toast.success('Item removed');
  }
}

import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { BannerHeroComponent, BannerKpi } from '../../shared/components/banner-hero/banner-hero.component';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { InvestmentService, Investment, InvestmentType } from './investment.service';

// ─── Constants ────────────────────────────────────────────────────────────────

type TabKey = 'fdrd' | 'sip' | 'others';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'fdrd',   label: 'FD / RD' },
  { key: 'sip',    label: 'SIP / MF' },
  { key: 'others', label: 'PPF / NSC / Bond' },
];

const TYPE_META: Record<InvestmentType, { icon: string; label: string; tab: TabKey; color: string }> = {
  fd:   { icon: '🏛️', label: 'Fixed Deposit',   tab: 'fdrd',   color: '#f59e0b' },
  rd:   { icon: '📆', label: 'Recurring Deposit', tab: 'fdrd',   color: '#3b82f6' },
  sip:  { icon: '📈', label: 'SIP / Mutual Fund', tab: 'sip',    color: '#10b981' },
  ppf:  { icon: '🔐', label: 'PPF',               tab: 'others', color: '#6366f1' },
  nsc:  { icon: '📜', label: 'NSC',               tab: 'others', color: '#8b5cf6' },
  bond: { icon: '🎯', label: 'Bond',              tab: 'others', color: '#06b6d4' },
};

const TYPES_BY_TAB: Record<TabKey, InvestmentType[]> = {
  fdrd:   ['fd', 'rd'],
  sip:    ['sip'],
  others: ['ppf', 'nsc', 'bond'],
};

// ─── Math helpers ─────────────────────────────────────────────────────────────

function calcMaturity(inv: Investment): number {
  switch (inv.type) {
    case 'fd': {
      const startMs = new Date(inv.startDate).getTime();
      const endMs   = inv.maturityDate ? new Date(inv.maturityDate).getTime() : startMs + 365 * 86400000;
      const years   = (endMs - startMs) / (365 * 86400000);
      return inv.principal * Math.pow(1 + inv.rate / 100, years);
    }
    case 'rd': {
      const n = inv.tenureMonths ?? 12;
      const r = inv.rate / 1200;
      const monthly = inv.monthlyAmount ?? 0;
      return monthly * n * Math.pow(1 + r, n);
    }
    case 'sip': {
      const n = inv.tenureMonths ?? 12;
      const r = inv.rate / 1200;
      const monthly = inv.monthlyAmount ?? 0;
      if (r === 0) return monthly * n;
      return monthly * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
    }
    case 'ppf': {
      // Estimated at given rate (default 7.1%) for 15 years
      const rate = inv.rate || 7.1;
      const years = 15;
      // Simplified annual compounding of principal + assumed yearly contribution
      return inv.principal * Math.pow(1 + rate / 100, years);
    }
    case 'nsc': {
      // 5-year, simple interest doubled
      return inv.principal * (1 + (inv.rate || 7.7) * 5 / 100);
    }
    case 'bond': {
      const startMs = new Date(inv.startDate).getTime();
      const endMs   = inv.maturityDate ? new Date(inv.maturityDate).getTime() : startMs + 365 * 86400000;
      const tenureMonths = (endMs - startMs) / (30 * 86400000);
      return inv.principal * (1 + inv.rate * tenureMonths / 1200);
    }
    default:
      return inv.principal;
  }
}

function calcProgress(inv: Investment): number {
  const start = new Date(inv.startDate).getTime();
  const end   = inv.maturityDate
    ? new Date(inv.maturityDate).getTime()
    : inv.tenureMonths
      ? start + inv.tenureMonths * 30 * 86400000
      : start + 365 * 86400000;
  const now   = Date.now();
  if (end <= start) return 100;
  return Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
}

function monthsToMaturity(inv: Investment): number {
  const endDate = inv.maturityDate
    ? new Date(inv.maturityDate)
    : inv.tenureMonths
      ? new Date(new Date(inv.startDate).getTime() + inv.tenureMonths * 30 * 86400000)
      : null;
  if (!endDate) return Infinity;
  return Math.max(0, (endDate.getTime() - Date.now()) / (30 * 86400000));
}

// ─── Component ────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-investments',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe, CurrencyFormatPipe, ProgressBarComponent, BannerHeroComponent, SkeletonComponent, TooltipDirective],
  providers: [CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ═══ HERO BANNER ═══ -->
      <app-banner-hero
        gradient="green"
        eyebrow="Plan & Grow · Portfolio"
        title="FD / RD / SIP Tracker"
        subtitle="Track your fixed-income investments and projected returns"
        [kpis]="bannerKpis()">
        @if (!showAddModal()) {
          <button bannerRight class="bh-cta-pill" (click)="showAddModal.set(true)">
            <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            Add Investment
          </button>
        }
      </app-banner-hero>

      <!-- ═══ INLINE ADD INVESTMENT FORM ═══ -->
      @if (showAddModal()) {
        <div class="ft-card animate-scale-in">
          <div class="ft-section-head" style="border-bottom:1px solid var(--color-border);padding-bottom:1rem;margin-bottom:1rem;">
            <div>
              <span class="ft-page-eyebrow" style="color:#FF5C5C;">Portfolio Tracker</span>
              <div class="ft-section-title" style="margin-top:0.125rem;">Add Investment</div>
            </div>
            <button (click)="showAddModal.set(false)"
              class="w-9 h-9 rounded-xl flex items-center justify-center transition-colors"
              style="background:var(--color-bg-secondary);border:1px solid var(--color-border);color:var(--color-text-muted);"
              onmouseenter="this.style.background='var(--color-surface)'"
              onmouseleave="this.style.background='var(--color-bg-secondary)'">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <!-- Type picker -->
          <div class="ft-field mb-4">
            <label class="ft-label">Investment Type</label>
            <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">
              @for (t of allTypes; track t) {
                <button type="button" (click)="form.type = t"
                  class="flex flex-col items-center gap-1 p-2 rounded-xl transition-all"
                  [style.background]="form.type === t ? typeMeta(t).color + '15' : 'var(--color-bg)'"
                  [style.border]="form.type === t ? '1.5px solid ' + typeMeta(t).color : '1.5px solid var(--color-border)'">
                  <span class="text-2xl">{{ typeMeta(t).icon }}</span>
                  <span class="text-[10px] font-bold text-center leading-tight"
                    [style.color]="form.type === t ? typeMeta(t).color : 'var(--color-text-muted)'">
                    {{ t.toUpperCase() }}
                  </span>
                </button>
              }
            </div>
          </div>

          <!-- Common fields -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div class="ft-field sm:col-span-2">
              <label class="ft-label">Investment Name *</label>
              <input [(ngModel)]="form.name" type="text" class="ft-input"
                placeholder="e.g. SBI FD - Savings" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Principal Amount (₹) *</label>
              <input [(ngModel)]="form.principal" type="number" min="0" class="ft-input" placeholder="100000" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Interest / Return Rate (%) *</label>
              <input [(ngModel)]="form.rate" type="number" min="0" step="0.01" class="ft-input" placeholder="7.5" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Start Date *</label>
              <input [(ngModel)]="form.startDate" type="date" class="ft-input" />
            </div>
          </div>

          <!-- Type-specific fields -->
          @if (form.type === 'fd' || form.type === 'ppf' || form.type === 'nsc' || form.type === 'bond') {
            <div class="ft-field mb-3">
              <label class="ft-label">Maturity Date</label>
              <input [(ngModel)]="form.maturityDate" type="date" class="ft-input" />
            </div>
          }
          @if (form.type === 'rd' || form.type === 'sip') {
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
              <div class="ft-field">
                <label class="ft-label">Monthly Amount (₹)</label>
                <input [(ngModel)]="form.monthlyAmount" type="number" min="0" class="ft-input" placeholder="5000" />
              </div>
              <div class="ft-field">
                <label class="ft-label">Tenure (months)</label>
                <input [(ngModel)]="form.tenureMonths" type="number" min="1" class="ft-input" placeholder="36" />
              </div>
            </div>
          }

          <div class="ft-field mb-4">
            <label class="ft-label">Notes <span style="color:var(--color-text-muted);font-weight:400;">(optional)</span></label>
            <input [(ngModel)]="form.notes" type="text" class="ft-input" placeholder="Any extra details…" />
          </div>

          <!-- Live preview -->
          @if (form.principal > 0 && form.rate > 0) {
            <div class="rounded-xl p-4 mb-4" style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.2);">
              <p class="text-xs font-semibold mb-1" style="color:#10b981;">Projected Maturity Value</p>
              <p style="font-family:'JetBrains Mono',monospace;font-size:1.5rem;font-weight:800;color:#10b981;">
                {{ previewMaturity() | currencyFormat }}
              </p>
              <p class="text-xs mt-0.5" style="color:var(--color-text-muted);">
                +{{ (previewMaturity() - form.principal) | currencyFormat }} gain
              </p>
            </div>
          }

          <div class="flex gap-3 pt-4" style="border-top:1px solid var(--color-border);">
            <button (click)="showAddModal.set(false)" class="btn btn-secondary flex-1 justify-center">Cancel</button>
            <button (click)="saveInvestment()" class="btn btn-primary flex-1 justify-center"
              style="background:#10b981;box-shadow:0 4px 16px rgba(16,185,129,0.3);">Save Investment</button>
          </div>
        </div>
      }

      <!-- ═══ MATURING SOON ═══ -->
      @if (maturingSoon().length > 0) {
        <div>
          <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:0.75rem;">
            ⏰ Maturing in 90 days
            <span class="badge ml-2">{{ maturingSoon().length }}</span>
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            @for (inv of maturingSoon(); track inv._id) {
              <div class="ft-card" style="border-color:rgba(245,158,11,0.3);background:rgba(245,158,11,0.04);">
                <div class="flex items-center gap-3">
                  <div class="text-2xl">{{ typeMeta(inv.type).icon }}</div>
                  <div class="flex-1 min-w-0">
                    <p class="text-sm font-semibold truncate" style="color:var(--color-text-primary);">{{ inv.name }}</p>
                    <p class="text-xs" style="color:var(--color-text-muted);">
                      Matures {{ inv.maturityDate | date:'d MMM yyyy' }}
                    </p>
                  </div>
                  <div class="text-right">
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:700;color:#f59e0b;">
                      {{ calcMaturity(inv) | currencyFormat }}
                    </div>
                    <div class="text-xs" style="color:var(--color-text-muted);">maturity value</div>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- ═══ TABS ═══ -->
      <div class="flex gap-1 p-1 rounded-xl" style="background:var(--color-bg);">
        @for (tab of TABS; track tab.key) {
          <button (click)="activeTab.set(tab.key)"
            class="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
            [style.background]="activeTab() === tab.key ? 'var(--color-surface)' : 'transparent'"
            [style.color]="activeTab() === tab.key ? 'var(--color-text-primary)' : 'var(--color-text-muted)'"
            [style.boxShadow]="activeTab() === tab.key ? '0 1px 4px rgba(0,0,0,0.12)' : 'none'">
            {{ tab.label }}
          </button>
        }
      </div>

      <!-- ═══ INVESTMENTS LIST ═══ -->
      @if (isLoading()) {
        <div class="space-y-4">
          @for (i of [1,2,3]; track i) {
            <div class="ft-card"><app-skeleton variant="text" [lines]="3" /></div>
          }
        </div>
      } @else if (filteredInvestments().length > 0) {
        <div class="space-y-4">
          @for (inv of filteredInvestments(); track inv._id) {
            <div class="ft-card ft-card-lift">
              <div class="flex items-start justify-between gap-3">
                <div class="flex items-center gap-3 flex-1 min-w-0">
                  <div class="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                    [style.background]="typeMeta(inv.type).color + '15'"
                    [style.border]="'1px solid ' + typeMeta(inv.type).color + '25'">
                    {{ typeMeta(inv.type).icon }}
                  </div>
                  <div class="min-w-0">
                    <p class="text-sm font-semibold truncate" style="color:var(--color-text-primary);">{{ inv.name }}</p>
                    <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span class="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                        [style.background]="typeMeta(inv.type).color + '15'"
                        [style.color]="typeMeta(inv.type).color">
                        {{ typeMeta(inv.type).label }}
                      </span>
                      <span class="text-xs" style="color:var(--color-text-muted);">{{ inv.rate }}% p.a.</span>
                    </div>
                  </div>
                </div>
                <div class="flex items-start gap-2 flex-shrink-0">
                  <div class="text-right">
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:700;color:var(--color-text-primary);">
                      {{ calcMaturity(inv) | currencyFormat }}
                    </div>
                    <div class="text-xs" style="color:var(--color-text-muted);">maturity value</div>
                  </div>
                  <button (click)="deleteInvestment(inv._id)" ftTip="Delete"
                    class="w-7 h-7 rounded-lg flex items-center justify-center mt-0.5 transition-all flex-shrink-0"
                    style="color:var(--color-text-muted);background:var(--color-bg);"
                    onmouseenter="this.style.color='#FF5C5C';this.style.background='rgba(255,92,92,0.08)'"
                    onmouseleave="this.style.color='';this.style.background='var(--color-bg)'">
                    <svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                    </svg>
                  </button>
                </div>
              </div>

              <!-- Stats row -->
              <div class="grid grid-cols-3 gap-3 mt-4 pt-4" style="border-top:1px solid var(--color-border);">
                <div>
                  <p class="text-xs" style="color:var(--color-text-muted);">Principal</p>
                  <p style="font-family:'JetBrains Mono',monospace;font-size:0.8125rem;font-weight:600;color:var(--color-text-primary);">
                    {{ inv.principal | currencyFormat }}
                  </p>
                </div>
                <div>
                  <p class="text-xs" style="color:var(--color-text-muted);">Gain</p>
                  <p style="font-family:'JetBrains Mono',monospace;font-size:0.8125rem;font-weight:600;color:#10b981;">
                    +{{ (calcMaturity(inv) - inv.principal) | currencyFormat }}
                  </p>
                </div>
                <div>
                  <p class="text-xs" style="color:var(--color-text-muted);">Matures</p>
                  <p class="text-xs font-semibold" style="color:var(--color-text-secondary);">
                    {{ inv.maturityDate ? (inv.maturityDate | date:'MMM yyyy') : (inv.tenureMonths ? (inv.tenureMonths + ' mo') : '—') }}
                  </p>
                </div>
              </div>

              <!-- Progress bar -->
              <div class="mt-3">
                <div class="flex justify-between text-xs mb-1" style="color:var(--color-text-muted);">
                  <span>{{ inv.startDate | date:'d MMM yyyy' }}</span>
                  <span>{{ calcProgress(inv) | number:'1.0-0' }}% elapsed</span>
                </div>
                <app-progress-bar
                  [percentage]="calcProgress(inv)"
                  [color]="typeMeta(inv.type).color"
                  [showLabel]="false"
                  size="xs"
                />
              </div>

              @if (inv.notes) {
                <p class="mt-3 text-xs italic" style="color:var(--color-text-muted);">{{ inv.notes }}</p>
              }
            </div>
          }
        </div>
      } @else {
        <div class="ft-card text-center py-14">
          <div class="text-4xl mb-3">📊</div>
          <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:0.5rem;">
            No investments in this tab yet
          </h3>
          <p class="text-sm mb-4" style="color:var(--color-text-muted);">Add your first investment to start tracking.</p>
          @if (!showAddModal()) {
            <button (click)="showAddModal.set(true)" class="btn-coral">Add Investment</button>
          }
        </div>
      }

    </div>

    <style></style>
  `,
})
export class InvestmentsComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly investmentService = inject(InvestmentService);

  readonly TABS    = TABS;
  readonly allTypes = Object.keys(TYPE_META) as InvestmentType[];

  readonly investments  = signal<Investment[]>([]);
  readonly activeTab    = signal<TabKey>('fdrd');
  readonly showAddModal = signal(false);
  readonly isLoading    = signal(true);
  readonly isSaving     = signal(false);
  private readonly currencyPipe = inject(CurrencyFormatPipe);

  readonly bannerKpis = computed<BannerKpi[]>(() => [
    { label: 'Total Invested', value: this.currencyPipe.transform(this.totalInvested()) ?? '' },
    { label: 'Projected Maturity', value: this.currencyPipe.transform(this.totalMaturity()) ?? '', color: 'rgba(160,255,220,0.95)' },
    { label: 'Unrealised Gain', value: this.currencyPipe.transform(this.totalGain()) ?? '', color: 'rgba(255,220,120,0.95)' },
    { label: 'Return %', value: '+' + this.totalGainPct().toFixed(1) + '%', color: 'rgba(160,255,220,0.95)' },
  ]);

  form = this.blankForm();

  // ── Computed ──────────────────────────────────────────────────────────────────

  readonly filteredInvestments = computed(() => {
    const types = TYPES_BY_TAB[this.activeTab()];
    return this.investments().filter(i => types.includes(i.type));
  });

  readonly totalInvested = computed(() =>
    this.investments().reduce((s, i) => s + i.principal, 0)
  );

  readonly totalMaturity = computed(() =>
    this.investments().reduce((s, i) => s + calcMaturity(i), 0)
  );

  readonly totalGain = computed(() => this.totalMaturity() - this.totalInvested());

  readonly totalGainPct = computed(() => {
    if (this.totalInvested() === 0) return 0;
    return (this.totalGain() / this.totalInvested()) * 100;
  });

  readonly maturingSoon = computed(() =>
    this.investments()
      .filter(i => {
        const months = monthsToMaturity(i);
        return months >= 0 && months <= 3;
      })
      .sort((a, b) => monthsToMaturity(a) - monthsToMaturity(b))
  );

  readonly previewMaturity = computed((): number => {
    const inv = this.form as Partial<Investment>;
    if (!inv.principal || !inv.rate || !inv.type || !inv.startDate) return 0;
    return calcMaturity({
      _id: '', name: '', startDate: inv.startDate,
      type: inv.type as InvestmentType,
      principal: +inv.principal,
      rate: +inv.rate,
      maturityDate: inv.maturityDate,
      monthlyAmount: inv.monthlyAmount ? +inv.monthlyAmount : undefined,
      tenureMonths: inv.tenureMonths ? +inv.tenureMonths : undefined,
    });
  });

  // ── Lifecycle ─────────────────────────────────────────────────────────────────

  ngOnInit(): void { this.load(); }

  // ── Actions ───────────────────────────────────────────────────────────────────

  typeMeta(type: InvestmentType) { return TYPE_META[type]; }
  calcMaturity(inv: Investment) { return calcMaturity(inv); }
  calcProgress(inv: Investment) { return calcProgress(inv); }

  saveInvestment(): void {
    if (!this.form.name.trim())        { this.toast.error('Investment name is required.'); return; }
    if (!this.form.principal || +this.form.principal <= 0) { this.toast.error('Principal must be greater than 0.'); return; }
    if (!this.form.rate || +this.form.rate <= 0)           { this.toast.error('Interest rate is required.'); return; }
    if (!this.form.startDate)          { this.toast.error('Start date is required.'); return; }

    const payload: Partial<Investment> = {
      type: this.form.type,
      name: this.form.name.trim(),
      principal: +this.form.principal,
      rate: +this.form.rate,
      startDate: this.form.startDate,
      maturityDate: this.form.maturityDate || undefined,
      monthlyAmount: this.form.monthlyAmount ? +this.form.monthlyAmount : undefined,
      tenureMonths: this.form.tenureMonths ? +this.form.tenureMonths : undefined,
      notes: this.form.notes?.trim() || undefined,
    };

    this.isSaving.set(true);
    const tab = TYPE_META[this.form.type].tab;
    this.investmentService.create(payload).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.showAddModal.set(false);
        this.form = this.blankForm();
        this.activeTab.set(tab);
        this.toast.success('Investment added successfully.');
        this.load();
      },
      error: () => {
        this.isSaving.set(false);
        this.toast.error('Failed to save investment.');
      },
    });
  }

  deleteInvestment(id: string): void {
    this.investmentService.delete(id).subscribe({
      next: () => {
        this.investments.update(list => list.filter(i => i._id !== id));
        this.toast.success('Investment removed.');
      },
      error: () => this.toast.error('Failed to remove investment.'),
    });
  }

  // ── Private ───────────────────────────────────────────────────────────────────

  private blankForm() {
    return {
      type: 'fd' as InvestmentType,
      name: '',
      principal: 0,
      rate: 0,
      startDate: new Date().toISOString().split('T')[0],
      maturityDate: '',
      monthlyAmount: 0,
      tenureMonths: 0,
      notes: '',
    };
  }

  private load(): void {
    this.isLoading.set(true);
    this.investmentService.getAll().subscribe({
      next: list => { this.investments.set(list); this.isLoading.set(false); },
      error: () => { this.isLoading.set(false); this.toast.error('Failed to load investments.'); },
    });
  }
}

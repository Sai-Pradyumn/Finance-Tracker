import { Component, signal, computed, inject, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { BannerHeroComponent, BannerKpi } from '../../shared/components/banner-hero/banner-hero.component';
import { ToastService } from '../../core/services/toast.service';
import { TaxStateService, TaxState } from './tax.service';

interface TaxSection {
  id: string;
  section: string;
  label: string;
  icon: string;
  description: string;
  limit: number;
  invested: number;
  color: string;
}

interface TaxSlab { min: number; max: number; rate: number; label: string; }

const OLD_REGIME_SLABS: TaxSlab[] = [
  { min: 0,      max: 250000,  rate: 0,  label: '0%' },
  { min: 250001, max: 500000,  rate: 5,  label: '5%' },
  { min: 500001, max: 1000000, rate: 20, label: '20%' },
  { min: 1000001, max: Infinity, rate: 30, label: '30%' },
];

const NEW_REGIME_SLABS: TaxSlab[] = [
  { min: 0,      max: 300000,  rate: 0,  label: '0%' },
  { min: 300001, max: 600000,  rate: 5,  label: '5%' },
  { min: 600001, max: 900000,  rate: 10, label: '10%' },
  { min: 900001, max: 1200000, rate: 15, label: '15%' },
  { min: 1200001, max: 1500000, rate: 20, label: '20%' },
  { min: 1500001, max: Infinity, rate: 30, label: '30%' },
];

@Component({
  selector: 'app-tax',
  standalone: true,
  imports: [FormsModule, DecimalPipe, CurrencyFormatPipe, ProgressBarComponent, BannerHeroComponent],
  providers: [CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ══ HERO BANNER ══ -->
      <app-banner-hero
        gradient="indigo"
        eyebrow="Plan & Grow · Tax Planning"
        title="Tax Dashboard"
        [subtitle]="'FY ' + currentFY() + ' · Track deductions and minimise your liability'"
        [kpis]="bannerKpis()">
      </app-banner-hero>

      <!-- ══ INCOME + REGIME ══ -->
      <div class="ft-card ft-card-lift">
        <div class="ft-section-head">
          <div>
            <h3 class="ft-section-title">Your Income &amp; Regime</h3>
            <p class="ft-section-sub">Enter your income details to compute tax liability</p>
          </div>
          <!-- Regime pills inside card header -->
          <div class="regime-toggle">
            <button (click)="regime.set('old'); save()" class="regime-btn" [class.regime-btn--active]="regime() === 'old'">
              Old Regime
            </button>
            <button (click)="regime.set('new'); save()" class="regime-btn" [class.regime-btn--active]="regime() === 'new'">
              New Regime
            </button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="ft-field">
            <label class="ft-label" for="annualIncome">Annual Gross Income (₹)</label>
            <input id="annualIncome" type="number" [(ngModel)]="annualIncome" (ngModelChange)="save()" min="0" class="ft-input" placeholder="e.g. 1200000" />
          </div>
          <div class="ft-field">
            <label class="ft-label" for="hra">HRA Received (₹ / year)</label>
            <input id="hra" type="number" [(ngModel)]="hraReceived" (ngModelChange)="save()" min="0" class="ft-input" placeholder="e.g. 240000" />
          </div>
          <div class="ft-field">
            <label class="ft-label" for="rentPaid">Rent Paid (₹ / year)</label>
            <input id="rentPaid" type="number" [(ngModel)]="rentPaid" (ngModelChange)="save()" min="0" class="ft-input" placeholder="e.g. 180000" />
          </div>
          <div class="ft-field">
            <label class="ft-label" for="homeLoanInterest">Home Loan Interest (₹ / year, Sec 24)</label>
            <input id="homeLoanInterest" type="number" [(ngModel)]="homeLoanInterest" (ngModelChange)="save()" min="0" class="ft-input" placeholder="Max ₹2,00,000" />
          </div>
        </div>
      </div>

      @if (regime() === 'old') {
        <!-- ══ 80C TRACKER ══ -->
        <div class="ft-card ft-card-lift">
          <div class="ft-section-head">
            <div>
              <h3 class="ft-section-title">Section 80C Investments</h3>
              <p class="ft-section-sub">Annual limit: ₹1,50,000</p>
            </div>
            <div class="text-right">
              <div class="tracker-total" [style.color]="total80C() >= 150000 ? '#10B981' : '#FF5C5C'">
                {{ total80C() | currencyFormat }} / ₹1.5L
              </div>
              <div class="tracker-status" [style.color]="total80C() >= 150000 ? '#10B981' : 'var(--color-text-muted)'">
                {{ total80C() >= 150000 ? '✓ Limit reached' : (150000 - total80C() | currencyFormat) + ' remaining' }}
              </div>
            </div>
          </div>
          <div class="c80-track-wrap">
            <div style="flex:1;">
              <app-progress-bar
                [percentage]="min100(total80C() / 1500)"
                [color]="total80C() >= 150000 ? '#10B981' : '#6366F1'"
                [showLabel]="false"
                size="sm"
              />
            </div>
            <span class="c80-track-pct" [style.color]="total80C() >= 150000 ? '#10B981' : '#6366F1'">
              {{ min100(total80C() / 1500) | number:'1.0-0' }}%
            </span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            @for (item of sections80C; track item.id) {
              <div class="invest-item">
                <div class="invest-item__head">
                  <div class="invest-icon" [style.background]="item.color + '18'">{{ item.icon }}</div>
                  <div class="flex-1 min-w-0">
                    <div class="invest-label">{{ item.label }}</div>
                    <div class="invest-limit">Limit: {{ item.limit | currencyFormat }}</div>
                  </div>
                  @if (item.invested > 0) {
                    <div class="invest-filled" [style.color]="item.color">{{ item.invested | currencyFormat }}</div>
                  }
                </div>
                <input type="number" [(ngModel)]="item.invested" (ngModelChange)="save()" min="0"
                  class="ft-input text-sm" [placeholder]="'Amount invested (max ' + (item.limit/1000) + 'K)'"/>
              </div>
            }
          </div>
        </div>

        <!-- ══ OTHER SECTIONS ══ -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          @for (sec of otherSections; track sec.id) {
            <div class="ft-card ft-card-lift">
              <div class="other-sec-head">
                <div class="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0" [style.background]="sec.color + '18'">{{ sec.icon }}</div>
                <div class="flex-1 min-w-0">
                  <div class="text-xs font-bold" style="color:var(--color-text-primary);">{{ sec.section }}</div>
                  <div class="text-[11px]" style="color:var(--color-text-muted);">{{ sec.label }}</div>
                </div>
              </div>
              <app-progress-bar
                [percentage]="min100(sec.invested / sec.limit * 100)"
                [color]="sec.color"
                [showLabel]="false"
                size="xs"
              />
              <input type="number" [(ngModel)]="sec.invested" (ngModelChange)="save()" min="0"
                class="ft-input text-sm" [placeholder]="'Max: ₹' + (sec.limit / 1000) + 'K'" />
              <div class="text-[11px] mt-1" style="color:var(--color-text-muted);">{{ sec.description }}</div>
            </div>
          }
        </div>
      } @else {
        <!-- New regime info -->
        <div class="ft-card" style="background:rgba(99,102,241,0.05);border-color:rgba(99,102,241,0.2);">
          <div class="flex items-start gap-4">
            <div class="text-2xl">ℹ️</div>
            <div>
              <h3 class="text-sm font-bold mb-1" style="color:var(--color-text-primary);">New Regime — Simplified Deductions</h3>
              <p class="text-xs leading-relaxed" style="color:var(--color-text-muted);">
                Under the new tax regime, most deductions (80C, 80D, HRA) are not available. You get a flat ₹75,000 standard deduction. Lower slab rates apply. Switch to Old Regime if your total deductions exceed ₹3.75L.
              </p>
              <div class="mt-3 flex items-center gap-2">
                <span class="badge badge-blue">Standard deduction: ₹75,000</span>
                <span class="badge" style="background:rgba(16,185,129,0.1);color:#10B981;border:1px solid rgba(16,185,129,0.2);">No declaration needed</span>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- ══ TAX SLAB BREAKDOWN ══ -->
      <div class="ft-card ft-card-lift">
        <div class="ft-section-head"><div><h3 class="ft-section-title">Tax Slab Breakdown</h3></div></div>
        <div class="slab-list">
          @for (slab of activeSlabs(); track slab.min) {
            @if (taxableIncome() > slab.min && slab.rate > 0) {
              <div class="slab-row">
                <div class="slab-row__left">
                  <div class="slab-dot"></div>
                  <span class="slab-range">
                    ₹{{ (slab.min/100000).toFixed(1) }}L – {{ slab.max === Infinity ? 'above' : '₹' + (slab.max/100000).toFixed(1) + 'L' }}
                  </span>
                  <span class="slab-rate-badge">{{ slab.label }}</span>
                </div>
                <span class="slab-tax">{{ slabTax(slab) | currencyFormat }}</span>
              </div>
            }
          }
          <div class="slab-total">
            <span class="slab-total-label">Total Tax (before cess)</span>
            <span class="slab-total-value">{{ totalTax() | currencyFormat }}</span>
          </div>
          <div class="slab-cess">
            <span>4% Health &amp; Education Cess</span>
            <span>{{ (totalTax() * 0.04) | currencyFormat }}</span>
          </div>
          <div class="slab-grand">
            <span>Grand Total Tax Payable</span>
            <span>{{ (totalTax() * 1.04) | currencyFormat }}</span>
          </div>
        </div>
      </div>

      <!-- ══ REGIME COMPARISON ══ -->
      <div class="regime-comparison-card">
        <div class="ft-section-head" style="margin-bottom:1.25rem;">
          <div>
            <h3 class="ft-section-title">Regime Comparison</h3>
            <p class="ft-section-sub">Which regime works better for you?</p>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div class="regime-card" [class.regime-card--active]="regime() === 'old'"
            (click)="regime.set('old'); save()">
            <div class="regime-card__label">OLD REGIME</div>
            <div class="regime-card__tax">{{ oldRegimeTax() | currencyFormat }}</div>
            <div class="regime-card__sub">With all deductions</div>
            @if (regime() === 'old') { <div class="regime-selected-badge">Selected</div> }
            @if (betterRegime() === 'old') { <div class="regime-better-badge">💡 Better choice</div> }
          </div>
          <div class="regime-card" [class.regime-card--active]="regime() === 'new'"
            (click)="regime.set('new'); save()">
            <div class="regime-card__label">NEW REGIME</div>
            <div class="regime-card__tax">{{ newRegimeTax() | currencyFormat }}</div>
            <div class="regime-card__sub">₹75,000 std. deduction</div>
            @if (regime() === 'new') { <div class="regime-selected-badge">Selected</div> }
            @if (betterRegime() === 'new') { <div class="regime-better-badge">💡 Better choice</div> }
          </div>
        </div>
        <div class="regime-saving"
          [style.background]="betterRegime() === 'old' ? 'rgba(16,185,129,0.08)' : 'rgba(99,102,241,0.08)'"
          [style.color]="betterRegime() === 'old' ? '#10B981' : '#6366F1'">
          {{ betterRegime() === 'old' ? 'Old Regime saves you' : 'New Regime saves you' }}
          {{ regimeSaving() | currencyFormat }} this FY
        </div>
      </div>

    </div>

    <style>
      /* ══ REGIME TOGGLE ══ */
      .regime-toggle { display: flex; gap: 4px; background: var(--color-bg); border: 1px solid var(--color-border); border-radius: 10px; padding: 3px; flex-shrink: 0; }
      .regime-btn { padding: 0.375rem 0.875rem; border-radius: 7px; border: none; font-size: 0.8125rem; font-weight: 600; cursor: pointer; color: var(--color-text-muted); background: transparent; transition: all 0.2s; }
      .regime-btn--active { background: #6366F1; color: #fff; box-shadow: 0 2px 8px rgba(99,102,241,0.35); }

      /* ══ 80C TRACKER ══ */
      .tracker-total { font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 800; }
      .tracker-status { font-size: 0.6875rem; color: var(--color-text-muted); font-weight: 500; margin-top: 2px; }
      .c80-track-wrap { display: flex; align-items: center; gap: 10px; margin-bottom: 1rem; }
      .c80-track { flex: 1; height: 6px; background: var(--color-border); border-radius: 999px; overflow: hidden; }
      .c80-track-fill { height: 100%; border-radius: 999px; transition: width 0.6s cubic-bezier(0.34,1.56,0.64,1); }
      .c80-track-pct { font-size: 0.75rem; font-weight: 700; flex-shrink: 0; min-width: 2.5rem; text-align: right; }

      .invest-item { padding: 0.875rem 1rem; border-radius: 0.875rem; background: var(--color-bg); border: 1px solid var(--color-border); display: flex; flex-direction: column; gap: 0.625rem; transition: border-color 0.2s, box-shadow 0.2s; }
      .invest-item:hover { border-color: rgba(99,102,241,0.3); box-shadow: 0 4px 16px rgba(99,102,241,0.08); }
      .invest-item__head { display: flex; align-items: center; gap: 0.625rem; }
      .invest-icon { width: 32px; height: 32px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 1rem; flex-shrink: 0; transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1); }
      .invest-item:hover .invest-icon { transform: scale(1.1) rotate(-4deg); }
      .invest-label { font-size: 0.8125rem; font-weight: 700; color: var(--color-text-primary); }
      .invest-limit { font-size: 0.6875rem; color: var(--color-text-muted); }
      .invest-filled { font-family: 'JetBrains Mono', monospace; font-size: 0.8125rem; font-weight: 700; flex-shrink: 0; }

      .other-sec-head { display: flex; align-items: center; gap: 0.625rem; margin-bottom: 0.75rem; }
      .other-track { height: 4px; background: var(--color-border); border-radius: 999px; overflow: hidden; margin-bottom: 0.625rem; }
      .other-track-fill { height: 100%; border-radius: 999px; transition: width 0.5s cubic-bezier(0.34,1.56,0.64,1); }

      /* ══ SLAB LIST ══ */
      .slab-list { display: flex; flex-direction: column; gap: 4px; }
      .slab-row { display: flex; align-items: center; justify-content: space-between; padding: 0.625rem 1rem; border-radius: 0.625rem; background: var(--color-bg); transition: background 0.12s, transform 0.18s cubic-bezier(0.34,1.56,0.64,1); cursor: default; }
      .slab-row:hover { background: var(--color-surface-raised); transform: translateX(4px); }
      .slab-row__left { display: flex; align-items: center; gap: 0.625rem; }
      .slab-dot { width: 7px; height: 7px; border-radius: 50%; background: #6366F1; flex-shrink: 0; }
      .slab-range { font-size: 0.875rem; font-weight: 500; color: var(--color-text-secondary); }
      .slab-rate-badge { font-size: 0.6875rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: rgba(239,68,68,0.1); color: #EF4444; border: 1px solid rgba(239,68,68,0.2); }
      .slab-tax { font-family: 'JetBrains Mono', monospace; font-size: 0.9375rem; font-weight: 700; color: #EF4444; }
      .slab-total { display: flex; align-items: center; justify-content: space-between; padding: 0.625rem 1rem; border-radius: 0.625rem; background: rgba(239,68,68,0.06); border: 1px solid rgba(239,68,68,0.15); margin-top: 0.25rem; }
      .slab-total-label { font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary); }
      .slab-total-value { font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 800; color: #EF4444; }
      .slab-cess { display: flex; align-items: center; justify-content: space-between; padding: 0.375rem 1rem; font-size: 0.75rem; color: var(--color-text-muted); }
      .slab-grand { display: flex; align-items: center; justify-content: space-between; padding: 0.625rem 1rem; border-radius: 0.625rem; background: var(--color-bg); font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary); }
      .slab-grand span:last-child { font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 800; color: #EF4444; }

      /* ══ REGIME COMPARISON ══ */
      .regime-comparison-card { background: linear-gradient(135deg, rgba(99,102,241,0.05), rgba(139,92,246,0.04)); border: 1px solid rgba(99,102,241,0.15); border-radius: 1.25rem; padding: 1.5rem; }
      .regime-card { padding: 1rem; border-radius: 0.875rem; text-align: center; cursor: pointer; border: 1.5px solid var(--color-border); background: var(--color-bg); transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.25s ease, border-color 0.25s ease; display: flex; flex-direction: column; align-items: center; gap: 4px; }
      .regime-card:hover { transform: translateY(-2px); box-shadow: 0 6px 24px rgba(99,102,241,0.15); border-color: rgba(99,102,241,0.35); }
      .regime-card--active { background: rgba(99,102,241,0.08); border-color: #6366F1 !important; box-shadow: 0 4px 16px rgba(99,102,241,0.2); }
      .regime-card__label { font-size: 0.625rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: var(--color-text-muted); }
      .regime-card__tax { font-family: 'JetBrains Mono', monospace; font-size: 1.375rem; font-weight: 800; color: #EF4444; letter-spacing: -0.04em; }
      .regime-card__sub { font-size: 0.6875rem; color: var(--color-text-muted); }
      .regime-selected-badge { font-size: 0.625rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: rgba(99,102,241,0.15); color: #6366F1; border: 1px solid rgba(99,102,241,0.3); }
      .regime-better-badge { font-size: 0.625rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: rgba(16,185,129,0.12); color: #10B981; border: 1px solid rgba(16,185,129,0.25); }
      .regime-saving { margin-top: 1rem; padding: 0.75rem 1rem; border-radius: 0.875rem; text-align: center; font-size: 0.875rem; font-weight: 600; }

    </style>
  `,
})
export class TaxComponent implements OnInit, OnDestroy {
  readonly Infinity = Infinity;
  private readonly currencyPipe = inject(CurrencyFormatPipe);
  private readonly taxService = inject(TaxStateService);
  private readonly toast = inject(ToastService);
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  readonly bannerKpis = computed<BannerKpi[]>(() => [
    { label: 'Taxable Income', value: this.currencyPipe.transform(this.taxableIncome()) ?? '' },
    { label: 'Estimated Tax', value: this.currencyPipe.transform(Math.round(this.totalTax() * 1.04)) ?? '', color: 'rgba(255,160,160,0.95)' },
    { label: 'Total Deductions', value: this.currencyPipe.transform(this.totalDeductions()) ?? '', color: 'rgba(160,255,220,0.95)' },
    { label: 'Deduction Room', value: this.currencyPipe.transform(this.remainingDeductionScope()) ?? '', color: 'rgba(255,220,120,0.95)' },
  ]);

  annualIncome     = 0;
  hraReceived      = 0;
  rentPaid         = 0;
  homeLoanInterest = 0;

  readonly regime = signal<'old' | 'new'>('old');

  sections80C: TaxSection[] = [
    { id: 'epf',   section: '80C', label: 'EPF / PF',         icon: '🏢', description: 'Employee Provident Fund', limit: 150000, invested: 0, color: '#6366F1' },
    { id: 'ppf',   section: '80C', label: 'PPF',              icon: '📮', description: 'Public Provident Fund',   limit: 150000, invested: 0, color: '#8B5CF6' },
    { id: 'elss',  section: '80C', label: 'ELSS Mutual Fund', icon: '📈', description: '3-year lock-in fund',     limit: 150000, invested: 0, color: '#EC4899' },
    { id: 'lic',   section: '80C', label: 'LIC / Life Insurance', icon: '🛡️', description: 'Life insurance premium', limit: 150000, invested: 0, color: '#F59E0B' },
    { id: 'nsc',   section: '80C', label: 'NSC',              icon: '📜', description: 'National Savings Certificate', limit: 150000, invested: 0, color: '#10B981' },
    { id: 'hlprincipal', section: '80C', label: 'Home Loan Principal', icon: '🏠', description: 'Repayment of principal', limit: 150000, invested: 0, color: '#06B6D4' },
  ];

  otherSections: TaxSection[] = [
    { id: '80d',   section: '80D',  label: 'Medical Insurance', icon: '🏥', description: 'Self + family: ₹25K; parents: ₹25K extra', limit: 50000, invested: 0, color: '#EF4444' },
    { id: '80ccd', section: '80CCD(1B)', label: 'NPS Additional', icon: '🌱', description: 'Additional NPS deduction', limit: 50000, invested: 0, color: '#10B981' },
    { id: '80e',   section: '80E',  label: 'Education Loan Interest', icon: '🎓', description: 'Interest on higher education loan', limit: 999999, invested: 0, color: '#8B5CF6' },
  ];

  currentFY(): string {
    const y = new Date().getFullYear();
    const m = new Date().getMonth();
    return m >= 3 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
  }

  readonly total80C = computed(() => {
    const raw = this.sections80C.reduce((s, i) => s + (i.invested || 0), 0);
    return Math.min(raw, 150000);
  });

  readonly hraExemption = computed(() => {
    if (!this.annualIncome || !this.hraReceived || !this.rentPaid) return 0;
    const basicSalary = this.annualIncome * 0.4;
    const opt1 = this.hraReceived;
    const opt2 = this.rentPaid - 0.1 * basicSalary;
    const opt3 = 0.5 * basicSalary;
    return Math.max(0, Math.min(opt1, opt2, opt3));
  });

  readonly totalDeductions = computed(() => {
    if (this.regime() === 'new') return 75000;
    const sec24 = Math.min(this.homeLoanInterest || 0, 200000);
    const otherTotal = this.otherSections.reduce((s, i) => s + Math.min(i.invested || 0, i.limit), 0);
    return this.total80C() + this.hraExemption() + sec24 + otherTotal + 50000; // 50K standard deduction
  });

  readonly taxableIncome = computed(() => {
    return Math.max(0, (this.annualIncome || 0) - this.totalDeductions());
  });

  readonly activeSlabs = computed(() => this.regime() === 'old' ? OLD_REGIME_SLABS : NEW_REGIME_SLABS);

  readonly totalTax = computed(() => {
    return this.regime() === 'old' ? this.calcTax(this.taxableIncome(), OLD_REGIME_SLABS)
                                   : this.calcTax(this.taxableIncome(), NEW_REGIME_SLABS);
  });

  readonly oldRegimeTax = computed(() => {
    const deductions = this.totalDeductions();
    const taxable = Math.max(0, (this.annualIncome || 0) - deductions);
    return this.calcTax(taxable, OLD_REGIME_SLABS);
  });

  readonly newRegimeTax = computed(() => {
    const taxable = Math.max(0, (this.annualIncome || 0) - 75000);
    return this.calcTax(taxable, NEW_REGIME_SLABS);
  });

  readonly betterRegime = computed(() => this.oldRegimeTax() <= this.newRegimeTax() ? 'old' : 'new');
  readonly regimeSaving = computed(() => Math.abs(this.oldRegimeTax() - this.newRegimeTax()));

  readonly remainingDeductionScope = computed(() => {
    if (this.regime() === 'new') return 0;
    const used80C = this.sections80C.reduce((s, i) => s + (i.invested || 0), 0);
    return Math.max(0, 150000 - used80C);
  });

  slabTax(slab: TaxSlab): number {
    const income = this.taxableIncome();
    if (income <= slab.min) return 0;
    const taxable = Math.min(income, slab.max === Infinity ? income : slab.max) - slab.min;
    return Math.max(0, taxable * slab.rate / 100);
  }

  min100(val: number): number { return Math.min(100, Math.max(0, val)); }

  private calcTax(income: number, slabs: TaxSlab[]): number {
    let tax = 0;
    for (const slab of slabs) {
      if (income > slab.min) {
        const taxable = Math.min(income, slab.max === Infinity ? income : slab.max) - slab.min;
        tax += Math.max(0, taxable * slab.rate / 100);
      }
    }
    return Math.round(tax);
  }

  ngOnInit(): void { this.load(); }

  ngOnDestroy(): void {
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.flush(); }
  }

  /** Debounce the many keystroke/regime changes into a single backend write. */
  save(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 600);
  }

  private snapshot(): TaxState {
    return {
      annualIncome: this.annualIncome || 0,
      hraReceived: this.hraReceived || 0,
      rentPaid: this.rentPaid || 0,
      homeLoanInterest: this.homeLoanInterest || 0,
      regime: this.regime(),
      sections80C: this.sections80C.map(s => ({ id: s.id, invested: s.invested || 0 })),
      otherSections: this.otherSections.map(s => ({ id: s.id, invested: s.invested || 0 })),
    };
  }

  private flush(): void {
    this.saveTimer = null;
    this.taxService.saveState(this.snapshot()).subscribe({
      error: () => this.toast.error('Could not save tax plan — please retry.'),
    });
  }

  private load(): void {
    this.taxService.getState().subscribe({
      next: (data) => {
        this.annualIncome     = data.annualIncome     ?? 0;
        this.hraReceived      = data.hraReceived      ?? 0;
        this.rentPaid         = data.rentPaid         ?? 0;
        this.homeLoanInterest = data.homeLoanInterest ?? 0;
        this.regime.set(data.regime ?? 'old');
        for (const saved of (data.sections80C ?? [])) {
          const found = this.sections80C.find(s => s.id === saved.id);
          if (found) found.invested = saved.invested;
        }
        for (const saved of (data.otherSections ?? [])) {
          const found = this.otherSections.find(s => s.id === saved.id);
          if (found) found.invested = saved.invested;
        }
      },
      error: () => { /* first run / offline: keep defaults */ },
    });
  }
}

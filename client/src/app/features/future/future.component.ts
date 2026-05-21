import {
  Component, OnInit, OnDestroy, AfterViewInit,
  ViewChild, ElementRef, inject, signal, computed,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { Chart, registerables } from 'chart.js';

import { AnalyticsService } from '../analytics/services/analytics.service';
import { NetworthService } from '../networth/networth.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics } from '../../shared/types/index';
import { NetworthSummary } from '../networth/networth.service';

Chart.register(...registerables);

type RetirementStatus = 'Struggling' | 'Surviving' | 'Comfortable' | 'Thriving';

interface RetirementScenario {
  label: string;
  color: string;
  corpus: number;
  monthlyIncome: number;
  monthlySavings: number;
  rate: number;
}

interface FutureInputs {
  currentAge: number;
  retirementAge: number;
  annualIncome: number;
  currentSavings: number;
  monthlySavings: number;
  annualReturnRate: number;
}

const STORAGE_KEY = 'ft_future';

// FV = PMT * ((1+r)^n - 1) / r + PV * (1+r)^n
function futureValue(pmt: number, annualRate: number, months: number, pv = 0): number {
  const r = annualRate / 12 / 100;
  if (r === 0) return pmt * months + pv;
  const growth = Math.pow(1 + r, months);
  return pmt * ((growth - 1) / r) + pv * growth;
}

@Component({
  selector: 'app-future',
  standalone: true,
  imports: [CurrencyFormatPipe, FormsModule],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Future Planning</span>
          <h1 class="ft-page-title">Your 2050 Self</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Project your financial position at retirement. See what small changes do to the endgame.</p>
        </div>
      </div>

      @if (loading()) {
        <div class="ft-card shimmer" style="height: 300px;"></div>
        <div class="ft-card shimmer" style="height: 320px;"></div>
      } @else {

        <!-- ── Inputs Card ── -->
        <div class="ft-card">
          <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); margin-bottom: 18px;">
            Your Details
          </h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

            <div class="ft-field">
              <label class="ft-label">Current Age</label>
              <input type="number" class="ft-input" [(ngModel)]="inputs.currentAge"
                (ngModelChange)="onInputChange()" min="18" max="70" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Retirement Age</label>
              <input type="number" class="ft-input" [(ngModel)]="inputs.retirementAge"
                (ngModelChange)="onInputChange()" min="40" max="80" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Annual Income (₹)</label>
              <input type="number" class="ft-input" [(ngModel)]="inputs.annualIncome"
                (ngModelChange)="onInputChange()" min="0" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Current Savings / Investments (₹)</label>
              <input type="number" class="ft-input" [(ngModel)]="inputs.currentSavings"
                (ngModelChange)="onInputChange()" min="0" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Monthly Savings (₹)</label>
              <input type="number" class="ft-input" [(ngModel)]="inputs.monthlySavings"
                (ngModelChange)="onInputChange()" min="0" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Expected Annual Return (%)</label>
              <input type="number" class="ft-input" [(ngModel)]="inputs.annualReturnRate"
                (ngModelChange)="onInputChange()" min="1" max="25" step="0.5" />
            </div>
          </div>

          <!-- Years to retirement -->
          <div class="mt-4 flex items-center gap-3 px-4 py-3 rounded-xl"
            style="background: var(--color-bg); border: 1px solid var(--color-border);">
            <span style="font-size: 1.5rem;">⏳</span>
            <div>
              <p style="font-size: 0.75rem; color: var(--color-text-muted); font-weight: 600;">Years to Retirement</p>
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 800; font-size: 1.5rem; color: var(--color-text-primary);">
                {{ yearsToRetirement() }}
                <span style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-muted);">years</span>
              </p>
            </div>
          </div>
        </div>

        <!-- ── Scenario Cards ── -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          @for (s of scenarios(); track s.label) {
            <div class="ft-card" [style.border]="'1.5px solid ' + s.color + '35'">
              <div class="flex items-center gap-2 mb-3">
                <span class="badge"
                  [style.background]="s.color + '18'"
                  [style.color]="s.color"
                  [style.border]="'1px solid ' + s.color + '35'"
                  style="font-size: 0.6875rem; font-weight: 700;">
                  {{ s.label }}
                </span>
              </div>
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 800; font-size: 1.625rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                {{ s.corpus | currencyFormat }}
              </p>
              <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 4px;">retirement corpus</p>

              <div class="mt-3 pt-3" style="border-top: 1px solid var(--color-border);">
                <p style="font-size: 0.6875rem; color: var(--color-text-muted); margin-bottom: 2px;">Monthly income at retirement</p>
                <p style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1rem;" [style.color]="s.color">
                  {{ s.monthlyIncome | currencyFormat }} / mo
                </p>
              </div>

              <div class="mt-2 pt-2" style="border-top: 1px solid var(--color-border);">
                <p style="font-size: 0.6875rem; color: var(--color-text-muted);">
                  Saving {{ s.monthlySavings | currencyFormat }}/mo at {{ s.rate }}% p.a.
                </p>
              </div>

              <!-- Status label -->
              <div class="mt-3">
                <span class="badge" style="font-size: 0.6875rem; font-weight: 700;"
                  [style.background]="retirementStatusColor(s.corpus) + '18'"
                  [style.color]="retirementStatusColor(s.corpus)"
                  [style.border]="'1px solid ' + retirementStatusColor(s.corpus) + '35'">
                  {{ retirementStatus(s.corpus) }}
                </span>
              </div>
            </div>
          }
        </div>

        <!-- ── Projection Chart ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); letter-spacing: -0.01em;">
                Wealth Growth Projection
              </h3>
              <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 2px;">
                3 scenarios from today to retirement year {{ retirementYear() }}
              </p>
            </div>
            <div class="flex flex-col gap-1 text-xs font-semibold" style="color: var(--color-text-muted);">
              @for (s of scenarios(); track s.label) {
                <span class="flex items-center gap-1.5">
                  <span style="display: inline-block; width: 20px; height: 3px; border-radius: 2px;"
                    [style.background]="s.color"></span>
                  {{ s.label }}
                </span>
              }
            </div>
          </div>
          <canvas #projectionChart height="220"></canvas>
        </div>

        <!-- ── Key Insight ── -->
        <div class="ft-card" style="border: 1.5px solid rgba(99,102,241,0.25); background: rgba(99,102,241,0.04);">
          <div class="flex items-start gap-4">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
              style="background: rgba(99,102,241,0.15);">
              <span style="font-size: 1.25rem;">💡</span>
            </div>
            <div>
              <h4 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); margin-bottom: 6px;">
                Key Insight
              </h4>
              <p style="font-size: 0.875rem; color: var(--color-text-secondary); line-height: 1.6;">
                {{ keyInsight() }}
              </p>
            </div>
          </div>
        </div>

      }
    </div>
  `,
})
export class FutureComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('projectionChart') projectionChartRef!: ElementRef<HTMLCanvasElement>;

  private readonly analyticsService = inject(AnalyticsService);
  private readonly networthService = inject(NetworthService);

  readonly loading = signal(true);
  private chart: Chart | null = null;
  private dataReady = false;

  inputs: FutureInputs = {
    currentAge: 28,
    retirementAge: 60,
    annualIncome: 0,
    currentSavings: 0,
    monthlySavings: 0,
    annualReturnRate: 10,
  };

  readonly yearsToRetirement = computed(() =>
    Math.max(0, this.inputs.retirementAge - this.inputs.currentAge)
  );

  readonly retirementYear = computed(() =>
    new Date().getFullYear() + this.yearsToRetirement()
  );

  readonly scenarios = computed<RetirementScenario[]>(() => {
    const months = this.yearsToRetirement() * 12;
    const pv = this.inputs.currentSavings;
    const pmt = this.inputs.monthlySavings;
    const rate = this.inputs.annualReturnRate;
    const retYears = Math.max(20, 85 - this.inputs.retirementAge);

    const calcMonthly = (corpus: number) =>
      Math.round(corpus / (retYears * 12));

    const corpus1 = Math.round(futureValue(pmt, rate, months, pv));
    const corpus2 = Math.round(futureValue(pmt * 1.1, rate, months, pv));
    const corpus3 = Math.round(futureValue(
      Math.max(pmt, this.inputs.annualIncome / 12 * 0.35),
      Math.max(12, rate),
      months,
      pv
    ));

    return [
      {
        label: 'Current Trajectory',
        color: '#6366F1',
        corpus: corpus1,
        monthlyIncome: calcMonthly(corpus1),
        monthlySavings: pmt,
        rate,
      },
      {
        label: '+10% More Savings',
        color: '#10b981',
        corpus: corpus2,
        monthlyIncome: calcMonthly(corpus2),
        monthlySavings: Math.round(pmt * 1.1),
        rate,
      },
      {
        label: 'All-In Investor',
        color: '#FF5C5C',
        corpus: corpus3,
        monthlyIncome: calcMonthly(corpus3),
        monthlySavings: Math.max(pmt, Math.round(this.inputs.annualIncome / 12 * 0.35)),
        rate: Math.max(12, rate),
      },
    ];
  });

  readonly keyInsight = computed(() => {
    const s = this.scenarios();
    if (!s.length) return '';
    const base = s[0].corpus;
    const plus10 = s[1].corpus;
    const addedCorpus = plus10 - base;
    const addedMonthly = s[0].monthlySavings * 0.1;
    return `Increasing your monthly savings by just ₹${Math.round(addedMonthly).toLocaleString('en-IN')} (10% more) adds ₹${addedCorpus.toLocaleString('en-IN')} to your retirement corpus — that's an extra ₹${(s[1].monthlyIncome - s[0].monthlyIncome).toLocaleString('en-IN')}/month at retirement. Small consistent increases, compounded over ${this.yearsToRetirement()} years, make an extraordinary difference.`;
  });

  retirementStatus(corpus: number): RetirementStatus {
    if (corpus < 5_000_000) return 'Struggling';
    if (corpus < 20_000_000) return 'Surviving';
    if (corpus < 50_000_000) return 'Comfortable';
    return 'Thriving';
  }

  retirementStatusColor(corpus: number): string {
    const s = this.retirementStatus(corpus);
    if (s === 'Thriving') return '#10b981';
    if (s === 'Comfortable') return '#6366F1';
    if (s === 'Surviving') return '#f59e0b';
    return '#FF5C5C';
  }

  onInputChange(): void {
    this.saveToStorage();
    setTimeout(() => this.renderChart(), 30);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.loadFromStorage();

    forkJoin({
      dashboard: this.analyticsService.getDashboard(),
      networth: this.networthService.getSummary(),
    }).subscribe({
      next: ({ dashboard, networth }: { dashboard: DashboardAnalytics; networth: NetworthSummary }) => {
        // Pre-fill from API if not already customised
        const saved = this.loadFromStorageRaw();
        if (!saved) {
          this.inputs.annualIncome = dashboard.monthlyIncome * 12;
          this.inputs.currentSavings = Math.max(0, networth.netWorth);
          this.inputs.monthlySavings = Math.max(0, dashboard.monthlyIncome - dashboard.monthlyExpenses);
        }
        this.loading.set(false);
        this.dataReady = true;
        setTimeout(() => this.renderChart(), 60);
      },
      error: () => this.loading.set(false),
    });
  }

  ngAfterViewInit(): void {
    if (this.dataReady) setTimeout(() => this.renderChart(), 60);
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  // ── Storage ───────────────────────────────────────────────────────────────

  private loadFromStorageRaw(): FutureInputs | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  private loadFromStorage(): void {
    const saved = this.loadFromStorageRaw();
    if (saved) this.inputs = { ...this.inputs, ...saved };
  }

  private saveToStorage(): void {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.inputs)); } catch {}
  }

  // ── Chart ─────────────────────────────────────────────────────────────────

  private renderChart(): void {
    const canvas = this.projectionChartRef?.nativeElement;
    if (!canvas) return;
    this.chart?.destroy();

    const years = this.yearsToRetirement();
    if (years <= 0) return;

    const stepYears = Math.max(1, Math.floor(years / 10));
    const yearLabels: number[] = [];
    const baseYear = new Date().getFullYear();
    for (let y = 0; y <= years; y += stepYears) yearLabels.push(baseYear + y);
    if (yearLabels[yearLabels.length - 1] !== baseYear + years) yearLabels.push(baseYear + years);

    const buildCurve = (pmt: number, rate: number, pv: number) =>
      yearLabels.map(yr => Math.round(futureValue(pmt, rate, (yr - baseYear) * 12, pv)));

    const s = this.scenarios();
    const pv = this.inputs.currentSavings;

    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: yearLabels.map(String),
        datasets: s.map(sc => ({
          label: sc.label,
          data: buildCurve(sc.monthlySavings, sc.rate, pv),
          borderColor: sc.color,
          backgroundColor: sc.color + '15',
          borderWidth: 2.5,
          pointRadius: 3,
          tension: 0.4,
          fill: false,
        })),
      },
      options: {
        responsive: true,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.dataset.label}: ₹${Math.round(ctx.parsed.y ?? 0).toLocaleString('en-IN')}`,
            },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.05)' },
            ticks: {
              callback: val => {
                const n = Number(val);
                if (n >= 10_000_000) return '₹' + (n / 10_000_000).toFixed(1) + 'Cr';
                if (n >= 100_000) return '₹' + (n / 100_000).toFixed(0) + 'L';
                return '₹' + n.toLocaleString('en-IN');
              },
              font: { size: 11 },
            },
          },
          x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    });
  }
}

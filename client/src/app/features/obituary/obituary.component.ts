import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';

import { AnalyticsService } from '../analytics/services/analytics.service';
import { NetworthService, NetworthSummary } from '../networth/networth.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics, getCategoryById } from '../../shared/types/index';

const LS_KEY = 'ft_obituary';
const LS_REGRET = 'ft_regret';

interface ObituaryInputs {
  currentAge: number;
  lifeExpectancy: number;
}

interface HabitChange {
  icon: string;
  title: string;
  action: string;
  impact: number; // rupees added to corpus
}

function compoundGrowth(principal: number, annualRate: number, years: number): number {
  return principal * Math.pow(1 + annualRate, years);
}

function futureValueAnnuity(monthlyPmt: number, annualRate: number, years: number): number {
  const r = annualRate / 12;
  const n = years * 12;
  if (r === 0) return monthlyPmt * n;
  return monthlyPmt * ((Math.pow(1 + r, n) - 1) / r);
}

@Component({
  selector: 'app-obituary',
  standalone: true,
  imports: [DecimalPipe, FormsModule, CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Life Perspective</span>
          <h1 class="ft-page-title">Financial Obituary</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">If you continue exactly as you are for {{ yearsRemaining() }} more years — here's your financial legacy.</p>
        </div>
      </div>

      <!-- ── User Inputs ── -->
      <div class="ft-card">
        <div class="ft-section-head"><div><h3 class="ft-section-title">Your Timeline</h3></div></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="ft-field">
            <label class="ft-label">Current Age</label>
            <input class="ft-input" type="number" [(ngModel)]="inputs.currentAge" (ngModelChange)="onInputChange()" min="18" max="80" />
          </div>
          <div class="ft-field">
            <label class="ft-label">Life Expectancy</label>
            <input class="ft-input" type="number" [(ngModel)]="inputs.lifeExpectancy" (ngModelChange)="onInputChange()" min="50" max="100" />
          </div>
        </div>
        <p class="text-xs mt-3" style="color: var(--color-text-muted);">
          {{ yearsRemaining() }} years remaining · Growth assumed at 8% p.a.
        </p>
      </div>

      @if (isLoading()) {
        <div class="ft-card text-center">
          <div class="shimmer" style="width:200px; height:32px; border-radius:8px; margin:0 auto 16px;"></div>
          <div class="shimmer" style="width:300px; height:60px; border-radius:8px; margin:0 auto 12px;"></div>
          <div class="shimmer" style="width:240px; height:20px; border-radius:6px; margin:0 auto;"></div>
        </div>
      } @else if (error()) {
        <div class="ft-card text-center">
          <div class="text-4xl mb-3">💀</div>
          <p style="color: var(--color-text-muted);" class="text-sm">Failed to load financial data.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      } @else {

        <!-- ═══════════════════════════════════════════════ -->
        <!-- OBITUARY DARK SECTION                          -->
        <!-- ═══════════════════════════════════════════════ -->
        <div style="background:#0D0D0F; border-radius:16px; padding:2px; border:1px solid #2a2a2e;">
          <div style="padding:32px 24px; border-radius:14px;">

            <!-- Newspaper-style header -->
            <div style="text-align:center; border-bottom:2px solid #333; padding-bottom:20px; margin-bottom:24px;">
              <p style="font-size:0.65rem; letter-spacing:0.2em; text-transform:uppercase; color:#555; font-family:'Inter',sans-serif; margin-bottom:6px;">
                The Financial Times · Financial Legacy Edition
              </p>
              <h2 style="font-family:'Syne',sans-serif; font-weight:800; font-size:1.75rem; color:#E5E5E5; letter-spacing:-0.02em; line-height:1.1; margin-bottom:4px;">
                A Life in Numbers
              </h2>
              <p style="font-size:0.75rem; color:#666;">
                Age {{ inputs.currentAge }} → {{ inputs.lifeExpectancy }} · {{ yearsRemaining() }} years of financial life ahead
              </p>
            </div>

            <!-- ── Section 1: The Verdict ── -->
            <div style="margin-bottom:28px;">
              <p style="font-size:0.65rem; letter-spacing:0.15em; text-transform:uppercase; color:#FF5C5C; font-family:'Inter',sans-serif; margin-bottom:10px;">
                I. The Verdict
              </p>
              <div style="background:#161618; border-radius:12px; padding:20px; border:1px solid #222;">
                <p style="font-size:1.1rem; line-height:1.7; color:#C5C5C5; font-family:'Inter',sans-serif; font-style:italic;">
                  "On the current path, by age <strong style="color:#E5E5E5;">{{ inputs.lifeExpectancy }}</strong>,
                  the estate will hold approximately
                  <strong style="font-family:'JetBrains Mono',monospace; color:#FF5C5C; font-style:normal;">{{ currentTrajectoryCorpus() | currencyFormat }}</strong>.
                  After remaining liabilities, the net legacy stands at
                  <strong style="font-family:'JetBrains Mono',monospace; color:#10B981; font-style:normal;">{{ netLegacy() | currencyFormat }}</strong>."
                </p>
                @if (monthlySavings() <= 0) {
                  <p style="margin-top:12px; font-size:0.875rem; color:#FF5C5C; font-weight:600;">
                    ⚠️ Currently spending more than earning. Corpus depletes over time.
                  </p>
                }
              </div>
            </div>

            <!-- ── Section 2: The Numbers ── -->
            <div style="margin-bottom:28px;">
              <p style="font-size:0.65rem; letter-spacing:0.15em; text-transform:uppercase; color:#FF5C5C; font-family:'Inter',sans-serif; margin-bottom:10px;">
                II. The Numbers
              </p>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div style="background:#161618; border-radius:10px; padding:16px; border:1px solid #222; text-align:center;">
                  <p style="font-size:0.65rem; letter-spacing:0.12em; text-transform:uppercase; color:#555; margin-bottom:6px;">Total Lifetime Income</p>
                  <p style="font-family:'JetBrains Mono',monospace; font-size:1.1rem; font-weight:800; color:#10B981;">
                    {{ totalLifetimeIncome() | currencyFormat }}
                  </p>
                  <p style="font-size:0.65rem; color:#444; margin-top:4px;">{{ monthlyIncome() | currencyFormat }}/mo × {{ yearsRemaining() * 12 }} months</p>
                </div>
                <div style="background:#161618; border-radius:10px; padding:16px; border:1px solid #222; text-align:center;">
                  <p style="font-size:0.65rem; letter-spacing:0.12em; text-transform:uppercase; color:#555; margin-bottom:6px;">Total Lifetime Expenses</p>
                  <p style="font-family:'JetBrains Mono',monospace; font-size:1.1rem; font-weight:800; color:#FF5C5C;">
                    {{ totalLifetimeExpenses() | currencyFormat }}
                  </p>
                  <p style="font-size:0.65rem; color:#444; margin-top:4px;">{{ monthlyExpenses() | currencyFormat }}/mo × {{ yearsRemaining() * 12 }} months</p>
                </div>
                <div style="background:#161618; border-radius:10px; padding:16px; border:1px solid #222; text-align:center;">
                  <p style="font-size:0.65rem; letter-spacing:0.12em; text-transform:uppercase; color:#555; margin-bottom:6px;">Wealth at End</p>
                  <p style="font-family:'JetBrains Mono',monospace; font-size:1.1rem; font-weight:800; color:#E5E5E5;">
                    {{ currentTrajectoryCorpus() | currencyFormat }}
                  </p>
                  <p style="font-size:0.65rem; color:#444; margin-top:4px;">compounded at 8% p.a.</p>
                </div>
              </div>
            </div>

            <!-- ── Section 3: The Regret Line ── -->
            <div style="margin-bottom:28px;">
              <p style="font-size:0.65rem; letter-spacing:0.15em; text-transform:uppercase; color:#FF5C5C; font-family:'Inter',sans-serif; margin-bottom:10px;">
                III. The Regret Line
              </p>
              <div style="background:#1a1010; border-radius:12px; padding:20px; border:1px solid #3a2020;">
                <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
                  <span style="font-size:1.5rem;">😬</span>
                  <div>
                    <p style="font-family:'JetBrains Mono',monospace; font-size:1.25rem; font-weight:800; color:#FF5C5C;">
                      {{ regretSpend() | currencyFormat }}
                    </p>
                    <p style="font-size:0.75rem; color:#888;">estimated lifetime regret spending</p>
                  </div>
                </div>
                <p style="font-size:0.875rem; color:#999; line-height:1.6;">
                  @if (hasRegretData()) {
                    Based on your regret ratings, {{ regretPct() | number:'1.0-0' }}% of your spending is regretted.
                    Over {{ yearsRemaining() }} years, that compounds to
                    <strong style="color:#FF5C5C;">{{ regretSpend() | currencyFormat }}</strong> you will wish you had differently.
                  } @else {
                    Estimated at 15% of total lifetime expenses — the industry average for spending regret.
                    Track your actual regret rate in the Regret Ledger to refine this number.
                  }
                </p>
              </div>
            </div>

            <!-- ── Section 4: The Alternative ── -->
            <div style="margin-bottom:28px;">
              <p style="font-size:0.65rem; letter-spacing:0.15em; text-transform:uppercase; color:#FF5C5C; font-family:'Inter',sans-serif; margin-bottom:10px;">
                IV. The Alternative
              </p>
              <div style="background:#101a10; border-radius:12px; padding:20px; border:1px solid #20381e;">
                <p style="font-size:0.875rem; color:#aaa; margin-bottom:14px;">
                  If you saved <strong style="color:#10B981;">20% more</strong> each month
                  ({{ extraMonthlySavings() | currencyFormat }}/mo additional):
                </p>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div style="text-align:center;">
                    <p style="font-size:0.65rem; text-transform:uppercase; letter-spacing:0.1em; color:#555; margin-bottom:4px;">Current Path</p>
                    <p style="font-family:'JetBrains Mono',monospace; font-size:1rem; font-weight:800; color:#aaa;">
                      {{ currentTrajectoryCorpus() | currencyFormat }}
                    </p>
                  </div>
                  <div style="text-align:center; align-self:center;">
                    <p style="color:#10B981; font-size:1.25rem;">→</p>
                  </div>
                  <div style="text-align:center;">
                    <p style="font-size:0.65rem; text-transform:uppercase; letter-spacing:0.1em; color:#555; margin-bottom:4px;">Optimised Path</p>
                    <p style="font-family:'JetBrains Mono',monospace; font-size:1rem; font-weight:800; color:#10B981;">
                      {{ optimisedCorpus() | currencyFormat }}
                    </p>
                  </div>
                </div>
                <div style="margin-top:14px; padding-top:14px; border-top:1px solid #1d2e1d; text-align:center;">
                  <p style="font-size:0.75rem; color:#666; margin-bottom:4px;">Legacy Gap</p>
                  <p style="font-family:'JetBrains Mono',monospace; font-size:1.5rem; font-weight:800; color:#10B981;">
                    +{{ legacyGap() | currencyFormat }}
                  </p>
                  <p style="font-size:0.75rem; color:#666; margin-top:4px;">more wealth from saving just 20% extra</p>
                </div>
              </div>
            </div>

            <!-- ── Section 5: The Turnaround ── -->
            <div style="margin-bottom:28px;">
              <p style="font-size:0.65rem; letter-spacing:0.15em; text-transform:uppercase; color:#FF5C5C; font-family:'Inter',sans-serif; margin-bottom:10px;">
                V. Three Habits That Change Everything
              </p>
              <div style="display:flex; flex-direction:column; gap:10px;">
                @for (habit of habitChanges(); track habit.title) {
                  <div style="background:#161618; border-radius:10px; padding:14px 16px; border:1px solid #222; display:flex; align-items:center; gap:12px; justify-content:space-between;">
                    <div style="display:flex; align-items:center; gap:10px;">
                      <span style="font-size:1.25rem;">{{ habit.icon }}</span>
                      <div>
                        <p style="font-size:0.875rem; font-weight:700; color:#D5D5D5;">{{ habit.title }}</p>
                        <p style="font-size:0.75rem; color:#666;">{{ habit.action }}</p>
                      </div>
                    </div>
                    <div style="text-align:right; white-space:nowrap;">
                      <p style="font-family:'JetBrains Mono',monospace; font-size:0.875rem; font-weight:800; color:#10B981;">
                        +{{ habit.impact | currencyFormat }}
                      </p>
                      <p style="font-size:0.65rem; color:#555;">to final corpus</p>
                    </div>
                  </div>
                }
              </div>
            </div>

            <!-- ── Section 6: Financial Legacy Statement ── -->
            <div>
              <p style="font-size:0.65rem; letter-spacing:0.15em; text-transform:uppercase; color:#FF5C5C; font-family:'Inter',sans-serif; margin-bottom:10px;">
                VI. Your Financial Legacy Statement
              </p>
              <div style="background:#0f0f12; border-radius:12px; padding:24px; border:1px solid #222; position:relative; overflow:hidden;">
                <!-- Decorative quote marks -->
                <span style="position:absolute; top:-10px; left:16px; font-size:5rem; color:#1e1e22; font-family:'Syne',sans-serif; line-height:1; user-select:none;">"</span>

                <p style="font-size:1rem; line-height:1.8; color:#C5C5C5; font-family:'Inter',sans-serif; font-style:italic; position:relative; z-index:1;">
                  They lived {{ yearsRemaining() }} more years.
                  They earned <strong style="color:#E5E5E5; font-style:normal;">{{ totalLifetimeIncome() | currencyFormat }}</strong> and
                  spent <strong style="color:#E5E5E5; font-style:normal;">{{ totalLifetimeExpenses() | currencyFormat }}</strong>.
                  They left behind <strong style="font-family:'JetBrains Mono',monospace; color:#10B981; font-style:normal;">{{ netLegacy() | currencyFormat }}</strong>.

                  @if (monthlySavings() > 0) {
                    Each month they set aside <strong style="color:#6366F1; font-style:normal;">{{ monthlySavings() | currencyFormat }}</strong> for the future.
                  } @else {
                    Unfortunately, expenses exceeded income — no monthly savings were set aside.
                  }

                  They spent an estimated
                  <strong style="color:#FF5C5C; font-style:normal;">{{ regretSpend() | currencyFormat }}</strong>
                  on things they later questioned.

                  @if (currentTrajectoryCorpus() >= 5000000) {
                    Their corpus of <strong style="color:#10B981; font-style:normal;">{{ currentTrajectoryCorpus() | currencyFormat }}</strong> secured a comfortable legacy.
                  } @else if (currentTrajectoryCorpus() >= 1000000) {
                    Their corpus provided a modest but meaningful estate.
                  } @else {
                    Their corpus, while small, represented years of honest effort.
                  }
                </p>

                <div style="margin-top:20px; padding-top:16px; border-top:1px solid #1e1e22; text-align:right;">
                  <p style="font-size:0.7rem; letter-spacing:0.12em; text-transform:uppercase; color:#444;">
                    Current trajectory · 8% growth assumed
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>
        <!-- /Obituary Dark Section -->

        <!-- ── Call to Action ── -->
        <div class="ft-card text-center" style="border-color:#6366F133; background:linear-gradient(135deg, #6366F108 0%, transparent 100%);">
          <p style="font-family:'Syne',sans-serif; font-weight:800; font-size:1.125rem; color:var(--color-text-primary); margin-bottom:6px;">
            The story isn't written yet.
          </p>
          <p class="text-sm mb-4" style="color: var(--color-text-muted);">
            Saving {{ extraMonthlySavings() | currencyFormat }} more per month could add
            <span style="font-family:'JetBrains Mono',monospace; font-weight:700; color:#6366F1;">{{ legacyGap() | currencyFormat }}</span>
            to your legacy.
          </p>
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <div style="padding:10px 20px; border-radius:10px; background:#6366F122; border:1px solid #6366F144;">
              <p class="text-xs font-bold" style="color:#6366F1;">{{ optimisedCorpus() | currencyFormat }}</p>
              <p style="font-size:0.65rem; color: var(--color-text-muted);">Optimised Corpus</p>
            </div>
            <div style="padding:10px 20px; border-radius:10px; background:#FF5C5C11; border:1px solid #FF5C5C22;">
              <p class="text-xs font-bold" style="color:#FF5C5C;">{{ legacyGap() | currencyFormat }}</p>
              <p style="font-size:0.65rem; color: var(--color-text-muted);">Legacy Gap</p>
            </div>
          </div>
        </div>

      } <!-- /else -->
    </div>
  `,
})
export class ObituaryComponent implements OnInit, OnDestroy {
  private readonly analytics = inject(AnalyticsService);
  private readonly networthSvc = inject(NetworthService);

  readonly isLoading = signal(true);
  readonly error = signal(false);

  private dashboard = signal<DashboardAnalytics | null>(null);
  private networth = signal<NetworthSummary | null>(null);

  inputs: ObituaryInputs = {
    currentAge: 30,
    lifeExpectancy: 80,
  };

  // ── Derived ──
  readonly yearsRemaining = computed(() =>
    Math.max(this.inputs.lifeExpectancy - this.inputs.currentAge, 1)
  );
  readonly monthlyIncome = computed(() => this.dashboard()?.monthlyIncome ?? 0);
  readonly monthlyExpenses = computed(() => this.dashboard()?.monthlyExpenses ?? 0);
  readonly monthlySavings = computed(() =>
    this.monthlyIncome() - this.monthlyExpenses()
  );

  readonly currentNetWorth = computed(() => this.networth()?.netWorth ?? 0);

  // Corpus = FV of existing networth + FV of monthly savings
  readonly currentTrajectoryCorpus = computed(() => {
    const years = this.yearsRemaining();
    const nw = this.currentNetWorth();
    const ms = Math.max(this.monthlySavings(), 0);
    const nwFV = compoundGrowth(nw, 0.08, years);
    const savingsFV = futureValueAnnuity(ms, 0.08, years);
    return Math.max(nwFV + savingsFV, 0);
  });

  readonly netLegacy = computed(() => {
    const liabilities = this.networth()?.totalLiabilities ?? 0;
    return Math.max(this.currentTrajectoryCorpus() - liabilities, 0);
  });

  readonly totalLifetimeIncome = computed(() =>
    this.monthlyIncome() * 12 * this.yearsRemaining()
  );
  readonly totalLifetimeExpenses = computed(() =>
    this.monthlyExpenses() * 12 * this.yearsRemaining()
  );

  readonly extraMonthlySavings = computed(() =>
    this.monthlyExpenses() * 0.2
  );

  readonly optimisedCorpus = computed(() => {
    const years = this.yearsRemaining();
    const nw = this.currentNetWorth();
    const ms = Math.max(this.monthlySavings(), 0) + this.extraMonthlySavings();
    const nwFV = compoundGrowth(nw, 0.08, years);
    const savingsFV = futureValueAnnuity(ms, 0.08, years);
    return Math.max(nwFV + savingsFV, 0);
  });

  readonly legacyGap = computed(() =>
    Math.max(this.optimisedCorpus() - this.currentTrajectoryCorpus(), 0)
  );

  // Regret data from localStorage ft_regret
  readonly hasRegretData = signal(false);
  readonly regretPct = signal(15);

  readonly regretSpend = computed(() => {
    const totalExpenses = this.totalLifetimeExpenses();
    return totalExpenses * (this.regretPct() / 100);
  });

  readonly habitChanges = computed<HabitChange[]>(() => {
    const years = this.yearsRemaining();
    const exp = this.monthlyExpenses();
    return [
      {
        icon: '☕',
        title: 'Cut discretionary spending by 10%',
        action: `Save ${Math.round(exp * 0.1).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}/mo on impulse buys and dining`,
        impact: futureValueAnnuity(exp * 0.1, 0.08, years),
      },
      {
        icon: '📱',
        title: 'Review all subscriptions monthly',
        action: 'Cancel unused subscriptions — average savings ₹1,500/mo',
        impact: futureValueAnnuity(1500, 0.08, years),
      },
      {
        icon: '📈',
        title: 'Invest 10% more in index funds',
        action: `Redirect ${Math.round(exp * 0.1).toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}/mo to SIP at 12% avg return`,
        impact: futureValueAnnuity(exp * 0.1, 0.12, years),
      },
    ];
  });

  ngOnInit(): void {
    this.loadInputsFromStorage();
    this.loadRegretData();
    this.load();
  }

  ngOnDestroy(): void {}

  private loadInputsFromStorage(): void {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<ObituaryInputs>;
        this.inputs.currentAge = saved.currentAge ?? 30;
        this.inputs.lifeExpectancy = saved.lifeExpectancy ?? 80;
      }
    } catch {
      // defaults
    }
  }

  private loadRegretData(): void {
    try {
      const raw = localStorage.getItem(LS_REGRET);
      if (raw) {
        const data = JSON.parse(raw);
        // ft_regret stores rated expenses; calculate actual regret %
        if (data.ratings && typeof data.ratings === 'object') {
          const entries = Object.values(data.ratings) as string[];
          const total = entries.length;
          const regretted = entries.filter(r => r === 'regret').length;
          if (total > 0) {
            this.hasRegretData.set(true);
            this.regretPct.set(Math.round((regretted / total) * 100));
          }
        }
      }
    } catch {
      // use default 15%
    }
  }

  onInputChange(): void {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(this.inputs));
    } catch {
      // ignore storage errors
    }
  }

  load(): void {
    this.isLoading.set(true);
    this.error.set(false);
    forkJoin({
      dashboard: this.analytics.getDashboard(),
      networth: this.networthSvc.getSummary(),
    }).subscribe({
      next: ({ dashboard, networth }) => {
        this.dashboard.set(dashboard);
        this.networth.set(networth);
        this.isLoading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.isLoading.set(false);
      },
    });
  }
}

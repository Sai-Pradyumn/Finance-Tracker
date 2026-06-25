import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { NetworthService, NetworthSummary } from '../networth/networth.service';
import { DashboardAnalytics } from '../../shared/types/index';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

// ─── Types ───────────────────────────────────────────────────────────────────

interface AnxietySignal {
  id: string;
  label: string;
  icon: string;
  score: number;      // 0, 8, 14, or 20
  maxScore: number;   // always 20
  levelLabel: string; // "Safe", "Caution", "Concern", "Critical"
  levelColor: string;
  description: string;
  action: string;
  rawValue: number;
  rawLabel: string;
  navTarget: string;   // page that owns the records behind this signal
  navLabel: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function signalLevel(score: number): { label: string; color: string } {
  if (score === 0)  return { label: 'Safe',     color: '#10B981' };
  if (score <= 8)   return { label: 'Caution',  color: '#F59E0B' };
  if (score <= 14)  return { label: 'Concern',  color: '#F97316' };
  return              { label: 'Critical', color: '#FF5C5C' };
}

// ─── Component ───────────────────────────────────────────────────────────────

@Component({
  selector: 'app-anxiety',
  standalone: true,
  imports: [DecimalPipe, FormsModule, ProgressBarComponent],
  styles: [`
    .ft-signal-card { cursor: pointer; transition: border-color 150ms, transform 150ms cubic-bezier(0.34,1.56,0.64,1), box-shadow 150ms; }
    .ft-signal-card:hover { transform: translateY(-2px); box-shadow: 0 10px 28px rgba(0,0,0,0.08); }
    .ft-signal-card:focus-visible { outline: 2px solid #FF5C5C; outline-offset: 2px; }
    .ft-signal-link { opacity: 0; transform: translateX(-4px); transition: opacity 150ms, transform 150ms; }
    .ft-signal-card:hover .ft-signal-link, .ft-signal-card:focus-visible .ft-signal-link { opacity: 1; transform: translateX(0); }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">Financial Anxiety Index</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">A composite score of your real financial stress signals</p>
        </div>
      </div>

      <!-- Loading -->
      @if (isLoading()) {
        <div class="ft-card shimmer" style="height: 260px;"></div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          @for (i of [1,2,3,4]; track i) {
            <div class="ft-card shimmer" style="height: 120px;"></div>
          }
        </div>
      }

      <!-- Error -->
      @else if (error()) {
        <div class="ft-card text-center">
          <div class="text-4xl mb-3">⚠️</div>
          <p class="text-sm" style="color: var(--color-text-muted);">Failed to load financial data. Please try again.</p>
          <button class="btn btn-primary mt-4 px-6 py-2" (click)="load()">Retry</button>
        </div>
      }

      <!-- Main content -->
      @else {

        <!-- ── Hero: Score + Ring ── -->
        <div class="ft-card" style="background: linear-gradient(135deg, var(--color-surface) 0%, var(--color-bg) 100%);">
          <div class="flex flex-col sm:flex-row sm:items-center gap-6">

            <!-- SVG Ring -->
            <div class="flex-shrink-0 flex justify-center">
              <div style="position: relative; width: 160px; height: 160px;">
                <svg width="160" height="160" style="transform: rotate(-90deg);">
                  <!-- Background track -->
                  <circle
                    cx="80" cy="80" r="66"
                    fill="none"
                    stroke="var(--color-border)"
                    stroke-width="12"
                  />
                  <!-- Anxiety arc -->
                  <circle
                    cx="80" cy="80" r="66"
                    fill="none"
                    [attr.stroke]="anxietyColor()"
                    stroke-width="12"
                    stroke-linecap="round"
                    [attr.stroke-dasharray]="ringCircumference"
                    [attr.stroke-dashoffset]="ringDashoffset()"
                    style="transition: stroke-dashoffset 1s ease-in-out;"
                  />
                </svg>
                <!-- Center label -->
                <div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;">
                  <span style="font-family: 'JetBrains Mono', monospace; font-size: 2rem; font-weight: 700; line-height: 1;"
                    [style]="'color: ' + anxietyColor()">
                    {{ anxietyScore() }}
                  </span>
                  <span class="text-xs font-semibold mt-0.5" style="color: var(--color-text-muted);">/ 100</span>
                </div>
              </div>
            </div>

            <!-- Hero text -->
            <div class="flex-1 text-center sm:text-left">
              <p class="text-xs font-bold uppercase tracking-widest mb-2" style="color: var(--color-text-muted);">Your Anxiety Level</p>
              <h2 style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.875rem; line-height: 1.1;"
                [style]="'color: ' + anxietyColor()">
                {{ anxietyLabel() }}
              </h2>
              <p class="text-sm mt-2" style="color: var(--color-text-secondary);">{{ anxietyDescription() }}</p>

              <!-- De-stress message -->
              @if (anxietyScore() < 25) {
                <div class="mt-4 p-3 rounded-lg" style="background: #10B98115; border: 1px solid #10B98130;">
                  <p class="text-sm font-semibold" style="color: #10B981;">
                    You're in great financial shape. Keep maintaining these healthy habits!
                  </p>
                </div>
              }

              <!-- Top trigger -->
              @if (topTrigger()) {
                <div class="mt-4 p-3 rounded-lg" [style]="'background: ' + topTrigger()!.levelColor + '12; border: 1px solid ' + topTrigger()!.levelColor + '30;'">
                  <p class="text-xs font-bold uppercase tracking-widest mb-1" [style]="'color: ' + topTrigger()!.levelColor">Top Anxiety Trigger</p>
                  <p class="text-sm font-semibold" style="color: var(--color-text-primary);">
                    {{ topTrigger()!.icon }} {{ topTrigger()!.label }} — {{ topTrigger()!.score }}/20 points
                  </p>
                  <p class="text-xs mt-1" style="color: var(--color-text-secondary);">{{ topTrigger()!.action }}</p>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- ── 5 Signal Cards ── -->
        <div>
          <h3 class="font-bold mb-3" style="font-family: 'Syne', sans-serif; font-weight: 700; color: var(--color-text-primary);">
            Signal Breakdown
          </h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            @for (sig of signals(); track sig.id) {
              <div class="ft-card ft-signal-card" style="position:relative;" role="button" tabindex="0"
                (click)="openSignal(sig)" (keydown.enter)="openSignal(sig)">
              <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + sig.levelColor + ';box-shadow:0 0 0 3px ' + sig.levelColor + '2e,0 0 10px ' + sig.levelColor + '99;pointer-events:none;'"></div>
                <div class="flex items-start justify-between gap-3 mb-3">
                  <div class="flex items-center gap-2">
                    <span class="text-xl">{{ sig.icon }}</span>
                    <div>
                      <p class="font-semibold text-sm" style="color: var(--color-text-primary);">{{ sig.label }}</p>
                      <p class="text-xs" style="color: var(--color-text-muted);">{{ sig.description }}</p>
                    </div>
                  </div>
                  <div class="text-right flex-shrink-0">
                    <span class="badge text-xs font-bold px-2 py-0.5 rounded-full"
                      [style]="'background: ' + sig.levelColor + '20; color: ' + sig.levelColor">
                      {{ sig.levelLabel }}
                    </span>
                    <p class="text-xs mt-1" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-muted);">
                      {{ sig.score }}/{{ sig.maxScore }} pts
                    </p>
                  </div>
                </div>

                <!-- Score bar -->
                <app-progress-bar class="mb-2" [percentage]="sig.score / sig.maxScore * 100" [color]="sig.levelColor" [showLabel]="false"></app-progress-bar>

                <!-- Raw value -->
                <div class="flex items-center justify-between">
                  <p class="text-xs" style="color: var(--color-text-muted);">{{ sig.rawLabel }}</p>
                  <p class="text-xs font-semibold" style="font-family: 'JetBrains Mono', monospace; color: var(--color-text-primary);">{{ sig.rawValue | number:'1.1-1' }}</p>
                </div>

                <!-- Action tip -->
                @if (sig.score > 0) {
                  <div class="mt-3 p-2.5 rounded-lg" style="background: var(--color-bg);">
                    <p class="text-xs" style="color: var(--color-text-secondary);">
                      💡 {{ sig.action }}
                    </p>
                  </div>
                }

                <!-- Cross-link to the records behind this signal -->
                <div class="ft-signal-link text-xs font-bold mt-3" [style.color]="sig.levelColor">{{ sig.navLabel }} →</div>
              </div>
            }
          </div>
        </div>

        <!-- ── Score legend ── -->
        <div class="ft-card">
          <h3 class="font-bold mb-4" style="font-family: 'Syne', sans-serif; font-weight: 700; color: var(--color-text-primary);">Score Reference</h3>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            @for (band of scoreBands; track band.label) {
              <div class="p-3 rounded-xl text-center" [style]="'background: ' + band.color + '15; border: 1px solid ' + band.color + '30;'">
                <p class="text-lg mb-0.5">{{ band.emoji }}</p>
                <p class="text-xs font-bold" [style]="'color: ' + band.color">{{ band.label }}</p>
                <p class="text-xs" style="color: var(--color-text-muted);">{{ band.range }}</p>
              </div>
            }
          </div>
        </div>

      }
    </div>
  `,
})
export class AnxietyComponent implements OnInit {
  private readonly analyticsService = inject(AnalyticsService);
  private readonly networthService = inject(NetworthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  // ── Constants ─────────────────────────────────────────────────────────────
  readonly ringCircumference = 2 * Math.PI * 66; // r=66

  readonly scoreBands = [
    { label: 'Calm',          range: '0–25',   emoji: '🟢', color: '#10B981' },
    { label: 'Mildly Anxious',range: '26–50',  emoji: '🟡', color: '#F59E0B' },
    { label: 'Stressed',      range: '51–75',  emoji: '🟠', color: '#F97316' },
    { label: 'High Alert',    range: '76–100', emoji: '🔴', color: '#FF5C5C' },
  ];

  // ── Signals ──────────────────────────────────────────────────────────────
  readonly isLoading = signal(false);
  readonly error = signal(false);
  readonly dashboard = signal<DashboardAnalytics | null>(null);
  readonly networth = signal<NetworthSummary | null>(null);

  // ── Computed ─────────────────────────────────────────────────────────────
  readonly signals = computed<AnxietySignal[]>(() => {
    const dash = this.dashboard();
    const nw = this.networth();
    if (!dash || !nw) return [];

    const { monthlyIncome, monthlyExpenses, savingsRate, financialScore } = dash;
    const { totalAssets, totalLiabilities } = nw;

    // 1. Emergency fund: months of coverage = totalAssets / monthlyExpenses
    const emergencyMonths = monthlyExpenses > 0 ? totalAssets / monthlyExpenses : 99;
    const efScore = emergencyMonths < 1 ? 20 : emergencyMonths < 3 ? 14 : emergencyMonths < 6 ? 8 : 0;
    const efLevel = signalLevel(efScore);

    // 2. Debt ratio: totalLiabilities / totalAssets
    const debtRatio = totalAssets > 0 ? totalLiabilities / totalAssets : 0;
    const drScore = debtRatio > 0.8 ? 20 : debtRatio > 0.5 ? 14 : debtRatio > 0.2 ? 8 : 0;
    const drLevel = signalLevel(drScore);

    // 3. Savings rate
    const srScore = savingsRate < 5 ? 20 : savingsRate < 10 ? 14 : savingsRate < 20 ? 8 : 0;
    const srLevel = signalLevel(srScore);

    // 4. Budget overshoot: monthlyExpenses / monthlyIncome
    const overshoot = monthlyIncome > 0 ? monthlyExpenses / monthlyIncome : 1;
    const osScore = overshoot > 0.9 ? 20 : overshoot > 0.75 ? 14 : overshoot > 0.6 ? 8 : 0;
    const osLevel = signalLevel(osScore);

    // 5. Financial score
    const fsScore = financialScore < 40 ? 20 : financialScore < 60 ? 14 : financialScore < 75 ? 8 : 0;
    const fsLevel = signalLevel(fsScore);

    return [
      {
        id: 'emergency',
        label: 'Emergency Fund',
        icon: '🛟',
        score: efScore,
        maxScore: 20,
        levelLabel: efLevel.label,
        levelColor: efLevel.color,
        description: 'Assets vs monthly expenses',
        action: emergencyMonths < 3
          ? `Build emergency fund to cover 3 months (₹${(monthlyExpenses * 3).toLocaleString('en-IN')} needed)`
          : emergencyMonths < 6
            ? `You have ${emergencyMonths.toFixed(1)} months covered. Target 6 months for safety.`
            : 'Your emergency fund is well-funded. Great work!',
        rawValue: emergencyMonths,
        rawLabel: 'Months of coverage',
        navTarget: '/networth',
        navLabel: 'View assets',
      },
      {
        id: 'debt',
        label: 'Debt Ratio',
        icon: '💳',
        score: drScore,
        maxScore: 20,
        levelLabel: drLevel.label,
        levelColor: drLevel.color,
        description: 'Liabilities vs total assets',
        action: debtRatio > 0.5
          ? 'Focus on paying down high-interest debt first (avalanche method).'
          : debtRatio > 0.2
            ? 'Debt is manageable. Continue reducing liabilities steadily.'
            : 'Excellent debt control. Your assets comfortably exceed liabilities.',
        rawValue: debtRatio * 100,
        rawLabel: 'Debt-to-asset ratio (%)',
        navTarget: '/debt',
        navLabel: 'View debts',
      },
      {
        id: 'savings',
        label: 'Savings Rate',
        icon: '🏦',
        score: srScore,
        maxScore: 20,
        levelLabel: srLevel.label,
        levelColor: srLevel.color,
        description: 'Monthly savings as % of income',
        action: savingsRate < 10
          ? 'Aim to save at least 20% of income. Start with automating ₹1,000/month more.'
          : savingsRate < 20
            ? `Savings rate of ${savingsRate.toFixed(1)}% is decent. Push toward 20% for wealth building.`
            : 'Great savings rate! Consider increasing investment allocation.',
        rawValue: savingsRate,
        rawLabel: 'Current savings rate (%)',
        navTarget: '/analytics',
        navLabel: 'View analytics',
      },
      {
        id: 'overshoot',
        label: 'Budget Overshoot',
        icon: '📊',
        score: osScore,
        maxScore: 20,
        levelLabel: osLevel.label,
        levelColor: osLevel.color,
        description: 'Monthly expenses vs income',
        action: overshoot > 0.9
          ? 'Critical: spending almost equals income. Cut at least 2 discretionary categories immediately.'
          : overshoot > 0.75
            ? `You spend ${(overshoot * 100).toFixed(0)}% of your income. Identify subscriptions and dining to reduce.`
            : 'Spending is well within income. Keep it below 60% for optimal savings.',
        rawValue: overshoot * 100,
        rawLabel: 'Expense-to-income ratio (%)',
        navTarget: '/expenses',
        navLabel: 'View expenses',
      },
      {
        id: 'score',
        label: 'Financial Score',
        icon: '🎯',
        score: fsScore,
        maxScore: 20,
        levelLabel: fsLevel.label,
        levelColor: fsLevel.color,
        description: 'Overall financial health score',
        action: financialScore < 60
          ? 'Focus on one area at a time: start with reducing expenses or increasing savings.'
          : financialScore < 75
            ? 'Your score is improving. Consistency over time will push you into the excellent range.'
            : 'Excellent financial health score. Keep building on these positive habits.',
        rawValue: financialScore,
        rawLabel: 'Financial score (0–100)',
        navTarget: '/health',
        navLabel: 'View health',
      },
    ];
  });

  openSignal(sig: AnxietySignal): void {
    void this.router.navigate([sig.navTarget]);
  }

  readonly anxietyScore = computed<number>(() => {
    return this.signals().reduce((s, sig) => s + sig.score, 0);
  });

  readonly anxietyColor = computed(() => {
    const s = this.anxietyScore();
    if (s <= 25) return '#10B981';
    if (s <= 50) return '#F59E0B';
    if (s <= 75) return '#F97316';
    return '#FF5C5C';
  });

  readonly anxietyLabel = computed(() => {
    const s = this.anxietyScore();
    if (s <= 25) return 'Calm 🟢';
    if (s <= 50) return 'Mildly Anxious 🟡';
    if (s <= 75) return 'Stressed 🟠';
    return 'High Alert 🔴';
  });

  readonly anxietyDescription = computed(() => {
    const s = this.anxietyScore();
    if (s <= 25) return 'Your financial fundamentals are solid. You have good emergency coverage, low debt, and healthy savings.';
    if (s <= 50) return 'There are a few areas to tighten up, but overall your finances are manageable.';
    if (s <= 75) return 'Multiple financial stress points detected. Prioritize one change this month to start reducing pressure.';
    return 'Significant financial vulnerability across multiple dimensions. Consider speaking with a financial advisor.';
  });

  readonly topTrigger = computed<AnxietySignal | null>(() => {
    const sigs = this.signals();
    if (sigs.length === 0) return null;
    const max = Math.max(...sigs.map(s => s.score));
    if (max === 0) return null;
    return sigs.find(s => s.score === max) ?? null;
  });

  readonly ringDashoffset = computed(() => {
    const score = this.anxietyScore();
    const pct = score / 100;
    return this.ringCircumference * (1 - pct);
  });

  // ── Lifecycle ────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.load();
  }

  // ── Methods ──────────────────────────────────────────────────────────────
  load(): void {
    this.isLoading.set(true);
    this.error.set(false);

    forkJoin({
      dashboard: this.analyticsService.getDashboard(),
      networth: this.networthService.getSummary(),
    }).pipe(
      catchError(() => {
        this.error.set(true);
        this.toast.error('Failed to load financial data');
        return of(null);
      })
    ).subscribe(result => {
      this.isLoading.set(false);
      if (result) {
        this.dashboard.set(result.dashboard);
        this.networth.set(result.networth);
      }
    });
  }
}

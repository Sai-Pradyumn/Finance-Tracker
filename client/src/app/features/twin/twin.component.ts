import {
  Component, OnInit, OnDestroy, AfterViewInit,
  ViewChild, ElementRef, inject, signal, computed,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { Chart, registerables } from 'chart.js';

import { AnalyticsService } from '../analytics/services/analytics.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics } from '../../shared/types/index';

Chart.register(...registerables);

type CityTier = 'Metro' | 'Tier1' | 'Tier2';
type LifeStage = 'Single' | 'Couple' | 'FamilyKids' | 'FamilyDependents';

interface BenchmarkSet {
  savings_rate: number;
  dining_pct: number;
  shopping_pct: number;
  transport_pct: number;
  entertainment_pct: number;
  investments_pct: number;
  health_pct: number;
  personal_care_pct: number;
}

interface CategoryComparison {
  label: string;
  icon: string;
  youPct: number;
  twinPct: number;
  delta: number;
  deltaAmount: number;
  direction: 'better' | 'worse' | 'neutral';
}

interface TwinInputs {
  cityTier: CityTier;
  lifeStage: LifeStage;
}

const STORAGE_KEY = 'ft_twin';

// Benchmark table: [CityTier][LifeStage] → BenchmarkSet (% of monthly income)
const BENCHMARKS: Record<CityTier, Record<LifeStage, BenchmarkSet>> = {
  Metro: {
    Single: {
      savings_rate: 25, dining_pct: 12, shopping_pct: 8,
      transport_pct: 6, entertainment_pct: 5, investments_pct: 18,
      health_pct: 3, personal_care_pct: 3,
    },
    Couple: {
      savings_rate: 22, dining_pct: 14, shopping_pct: 10,
      transport_pct: 8, entertainment_pct: 6, investments_pct: 15,
      health_pct: 4, personal_care_pct: 4,
    },
    FamilyKids: {
      savings_rate: 18, dining_pct: 10, shopping_pct: 9,
      transport_pct: 9, entertainment_pct: 4, investments_pct: 12,
      health_pct: 6, personal_care_pct: 3,
    },
    FamilyDependents: {
      savings_rate: 15, dining_pct: 10, shopping_pct: 8,
      transport_pct: 8, entertainment_pct: 3, investments_pct: 10,
      health_pct: 8, personal_care_pct: 2,
    },
  },
  Tier1: {
    Single: {
      savings_rate: 28, dining_pct: 10, shopping_pct: 7,
      transport_pct: 5, entertainment_pct: 4, investments_pct: 20,
      health_pct: 3, personal_care_pct: 2,
    },
    Couple: {
      savings_rate: 25, dining_pct: 12, shopping_pct: 9,
      transport_pct: 7, entertainment_pct: 5, investments_pct: 17,
      health_pct: 4, personal_care_pct: 3,
    },
    FamilyKids: {
      savings_rate: 20, dining_pct: 9, shopping_pct: 8,
      transport_pct: 8, entertainment_pct: 4, investments_pct: 13,
      health_pct: 6, personal_care_pct: 2,
    },
    FamilyDependents: {
      savings_rate: 17, dining_pct: 9, shopping_pct: 7,
      transport_pct: 7, entertainment_pct: 3, investments_pct: 11,
      health_pct: 8, personal_care_pct: 2,
    },
  },
  Tier2: {
    Single: {
      savings_rate: 32, dining_pct: 9, shopping_pct: 6,
      transport_pct: 4, entertainment_pct: 3, investments_pct: 22,
      health_pct: 2, personal_care_pct: 2,
    },
    Couple: {
      savings_rate: 28, dining_pct: 10, shopping_pct: 8,
      transport_pct: 6, entertainment_pct: 4, investments_pct: 18,
      health_pct: 3, personal_care_pct: 2,
    },
    FamilyKids: {
      savings_rate: 22, dining_pct: 8, shopping_pct: 7,
      transport_pct: 7, entertainment_pct: 3, investments_pct: 15,
      health_pct: 5, personal_care_pct: 2,
    },
    FamilyDependents: {
      savings_rate: 18, dining_pct: 8, shopping_pct: 6,
      transport_pct: 6, entertainment_pct: 3, investments_pct: 12,
      health_pct: 7, personal_care_pct: 1,
    },
  },
};

const CATEGORY_FOOD_IDS = ['food_dining', 'groceries', 'food_delivery', 'coffee', 'dining_out', 'bar'];
const CATEGORY_SHOPPING_IDS = ['shopping', 'clothing', 'electronics', 'appliances', 'furniture'];
const CATEGORY_TRANSPORT_IDS = ['transport', 'fuel', 'cab', 'public_transport', 'vehicle_service', 'parking', 'flight'];
const CATEGORY_ENTERTAINMENT_IDS = ['entertainment', 'movies', 'gaming', 'streaming', 'events', 'sports'];
const CATEGORY_HEALTH_IDS = ['health', 'pharmacy', 'gym', 'dental', 'mental_health', 'health_insurance'];
const CATEGORY_PERSONAL_IDS = ['personal_care', 'salon', 'skincare'];
const CATEGORY_INVESTMENT_IDS = ['investments', 'mutual_funds', 'insurance'];

function sumCats(topCats: { categoryId: string; total: number }[], ids: string[]): number {
  return topCats
    .filter(c => ids.some(id => c.categoryId.includes(id) || id.includes(c.categoryId)))
    .reduce((s, c) => s + c.total, 0);
}

const CITY_TIER_LABELS: Record<CityTier, string> = {
  Metro: 'Metro (Mumbai/Delhi/Bangalore)',
  Tier1: 'Tier 1 (Pune/Hyderabad/Chennai)',
  Tier2: 'Tier 2 (Jaipur/Indore/Kochi)',
};

const LIFE_STAGE_LABELS: Record<LifeStage, string> = {
  Single: 'Single',
  Couple: 'Couple (no kids)',
  FamilyKids: 'Family with Kids',
  FamilyDependents: 'Family with Dependents',
};

@Component({
  selector: 'app-twin',
  standalone: true,
  imports: [DecimalPipe, CurrencyFormatPipe, FormsModule],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Peer Benchmarking</span>
          <h1 class="ft-page-title">Financial Twin</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Anonymous peer benchmarking. See how your spending compares to people like you.</p>
        </div>
      </div>

      @if (loading()) {
        <div class="ft-card shimmer" style="height: 160px;"></div>
        <div class="ft-card shimmer" style="height: 400px;"></div>
      } @else {

        <!-- ── Profile Selector ── -->
        <div class="ft-card">
          <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); margin-bottom: 16px;">
            Your Profile
          </h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">

            <div class="ft-field">
              <label class="ft-label">City Tier</label>
              <select class="ft-input" [(ngModel)]="inputs.cityTier" (ngModelChange)="onInputChange()">
                @for (tier of cityTiers; track tier.value) {
                  <option [value]="tier.value">{{ tier.label }}</option>
                }
              </select>
            </div>

            <div class="ft-field">
              <label class="ft-label">Life Stage</label>
              <select class="ft-input" [(ngModel)]="inputs.lifeStage" (ngModelChange)="onInputChange()">
                @for (stage of lifeStages; track stage.value) {
                  <option [value]="stage.value">{{ stage.label }}</option>
                }
              </select>
            </div>
          </div>

          <!-- Income bracket display -->
          <div class="mt-3 flex items-center gap-2 px-3 py-2 rounded-xl"
            style="background: var(--color-bg); border: 1px solid var(--color-border);">
            <span style="font-size: 1rem;">💰</span>
            <p style="font-size: 0.75rem; color: var(--color-text-muted);">
              Matching you with peers earning
              <span style="font-weight: 700; color: var(--color-text-primary);">
                {{ incomeBracketLabel() }}
              </span>
            </p>
          </div>
        </div>

        <!-- ── Radar Chart ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); letter-spacing: -0.01em;">
                Spending Profile vs Your Twin
              </h3>
              <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 2px;">
                All values as % of monthly income
              </p>
            </div>
            <div class="flex flex-col gap-1 text-xs font-semibold" style="color: var(--color-text-muted);">
              <span class="flex items-center gap-1.5">
                <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #FF5C5C; opacity: 0.7;"></span>
                You
              </span>
              <span class="flex items-center gap-1.5">
                <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #6366F1; opacity: 0.7;"></span>
                Twin
              </span>
            </div>
          </div>
          <div style="max-width: 400px; margin: 0 auto;">
            <canvas #radarChart></canvas>
          </div>
        </div>

        <!-- ── Side-by-side Comparisons ── -->
        <div class="ft-card">
          <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); letter-spacing: -0.01em; margin-bottom: 16px;">
            Category Comparison
          </h3>

          <div class="space-y-4">
            @for (cat of comparisons(); track cat.label) {
              <div class="p-4 rounded-xl" style="background: var(--color-bg); border: 1px solid var(--color-border);">
                <div class="flex items-center justify-between mb-3">
                  <div class="flex items-center gap-2">
                    <span style="font-size: 1.125rem;">{{ cat.icon }}</span>
                    <span style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);">{{ cat.label }}</span>
                  </div>
                  <span class="badge"
                    [style.background]="deltaColor(cat.direction) + '18'"
                    [style.color]="deltaColor(cat.direction)"
                    [style.border]="'1px solid ' + deltaColor(cat.direction) + '35'"
                    style="font-size: 0.6875rem; font-weight: 700;">
                    {{ cat.direction === 'better' ? 'Spending Less' : cat.direction === 'worse' ? 'Spending More' : 'On par' }}
                  </span>
                </div>

                <!-- You vs Twin bars -->
                <div class="space-y-2">
                  <!-- You -->
                  <div>
                    <div class="flex justify-between items-baseline mb-1">
                      <span style="font-size: 0.6875rem; font-weight: 600; color: var(--color-text-muted);">You</span>
                      <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.75rem; font-weight: 700; color: #FF5C5C;">
                        {{ cat.youPct | number:'1.1-1' }}%
                        <span style="font-weight: 600; color: var(--color-text-muted); font-size: 0.6875rem;">
                          ({{ (monthlyIncome() * cat.youPct / 100) | currencyFormat }})
                        </span>
                      </span>
                    </div>
                    <div style="height: 6px; border-radius: 9999px; background: var(--color-border); overflow: hidden;">
                      <div style="height: 100%; border-radius: 9999px; background: #FF5C5C; transition: width 0.6s ease;"
                        [style.width]="Math.min(cat.youPct * 3, 100) + '%'">
                      </div>
                    </div>
                  </div>

                  <!-- Twin -->
                  <div>
                    <div class="flex justify-between items-baseline mb-1">
                      <span style="font-size: 0.6875rem; font-weight: 600; color: var(--color-text-muted);">Twin</span>
                      <span style="font-family: 'JetBrains Mono', monospace; font-size: 0.75rem; font-weight: 700; color: #6366F1;">
                        {{ cat.twinPct | number:'1.1-1' }}%
                        <span style="font-weight: 600; color: var(--color-text-muted); font-size: 0.6875rem;">
                          ({{ (monthlyIncome() * cat.twinPct / 100) | currencyFormat }})
                        </span>
                      </span>
                    </div>
                    <div style="height: 6px; border-radius: 9999px; background: var(--color-border); overflow: hidden;">
                      <div style="height: 100%; border-radius: 9999px; background: #6366F1; transition: width 0.6s ease;"
                        [style.width]="Math.min(cat.twinPct * 3, 100) + '%'">
                      </div>
                    </div>
                  </div>
                </div>

                <!-- Delta insight -->
                @if (Math.abs(cat.delta) > 2) {
                  <div class="mt-2 flex items-center gap-1.5">
                    <span style="font-size: 0.75rem;"
                      [style.color]="deltaColor(cat.direction)">
                      {{ cat.direction === 'better' ? '▼' : '▲' }}
                    </span>
                    <p style="font-size: 0.6875rem; color: var(--color-text-muted);">
                      You spend
                      <span style="font-weight: 700;" [style.color]="deltaColor(cat.direction)">
                        {{ Math.abs(cat.delta) | number:'1.0-0' }}% {{ cat.direction === 'worse' ? 'more' : 'less' }}
                      </span>
                      than your twin ·
                      <span style="font-weight: 700; color: var(--color-text-primary);">
                        {{ Math.abs(cat.deltaAmount) | currencyFormat }}/mo difference
                      </span>
                    </p>
                  </div>
                }
              </div>
            }
          </div>
        </div>

        <!-- ── Key Insight ── -->
        @if (topInsight()) {
          <div class="ft-card" style="border: 1.5px solid rgba(255,92,92,0.25); background: rgba(255,92,92,0.04);">
            <div class="flex items-start gap-4">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style="background: rgba(255,92,92,0.12);">
                <span style="font-size: 1.25rem;">🔍</span>
              </div>
              <div>
                <h4 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); margin-bottom: 6px;">
                  Twin Insight
                </h4>
                <p style="font-size: 0.875rem; color: var(--color-text-secondary); line-height: 1.6;">
                  {{ topInsight() }}
                </p>
              </div>
            </div>
          </div>
        }

        <!-- ── Savings Rate Card ── -->
        <div class="ft-card">
          <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); letter-spacing: -0.01em; margin-bottom: 16px;">
            Savings Rate
          </h3>
          <div class="grid grid-cols-2 gap-4">
            <div class="rounded-xl p-4 text-center" style="background: rgba(255,92,92,0.06); border: 1px solid rgba(255,92,92,0.2);">
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(255,92,92,0.7); margin-bottom: 6px;">You</p>
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 800; font-size: 2rem; color: #FF5C5C; line-height: 1;">
                {{ yourSavingsRate() | number:'1.0-0' }}%
              </p>
              <p style="font-size: 0.6875rem; color: var(--color-text-muted); margin-top: 4px;">
                {{ (monthlyIncome() * yourSavingsRate() / 100) | currencyFormat }}/mo
              </p>
            </div>
            <div class="rounded-xl p-4 text-center" style="background: rgba(99,102,241,0.06); border: 1px solid rgba(99,102,241,0.2);">
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(99,102,241,0.7); margin-bottom: 6px;">Your Twin</p>
              <p style="font-family: 'JetBrains Mono', monospace; font-weight: 800; font-size: 2rem; color: #6366F1; line-height: 1;">
                {{ benchmark().savings_rate | number:'1.0-0' }}%
              </p>
              <p style="font-size: 0.6875rem; color: var(--color-text-muted); margin-top: 4px;">
                {{ (monthlyIncome() * benchmark().savings_rate / 100) | currencyFormat }}/mo
              </p>
            </div>
          </div>

          @if (yourSavingsRate() < benchmark().savings_rate) {
            <div class="mt-4 flex items-start gap-2 p-3 rounded-xl"
              style="background: rgba(255,92,92,0.06); border: 1px solid rgba(255,92,92,0.15);">
              <span style="color: #FF5C5C; font-size: 0.875rem; margin-top: 1px;">→</span>
              <p style="font-size: 0.8125rem; color: var(--color-text-secondary);">
                Your twin saves
                <span style="font-weight: 700; color: #FF5C5C;">
                  {{ (benchmark().savings_rate - yourSavingsRate()) | number:'1.0-0' }}% more
                </span>
                of their income. Closing this gap means
                <span style="font-weight: 700; color: var(--color-text-primary);">
                  {{ ((benchmark().savings_rate - yourSavingsRate()) * monthlyIncome() / 100) | currencyFormat }}/mo extra
                </span>
                going to wealth.
              </p>
            </div>
          } @else {
            <div class="mt-4 flex items-start gap-2 p-3 rounded-xl"
              style="background: rgba(16,185,129,0.06); border: 1px solid rgba(16,185,129,0.15);">
              <span style="color: #10b981; font-size: 0.875rem; margin-top: 1px;">✓</span>
              <p style="font-size: 0.8125rem; color: var(--color-text-secondary);">
                You're saving more than your financial twin. You're
                <span style="font-weight: 700; color: #10b981;">{{ (yourSavingsRate() - benchmark().savings_rate) | number:'1.0-0' }}%</span>
                ahead on savings rate — great discipline.
              </p>
            </div>
          }
        </div>

      }
    </div>
  `,
})
export class TwinComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('radarChart') radarChartRef!: ElementRef<HTMLCanvasElement>;

  private readonly analyticsService = inject(AnalyticsService);

  readonly loading = signal(true);
  private readonly dashboard = signal<DashboardAnalytics | null>(null);
  private chart: Chart | null = null;
  private dataReady = false;

  readonly Math = Math;

  inputs: TwinInputs = { cityTier: 'Metro', lifeStage: 'Single' };

  readonly cityTiers: { value: CityTier; label: string }[] = [
    { value: 'Metro', label: CITY_TIER_LABELS.Metro },
    { value: 'Tier1', label: CITY_TIER_LABELS.Tier1 },
    { value: 'Tier2', label: CITY_TIER_LABELS.Tier2 },
  ];

  readonly lifeStages: { value: LifeStage; label: string }[] = [
    { value: 'Single', label: LIFE_STAGE_LABELS.Single },
    { value: 'Couple', label: LIFE_STAGE_LABELS.Couple },
    { value: 'FamilyKids', label: LIFE_STAGE_LABELS.FamilyKids },
    { value: 'FamilyDependents', label: LIFE_STAGE_LABELS.FamilyDependents },
  ];

  readonly benchmark = computed<BenchmarkSet>(() =>
    BENCHMARKS[this.inputs.cityTier][this.inputs.lifeStage]
  );

  readonly monthlyIncome = computed(() => this.dashboard()?.monthlyIncome ?? 0);
  readonly monthlyExpenses = computed(() => this.dashboard()?.monthlyExpenses ?? 0);

  readonly yourSavingsRate = computed(() => {
    const inc = this.monthlyIncome();
    if (!inc) return 0;
    return Math.max(0, ((inc - this.monthlyExpenses()) / inc) * 100);
  });

  readonly incomeBracketLabel = computed(() => {
    const inc = this.monthlyIncome();
    if (!inc) return '—';
    if (inc >= 200_000) return '₹2L+/month income bracket';
    if (inc >= 100_000) return '₹1L–₹2L/month income bracket';
    if (inc >= 50_000) return '₹50K–₹1L/month income bracket';
    return '< ₹50K/month income bracket';
  });

  readonly comparisons = computed<CategoryComparison[]>(() => {
    const d = this.dashboard();
    const inc = this.monthlyIncome();
    if (!d || !inc) return [];

    const b = this.benchmark();
    const topCats = d.topCategories;

    const pct = (amount: number) => (amount / inc) * 100;

    const diningAmt = sumCats(topCats, CATEGORY_FOOD_IDS);
    const shoppingAmt = sumCats(topCats, CATEGORY_SHOPPING_IDS);
    const transportAmt = sumCats(topCats, CATEGORY_TRANSPORT_IDS);
    const entertainmentAmt = sumCats(topCats, CATEGORY_ENTERTAINMENT_IDS);
    const healthAmt = sumCats(topCats, CATEGORY_HEALTH_IDS);
    const personalAmt = sumCats(topCats, CATEGORY_PERSONAL_IDS);
    const investmentAmt = sumCats(topCats, CATEGORY_INVESTMENT_IDS);
    const savingsAmt = Math.max(0, inc - (d.monthlyExpenses ?? 0));

    const build = (
      label: string,
      icon: string,
      youAmt: number,
      twinPct: number,
      lowerIsBetter = true,
    ): CategoryComparison => {
      const youPct = pct(youAmt);
      const delta = youPct - twinPct;           // positive = you spend more
      const deltaAmount = (delta / 100) * inc;
      let direction: CategoryComparison['direction'];
      if (Math.abs(delta) <= 1.5) {
        direction = 'neutral';
      } else if (lowerIsBetter) {
        direction = delta < 0 ? 'better' : 'worse';
      } else {
        direction = delta > 0 ? 'better' : 'worse';
      }
      return { label, icon, youPct, twinPct, delta, deltaAmount, direction };
    };

    return [
      build('Dining & Food',      '🍽️', diningAmt,       b.dining_pct),
      build('Shopping',           '🛍️', shoppingAmt,     b.shopping_pct),
      build('Transport',          '🚗', transportAmt,    b.transport_pct),
      build('Entertainment',      '🎬', entertainmentAmt, b.entertainment_pct),
      build('Health & Wellness',  '💚', healthAmt,        b.health_pct),
      build('Personal Care',      '💆', personalAmt,      b.personal_care_pct),
      build('Savings',            '💰', savingsAmt,       b.savings_rate, false),
      build('Investments',        '📈', investmentAmt,    b.investments_pct, false),
    ];
  });

  readonly topInsight = computed(() => {
    const comps = this.comparisons();
    const inc = this.monthlyIncome();
    if (!comps.length || !inc) return '';

    // Find the worst over-spend compared to twin
    const worst = comps
      .filter(c => c.direction === 'worse' && c.label !== 'Savings' && c.label !== 'Investments')
      .sort((a, b) => b.delta - a.delta)[0];

    if (!worst) {
      const best = comps.filter(c => c.direction === 'better').length;
      return `You're spending equal to or less than your financial twin in ${best} out of ${comps.length} categories. Solid financial discipline for your life stage and city.`;
    }

    const saving = Math.abs(worst.deltaAmount);
    const annualSaving = saving * 12;
    return `You spend ${Math.abs(worst.delta).toFixed(0)}% more on ${worst.label} than your financial twin. Aligning with your twin's habits could free up ${saving.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}/month — that's ₹${annualSaving.toLocaleString('en-IN')} a year that could go toward investments or goals.`;
  });

  deltaColor(direction: CategoryComparison['direction']): string {
    if (direction === 'better') return '#10b981';
    if (direction === 'worse') return '#FF5C5C';
    return '#6366F1';
  }

  onInputChange(): void {
    this.saveToStorage();
    setTimeout(() => this.renderChart(), 30);
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  ngOnInit(): void {
    this.loadFromStorage();
    this.analyticsService.getDashboard().subscribe({
      next: data => {
        this.dashboard.set(data);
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

  private loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) this.inputs = { ...this.inputs, ...JSON.parse(raw) };
    } catch {}
  }

  private saveToStorage(): void {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.inputs)); } catch {}
  }

  // ── Radar Chart ───────────────────────────────────────────────────────────

  private renderChart(): void {
    const canvas = this.radarChartRef?.nativeElement;
    if (!canvas) return;
    this.chart?.destroy();

    const comps = this.comparisons();
    if (!comps.length) return;

    const labels = comps.map(c => c.label);
    const youData = comps.map(c => parseFloat(c.youPct.toFixed(1)));
    const twinData = comps.map(c => parseFloat(c.twinPct.toFixed(1)));

    this.chart = new Chart(canvas, {
      type: 'radar',
      data: {
        labels,
        datasets: [
          {
            label: 'You',
            data: youData,
            borderColor: '#FF5C5C',
            backgroundColor: 'rgba(255,92,92,0.15)',
            borderWidth: 2,
            pointBackgroundColor: '#FF5C5C',
            pointRadius: 4,
            pointHoverRadius: 6,
          },
          {
            label: 'Your Twin',
            data: twinData,
            borderColor: '#6366F1',
            backgroundColor: 'rgba(99,102,241,0.1)',
            borderWidth: 2,
            pointBackgroundColor: '#6366F1',
            pointRadius: 4,
            pointHoverRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: ctx => ` ${ctx.dataset.label}: ${ctx.parsed.r}% of income`,
            },
          },
        },
        scales: {
          r: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.07)' },
            ticks: {
              callback: val => val + '%',
              font: { size: 10 },
              backdropPadding: 2,
            },
            pointLabels: {
              font: { size: 11, weight: 600 },
            },
          },
        },
      },
    });
  }
}

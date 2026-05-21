import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgClass, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics } from '../../shared/types/index';

interface Scenario {
  id: string;
  icon: string;
  title: string;
  description: string;
  color: string;
  reduction: number;
  category?: string;
}

interface Projection {
  label: string;
  current: number;
  projected: number;
  delta: number;
  isPositive: boolean;
}

@Component({
  selector: 'app-simulator',
  standalone: true,
  imports: [FormsModule, SkeletonComponent, CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Intelligence</span>
          <h1 class="ft-page-title">What-If Simulator</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Model spending changes and visualize your financial future</p>
        </div>
      </div>

      @if (isLoading()) {
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
          @for (i of [1,2,3]; track i) { <app-skeleton variant="card" /> }
        </div>
      } @else {

        <!-- ── Quick Scenarios ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Quick Scenarios</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Choose a What-If Scenario</h3>
            </div>
            <span class="text-2xl">🔮</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            @for (scenario of scenarios; track scenario.id) {
              <button
                class="p-4 rounded-xl text-left transition-all duration-200 border-2"
                [style.borderColor]="selectedScenario() === scenario.id ? scenario.color : 'var(--color-border)'"
                [style.background]="selectedScenario() === scenario.id ? scenario.color + '12' : 'var(--color-bg-secondary)'"
                (click)="selectScenario(scenario)">
                <div class="flex items-start gap-3">
                  <div class="text-2xl flex-shrink-0">{{ scenario.icon }}</div>
                  <div>
                    <div class="text-sm font-bold mb-0.5" style="color: var(--color-text-primary);">{{ scenario.title }}</div>
                    <div class="text-xs leading-relaxed" style="color: var(--color-text-muted);">{{ scenario.description }}</div>
                    <div class="mt-2 text-xs font-bold" [style.color]="scenario.color">
                      Save {{ this.fmt(scenario.reduction) }}/mo
                    </div>
                  </div>
                </div>
              </button>
            }
          </div>
        </div>

        <!-- ── Custom Simulator ── -->
        <div class="grid grid-cols-1 lg:grid-cols-5 gap-4">

          <!-- Controls -->
          <div class="lg:col-span-2 card p-6 space-y-5">
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.5rem;">Custom Simulation</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Adjust Your Variables</h3>
            </div>

            <!-- Monthly Savings Increase -->
            <div>
              <div class="flex justify-between items-center mb-2">
                <label class="text-sm font-semibold" style="color: var(--color-text-secondary);">Extra Monthly Savings</label>
                <span class="text-sm font-bold font-mono" style="color: #10B981;">{{ extraSavings() | currencyFormat }}</span>
              </div>
              <input type="range" min="0" [max]="maxExtraSavings()" step="500"
                [ngModel]="extraSavings()" (ngModelChange)="extraSavings.set($event)"
                class="w-full h-2 rounded-full appearance-none cursor-pointer"
                style="accent-color: #10B981;"/>
              <div class="flex justify-between text-xs mt-1" style="color: var(--color-text-muted);">
                <span>₹0</span><span>{{ maxExtraSavings() | currencyFormat }}</span>
              </div>
            </div>

            <!-- Expense Reduction % -->
            <div>
              <div class="flex justify-between items-center mb-2">
                <label class="text-sm font-semibold" style="color: var(--color-text-secondary);">Expense Reduction</label>
                <span class="text-sm font-bold font-mono" style="color: #8B5CF6;">{{ expenseReduction() }}%</span>
              </div>
              <input type="range" min="0" max="50" step="5"
                [ngModel]="expenseReduction()" (ngModelChange)="expenseReduction.set($event)"
                class="w-full h-2 rounded-full appearance-none cursor-pointer"
                style="accent-color: #8B5CF6;"/>
              <div class="flex justify-between text-xs mt-1" style="color: var(--color-text-muted);">
                <span>0%</span><span>50%</span>
              </div>
            </div>

            <!-- Projection horizon -->
            <div>
              <div class="flex justify-between items-center mb-2">
                <label class="text-sm font-semibold" style="color: var(--color-text-secondary);">Projection Horizon</label>
                <span class="text-sm font-bold font-mono" style="color: #F59E0B;">{{ horizon() }} {{ horizon() === 1 ? 'year' : 'years' }}</span>
              </div>
              <input type="range" min="1" max="10" step="1"
                [ngModel]="horizon()" (ngModelChange)="horizon.set($event)"
                class="w-full h-2 rounded-full appearance-none cursor-pointer"
                style="accent-color: #F59E0B;"/>
              <div class="flex justify-between text-xs mt-1" style="color: var(--color-text-muted);">
                <span>1 year</span><span>10 years</span>
              </div>
            </div>

            <!-- Reset -->
            <button class="w-full py-2 rounded-xl text-sm font-semibold border transition-colors duration-150"
              style="border-color: var(--color-border); color: var(--color-text-muted); background: var(--color-bg-secondary);"
              onmouseenter="this.style.borderColor='#FF5C5C'; this.style.color='#FF5C5C'"
              onmouseleave="this.style.borderColor=''; this.style.color=''"
              (click)="reset()">
              Reset Simulation
            </button>
          </div>

          <!-- Results -->
          <div class="lg:col-span-3 space-y-4">

            <!-- Impact Summary -->
            <div class="ft-card">
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 1rem;">Projected Impact</p>
              <div class="grid grid-cols-2 gap-3">
                @for (proj of projections(); track proj.label) {
                  <div class="rounded-xl p-4"
                    [style.background]="proj.isPositive ? 'rgba(16,185,129,0.08)' : 'rgba(239,68,68,0.08)'">
                    <div class="text-xs font-semibold mb-1" style="color: var(--color-text-muted);">{{ proj.label }}</div>
                    <div class="flex items-end gap-2 mb-1">
                      <div class="text-lg font-bold font-mono" style="color: var(--color-text-primary);">{{ proj.projected | currencyFormat }}</div>
                    </div>
                    <div class="flex items-center gap-1 text-xs font-semibold"
                      [style.color]="proj.isPositive ? '#10B981' : '#EF4444'">
                      <span>{{ proj.isPositive ? '▲' : '▼' }}</span>
                      <span>{{ proj.delta | currencyFormat }} vs current</span>
                    </div>
                  </div>
                }
              </div>
            </div>

            <!-- Money Time Machine -->
            <div class="ft-card">
              <div class="flex items-center justify-between mb-4">
                <div>
                  <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Money Time Machine</p>
                  <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary); letter-spacing: -0.02em;">{{ horizon() }}-Year Wealth Projection</h3>
                </div>
                <span class="text-2xl">⏳</span>
              </div>

              <!-- Year-by-year bars -->
              <div class="space-y-2">
                @for (year of yearlyProjection(); track year.year) {
                  <div class="flex items-center gap-3">
                    <div class="text-xs font-semibold w-14 flex-shrink-0" style="color: var(--color-text-muted);">Year {{ year.year }}</div>
                    <div class="flex-1 h-7 rounded-lg relative overflow-hidden" style="background: var(--color-border);">
                      <!-- Current bar -->
                      <div class="absolute top-0 left-0 h-full rounded-l-lg transition-all duration-700"
                        style="background: rgba(107,114,128,0.4);"
                        [style.width]="year.currentPct + '%'"></div>
                      <!-- Projected bar -->
                      <div class="absolute top-0 left-0 h-full rounded-l-lg transition-all duration-700"
                        style="background: linear-gradient(90deg, #10B981, #34D399);"
                        [style.width]="year.projectedPct + '%'"></div>
                      <div class="absolute inset-0 flex items-center px-2.5">
                        <span class="text-xs font-bold text-white mix-blend-difference">
                          {{ year.projectedSavings | currencyFormat }}
                        </span>
                      </div>
                    </div>
                    <div class="text-xs font-semibold w-14 text-right flex-shrink-0" style="color: #10B981;">
                      +{{ year.delta | currencyFormat }}
                    </div>
                  </div>
                }
              </div>

              <div class="mt-4 p-3.5 rounded-xl" style="background: rgba(16,185,129,0.08); border: 1px solid rgba(16,185,129,0.2);">
                <div class="flex items-center justify-between">
                  <div class="text-sm font-semibold" style="color: var(--color-text-primary);">Total wealth gained in {{ horizon() }} years</div>
                  <div class="text-lg font-bold font-mono" style="color: #10B981;">{{ totalGained() | currencyFormat }}</div>
                </div>
                <div class="text-xs mt-1" style="color: var(--color-text-muted);">{{ timeMachineMessage() }}</div>
              </div>
            </div>

          </div>
        </div>

        <!-- ── Goal Reach Simulator ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Goal Intelligence</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">What Could You Build?</h3>
            </div>
            <span class="text-2xl">🎯</span>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            @for (milestone of goalMilestones(); track milestone.title) {
              <div class="rounded-xl p-4 border transition-all duration-200"
                [style.border]="milestone.reachable ? '1px solid rgba(16,185,129,0.3)' : '1px solid var(--color-border)'"
                [style.background]="milestone.reachable ? 'rgba(16,185,129,0.05)' : 'var(--color-bg-secondary)'">
                <div class="flex items-center gap-2 mb-3">
                  <span class="text-xl">{{ milestone.icon }}</span>
                  <div class="text-sm font-bold" style="color: var(--color-text-primary);">{{ milestone.title }}</div>
                </div>
                <div class="text-2xl font-bold font-mono mb-1" style="color: var(--color-text-primary);">{{ milestone.amount | currencyFormat }}</div>
                <div class="text-xs mb-3" style="color: var(--color-text-muted);">Target amount</div>
                <div class="h-1.5 rounded-full mb-2" style="background: var(--color-border);">
                  <div class="h-full rounded-full transition-all duration-700"
                    [style.width]="milestone.progress + '%'"
                    [style.background]="milestone.reachable ? '#10B981' : '#8B5CF6'"></div>
                </div>
                <div class="text-xs font-semibold"
                  [style.color]="milestone.reachable ? '#10B981' : 'var(--color-text-muted)'">
                  {{ milestone.reachable ? 'Reachable in ' + milestone.months + ' months' : milestone.months + ' months at this rate' }}
                </div>
              </div>
            }
          </div>
        </div>

      }
    </div>
  `,
})
export class SimulatorComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);

  isLoading = signal(true);
  private dashboard = signal<DashboardAnalytics | null>(null);

  extraSavings = signal(0);
  expenseReduction = signal(0);
  horizon = signal(3);
  selectedScenario = signal<string | null>(null);

  ngOnInit(): void {
    this.analytics.getDashboard().subscribe({
      next: d => { this.dashboard.set(d); this.isLoading.set(false); },
      error: () => this.isLoading.set(false),
    });
  }

  fmt(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  scenarios: Scenario[] = [
    { id: 'no_food_delivery', icon: '🛵', color: '#F97316', title: 'Stop Food Delivery', description: 'Cut all food delivery orders and cook at home', reduction: 2000 },
    { id: 'cancel_subs', icon: '📱', color: '#EC4899', title: 'Cancel 2 Subscriptions', description: 'Remove 2 least-used subscriptions this month', reduction: 800 },
    { id: 'save_200_day', icon: '💰', color: '#10B981', title: 'Save ₹200/Day', description: 'Commit to saving two hundred rupees every day', reduction: 6000 },
    { id: 'cut_cab', icon: '🚕', color: '#3B82F6', title: 'Reduce Cab Usage 50%', description: 'Use public transport for half your commute days', reduction: 1500 },
    { id: 'no_impulse', icon: '🛍️', color: '#8B5CF6', title: 'No Impulse Shopping', description: 'Apply 48-hour rule before any purchase over ₹500', reduction: 3000 },
    { id: 'coffee_home', icon: '☕', color: '#F59E0B', title: 'Make Coffee at Home', description: 'Brew coffee at home instead of buying daily', reduction: 1200 },
  ];

  selectScenario(scenario: Scenario): void {
    this.selectedScenario.set(scenario.id);
    this.extraSavings.set(scenario.reduction);
    this.expenseReduction.set(Math.round((scenario.reduction / Math.max(this.dashboard()?.monthlyExpenses ?? 10000, 1)) * 100));
  }

  reset(): void {
    this.extraSavings.set(0);
    this.expenseReduction.set(0);
    this.horizon.set(3);
    this.selectedScenario.set(null);
  }

  maxExtraSavings = computed(() => Math.round((this.dashboard()?.monthlyIncome ?? 20000) * 0.5));

  currentMonthlySavings = computed(() => {
    const d = this.dashboard();
    if (!d) return 0;
    return Math.max(d.monthlyIncome - d.monthlyExpenses, 0);
  });

  projectedMonthlySavings = computed(() => {
    const base = this.currentMonthlySavings();
    const expRed = (this.dashboard()?.monthlyExpenses ?? 0) * (this.expenseReduction() / 100);
    return base + this.extraSavings() + expRed;
  });

  projections = computed<Projection[]>(() => {
    const d = this.dashboard();
    if (!d) return [];
    const currentSavings = this.currentMonthlySavings();
    const projectedSavings = this.projectedMonthlySavings();
    const projectedExpenses = d.monthlyExpenses - (d.monthlyExpenses * this.expenseReduction() / 100) - this.extraSavings();
    const projectedRate = d.monthlyIncome > 0 ? (projectedSavings / d.monthlyIncome) * 100 : 0;

    return [
      {
        label: 'Monthly Savings',
        current: currentSavings,
        projected: projectedSavings,
        delta: projectedSavings - currentSavings,
        isPositive: projectedSavings > currentSavings,
      },
      {
        label: 'Monthly Expenses',
        current: d.monthlyExpenses,
        projected: Math.max(projectedExpenses, 0),
        delta: d.monthlyExpenses - Math.max(projectedExpenses, 0),
        isPositive: projectedExpenses < d.monthlyExpenses,
      },
      {
        label: 'Annual Savings',
        current: currentSavings * 12,
        projected: projectedSavings * 12,
        delta: (projectedSavings - currentSavings) * 12,
        isPositive: projectedSavings > currentSavings,
      },
      {
        label: 'Savings Rate',
        current: d.savingsRate,
        projected: projectedRate,
        delta: projectedRate - d.savingsRate,
        isPositive: projectedRate > d.savingsRate,
      },
    ];
  });

  yearlyProjection = computed(() => {
    const projected = this.projectedMonthlySavings();
    const current = this.currentMonthlySavings();
    const maxVal = projected * 12 * this.horizon();
    const years = Array.from({ length: this.horizon() }, (_, i) => i + 1);
    return years.map(year => {
      const projectedSavings = projected * 12 * year;
      const currentSavings = current * 12 * year;
      return {
        year,
        projectedSavings,
        currentSavings,
        delta: projectedSavings - currentSavings,
        projectedPct: Math.min((projectedSavings / maxVal) * 100, 100),
        currentPct: Math.min((currentSavings / maxVal) * 100, 100),
      };
    });
  });

  totalGained = computed(() => {
    const last = this.yearlyProjection().at(-1);
    return last ? last.delta : 0;
  });

  timeMachineMessage = computed(() => {
    const gained = this.totalGained();
    if (gained <= 0) return 'Adjust the sliders above to see your wealth potential.';
    const h = this.horizon();
    return `With these changes, you'd accumulate ${this.fmt(gained)} more over ${h} year${h > 1 ? 's' : ''} than your current trajectory.`;
  });

  goalMilestones = computed(() => {
    const monthly = this.projectedMonthlySavings();
    const milestones = [
      { title: 'Emergency Fund', icon: '🛡️', amount: 50000 },
      { title: 'Short Vacation', icon: '✈️', amount: 30000 },
      { title: 'New Laptop', icon: '💻', amount: 80000 },
    ];
    return milestones.map(m => {
      const months = monthly > 0 ? Math.ceil(m.amount / monthly) : 999;
      const progress = monthly > 0 ? Math.min((monthly / m.amount) * 100, 100) : 0;
      return { ...m, months, progress, reachable: months <= 24 };
    });
  });
}

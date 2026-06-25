import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { NgClass, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of, Observable } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { applyListQuery, RawQuery } from '../../core/services/list-query.util';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DashboardAnalytics, Expense, ListResult, EXPENSE_CATEGORIES, getCategoryById } from '../../shared/types/index';
import { BannerHeroComponent } from '../../shared/components/banner-hero/banner-hero.component';

const DRILL_CONFIG = { dateField: 'date', amountField: 'amount', searchFields: ['title', 'subtitle'], sortable: ['amount', 'date'], defaultSort: 'date' };
const DRILL_SORTS = [{ value: 'date', label: 'Date' }, { value: 'amount', label: 'Amount' }];

interface MoodPattern {
  label: string;
  emoji: string;
  color: string;
  filter: (d: Date) => boolean;
  amount: number;
  intensity: number;
}

interface LifeArea {
  name: string;
  icon: string;
  color: string;
  amount: number;
  percentage: number;
  categories: string[];
}

interface DopamineItem {
  category: string;
  icon: string;
  amount: number;
  type: 'growth' | 'long_value' | 'dopamine' | 'wasteful';
  label: string;
  color: string;
}

interface GhostSpend {
  title: string;
  weeklyImpact: number;
  monthlyImpact: number;
  yearlyImpact: number;
  frequency: string;
  icon: string;
}

type Personality = 'Strategic Saver' | 'Comfort Buyer' | 'Lifestyle Optimizer' | 'Impulse Spender' | 'Subscription Addict' | 'Minimalist' | 'Balanced Spender';

const LIFE_AREA_MAP: Record<string, string[]> = {
  Health: ['health', 'pharmacy', 'gym', 'dental', 'mental_health', 'health_insurance'],
  Learning: ['education', 'courses', 'books', 'tuition'],
  Entertainment: ['entertainment', 'movies', 'gaming', 'streaming', 'events', 'sports'],
  Relationships: ['gifts', 'charity', 'festivals', 'wedding', 'dining_out', 'bar'],
  Travel: ['travel', 'hotels', 'flight', 'travel_activities'],
  Lifestyle: ['personal_care', 'salon', 'skincare', 'clothing', 'shopping', 'fashion'],
  Housing: ['rent', 'utilities', 'internet', 'home_maintenance', 'home_loan', 'furniture', 'appliances'],
  Food: ['food_dining', 'groceries', 'food_delivery', 'coffee'],
  Productivity: ['office', 'electronics'],
  Finance: ['investments', 'mutual_funds', 'insurance', 'emi', 'taxes'],
};

const DOPAMINE_MAP: Record<string, 'growth' | 'long_value' | 'dopamine' | 'wasteful'> = {
  education: 'growth', courses: 'growth', books: 'growth', tuition: 'growth',
  investments: 'growth', mutual_funds: 'growth', gym: 'long_value',
  mental_health: 'long_value', health: 'long_value', pharmacy: 'long_value',
  health_insurance: 'long_value', insurance: 'long_value', home_maintenance: 'long_value',
  utilities: 'long_value', internet: 'long_value', rent: 'long_value',
  food_delivery: 'dopamine', coffee: 'dopamine', bar: 'dopamine',
  movies: 'dopamine', gaming: 'dopamine', streaming: 'dopamine',
  events: 'dopamine', shopping: 'dopamine', clothing: 'dopamine',
  dining_out: 'dopamine', entertainment: 'dopamine', skincare: 'dopamine',
  bank_charges: 'wasteful', laundry: 'wasteful', parking: 'wasteful',
};

@Component({
  selector: 'app-behavioral',
  standalone: true,
  imports: [DecimalPipe, RouterLink, SkeletonComponent, CurrencyFormatPipe, BannerHeroComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Banner ── -->
      <app-banner-hero
        gradient="violet"
        eyebrow="Intelligence"
        title="Behavioral Finance"
        subtitle="Understanding your money psychology — patterns, habits, and hidden behaviors">
      </app-banner-hero>

      @if (isLoading()) {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (i of [1,2,3,4]; track i) { <app-skeleton variant="card" /> }
        </div>
      } @else {

        <!-- ── Row 1: Personality + Energy Meter ── -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">

          <!-- Wealth Personality Hero -->
          <div class="lg:col-span-2 relative rounded-2xl overflow-hidden p-7"
            [style.background]="'linear-gradient(135deg, ' + personalityColor() + '22, ' + personalityColor() + '08)'">
            <div class="absolute inset-0 pointer-events-none" style="background-image: radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px); background-size: 24px 24px;"></div>
            <div class="absolute top-0 right-0 w-64 h-64 rounded-full pointer-events-none opacity-10"
              [style.background]="personalityColor()" style="transform: translate(40%,-40%); filter: blur(40px);"></div>

            <div class="relative z-10 flex items-start gap-5">
              <div class="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 text-3xl"
                [style.background]="personalityColor() + '22'">
                {{ personalityEmoji() }}
              </div>
              <div class="flex-1">
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.375rem;">Your Money Personality</p>
                <h2 style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.625rem; letter-spacing: -0.03em; line-height: 1.15; margin-bottom: 0.5rem;"
                  [style.color]="personalityColor()">
                  {{ personality() }}
                </h2>
                <p class="text-sm leading-relaxed" style="color: var(--color-text-secondary); max-width: 480px;">
                  {{ personalityDescription() }}
                </p>
                <div class="flex flex-wrap gap-2 mt-4">
                  @for (trait of personalityTraits(); track trait) {
                    <span class="text-xs font-semibold px-2.5 py-1 rounded-full"
                      [style.background]="personalityColor() + '20'"
                      [style.color]="personalityColor()">
                      {{ trait }}
                    </span>
                  }
                </div>
              </div>
            </div>
          </div>

          <!-- Financial Energy Meter -->
          <div class="ft-card">
            <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 1rem;">Financial Energy</p>

            <div class="flex flex-col items-center justify-center gap-4 py-2">
              <!-- Gauge ring -->
              <div class="relative w-28 h-28">
                <svg viewBox="0 0 120 120" class="w-full h-full" style="transform: rotate(-90deg);">
                  <circle cx="60" cy="60" r="50" fill="none" stroke="var(--color-border)" stroke-width="10"/>
                  <circle cx="60" cy="60" r="50" fill="none"
                    [attr.stroke]="energyColor()"
                    stroke-width="10"
                    stroke-linecap="round"
                    [attr.stroke-dasharray]="314"
                    [attr.stroke-dashoffset]="314 - (314 * energyScore() / 100)"
                    style="transition: stroke-dashoffset 1s ease;"/>
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center">
                  <span style="font-family: 'JetBrains Mono', monospace; font-size: 1.75rem; font-weight: 800; line-height: 1;"
                    [style.color]="energyColor()">{{ energyScore() }}</span>
                  <span style="font-size: 0.6rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-text-muted);">/ 100</span>
                </div>
              </div>

              <div class="text-center">
                <div class="text-base font-bold" [style.color]="energyColor()">{{ energyLabel() }}</div>
                <div class="text-xs mt-1" style="color: var(--color-text-muted);">{{ energyMessage() }}</div>
              </div>

              <!-- Indicators -->
              <div class="w-full space-y-2 mt-1">
                @for (ind of energyIndicators(); track ind.label) {
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs" style="color: var(--color-text-secondary);">{{ ind.label }}</span>
                    <div class="flex-1 h-1.5 rounded-full mx-2" style="background: var(--color-border);">
                      <div class="h-full rounded-full transition-all duration-700"
                        [style.width]="ind.value + '%'"
                        [style.background]="ind.color"></div>
                    </div>
                    <span class="text-xs font-mono font-semibold" [style.color]="ind.color">{{ ind.value }}%</span>
                  </div>
                }
              </div>
            </div>
          </div>
        </div>

        <!-- ── Row 2: Money Mood Detection ── -->
        <div class="ft-card">
          <div class="flex items-center justify-between mb-5">
            <div>
              <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Money Mood</p>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Emotional Spending Patterns</h3>
            </div>
            <span class="text-2xl">🧠</span>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            @for (mood of moodPatterns(); track mood.label) {
              <div class="rounded-xl p-4 text-center transition-all duration-200 hover:scale-105"
                [class.cursor-pointer]="mood.amount > 0"
                [attr.role]="mood.amount > 0 ? 'button' : null"
                [attr.tabindex]="mood.amount > 0 ? 0 : null"
                (click)="openMoodDrill(mood)"
                (keydown.enter)="openMoodDrill(mood)"
                [style.background]="mood.intensity > 60 ? mood.color + '22' : 'var(--color-bg-secondary)'">
                <div class="text-2xl mb-2">{{ mood.emoji }}</div>
                <div class="text-xs font-semibold mb-1" style="color: var(--color-text-secondary);">{{ mood.label }}</div>
                <div class="text-base font-bold font-mono" [style.color]="mood.intensity > 60 ? mood.color : 'var(--color-text-primary)'">
                  {{ mood.amount | currencyFormat }}
                </div>
                <div class="mt-2 h-1 rounded-full" style="background: var(--color-border);">
                  <div class="h-full rounded-full transition-all duration-700"
                    [style.width]="mood.intensity + '%'"
                    [style.background]="mood.color"></div>
                </div>
                @if (mood.intensity > 60) {
                  <div class="text-[10px] font-semibold mt-1.5" [style.color]="mood.color">High Pattern</div>
                }
              </div>
            }
          </div>

          @if (moodInsight()) {
            <div class="mt-4 p-3.5 rounded-xl flex items-start gap-3"
              style="background: rgba(245,158,11,0.1); border: 1px solid rgba(245,158,11,0.2);">
              <span class="text-lg flex-shrink-0">💡</span>
              <p class="text-sm" style="color: var(--color-text-secondary);">{{ moodInsight() }}</p>
            </div>
          }
        </div>

        <!-- ── Row 3: Life Area Map + Dopamine vs Value ── -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

          <!-- Life Area Spending Map -->
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Life Mapping</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Where Your Money Flows</h3>
              </div>
              <span class="text-2xl">🗺️</span>
            </div>

            <div class="space-y-3">
              @for (area of lifeAreas(); track area.name) {
                <div>
                  <div class="flex items-center justify-between mb-1">
                    <div class="flex items-center gap-2">
                      <span class="text-base">{{ area.icon }}</span>
                      <span class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ area.name }}</span>
                    </div>
                    <div class="text-right">
                      <span class="text-sm font-bold font-mono" style="color: var(--color-text-primary);">{{ area.amount | currencyFormat }}</span>
                      <span class="text-xs ml-1.5 font-medium" style="color: var(--color-text-muted);">{{ area.percentage | number:'1.0-0' }}%</span>
                    </div>
                  </div>
                  <div class="h-2 rounded-full" style="background: var(--color-border);">
                    <div class="h-full rounded-full transition-all duration-700"
                      [style.width]="area.percentage + '%'"
                      [style.background]="area.color"></div>
                  </div>
                </div>
              }
            </div>

            @if (lifeAreaInsight()) {
              <div class="mt-4 p-3 rounded-xl text-xs" style="background: var(--color-bg-secondary); color: var(--color-text-secondary);">
                {{ lifeAreaInsight() }}
              </div>
            }
          </div>

          <!-- Dopamine vs Value Analysis -->
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Psychology</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Dopamine vs Value</h3>
              </div>
              <span class="text-2xl">⚡</span>
            </div>

            <!-- Type summary bars -->
            <div class="grid grid-cols-2 gap-3 mb-5">
              @for (ds of dopamineSummary(); track ds.type) {
                <div class="rounded-xl p-3.5" [style.background]="ds.color + '15'">
                  <div class="text-base mb-1">{{ ds.icon }}</div>
                  <div class="text-xs font-semibold mb-0.5" [style.color]="ds.color">{{ ds.label }}</div>
                  <div class="text-base font-bold font-mono" style="color: var(--color-text-primary);">{{ ds.amount | currencyFormat }}</div>
                  <div class="text-[10px] mt-0.5 font-medium" style="color: var(--color-text-muted);">{{ ds.pct | number:'1.0-0' }}% of spending</div>
                </div>
              }
            </div>

            <!-- Top dopamine items -->
            <div class="space-y-2">
              @for (item of topDopamineItems(); track item.category) {
                <div class="flex items-center justify-between py-2 px-3 rounded-lg"
                  style="background: var(--color-bg-secondary);">
                  <div class="flex items-center gap-2.5">
                    <span class="text-base">{{ item.icon }}</span>
                    <div>
                      <div class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ item.category }}</div>
                      <div class="text-[10px] font-semibold" [style.color]="item.color">{{ item.label }}</div>
                    </div>
                  </div>
                  <div class="text-sm font-bold font-mono" style="color: var(--color-text-primary);">{{ item.amount | currencyFormat }}</div>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- ── Row 4: Ghost Spend + Invisible Patterns ── -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

          <!-- Ghost Spend Detection -->
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Hidden Costs</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Ghost Spend Detection</h3>
              </div>
              <span class="text-2xl">👻</span>
            </div>

            @if (ghostSpends().length > 0) {
              <div class="space-y-3">
                @for (ghost of ghostSpends(); track ghost.title) {
                  <div class="rounded-xl p-4" style="background: rgba(239,68,68,0.07); border: 1px solid rgba(239,68,68,0.15);">
                    <div class="flex items-center justify-between mb-2.5">
                      <div class="flex items-center gap-2">
                        <span class="text-lg">{{ ghost.icon }}</span>
                        <span class="text-sm font-semibold" style="color: var(--color-text-primary);">{{ ghost.title }}</span>
                      </div>
                      <span class="text-xs font-semibold px-2 py-0.5 rounded-full"
                        style="background: rgba(239,68,68,0.15); color: #EF4444;">
                        {{ ghost.frequency }}
                      </span>
                    </div>
                    <div class="grid grid-cols-3 gap-2 text-center">
                      <div>
                        <div class="text-xs font-mono font-bold" style="color: var(--color-text-primary);">{{ ghost.weeklyImpact | currencyFormat }}</div>
                        <div class="text-[10px]" style="color: var(--color-text-muted);">weekly</div>
                      </div>
                      <div>
                        <div class="text-xs font-mono font-bold" style="color: var(--color-text-primary);">{{ ghost.monthlyImpact | currencyFormat }}</div>
                        <div class="text-[10px]" style="color: var(--color-text-muted);">monthly</div>
                      </div>
                      <div>
                        <div class="text-xs font-mono font-bold" style="color: #EF4444;">{{ ghost.yearlyImpact | currencyFormat }}</div>
                        <div class="text-[10px]" style="color: var(--color-text-muted);">yearly hidden cost</div>
                      </div>
                    </div>
                  </div>
                }
              </div>

              <div class="mt-4 p-3.5 rounded-xl flex items-center justify-between"
                style="background: rgba(239,68,68,0.08); border: 1px solid rgba(239,68,68,0.18);">
                <div class="text-sm font-semibold" style="color: var(--color-text-primary);">Total ghost spend per year</div>
                <div class="text-lg font-bold font-mono" style="color: #EF4444;">
                  {{ totalGhostYearly() | currencyFormat }}
                </div>
              </div>
            } @else {
              <div class="text-center py-6">
                <div class="text-3xl mb-2">✨</div>
                <div class="text-sm font-semibold" style="color: var(--color-text-primary);">No ghost spending detected</div>
                <div class="text-xs mt-1" style="color: var(--color-text-muted);">Your micro-spending looks healthy</div>
              </div>
            }
          </div>

          <!-- Invisible Expense Patterns -->
          <div class="ft-card">
            <div class="flex items-center justify-between mb-5">
              <div>
                <p style="font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-muted); margin-bottom: 0.25rem;">Behavioral Patterns</p>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.125rem; color: var(--color-text-primary); letter-spacing: -0.02em;">Invisible Patterns</h3>
              </div>
              <span class="text-2xl">🔮</span>
            </div>

            <div class="space-y-3">
              @for (pattern of invisiblePatterns(); track pattern.id) {
                <div class="rounded-xl p-4 flex items-start gap-3 transition-all duration-200"
                  [style.background]="pattern.severity === 'high' ? 'rgba(239,68,68,0.08)' : pattern.severity === 'medium' ? 'rgba(245,158,11,0.08)' : 'rgba(59,130,246,0.08)'"
                  [style.border]="'1px solid ' + (pattern.severity === 'high' ? 'rgba(239,68,68,0.2)' : pattern.severity === 'medium' ? 'rgba(245,158,11,0.2)' : 'rgba(59,130,246,0.2)')">
                  <span class="text-lg flex-shrink-0">{{ pattern.emoji }}</span>
                  <div>
                    <div class="text-sm font-bold mb-0.5"
                      [style.color]="pattern.severity === 'high' ? '#EF4444' : pattern.severity === 'medium' ? '#F59E0B' : '#3B82F6'">
                      {{ pattern.title }}
                    </div>
                    <div class="text-xs leading-relaxed" style="color: var(--color-text-secondary);">{{ pattern.description }}</div>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- ── CTA Footer ── -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a routerLink="/simulator"
            class="ft-card flex items-center gap-3 transition-all duration-200 cursor-pointer group no-underline"
            style="border: 1px solid var(--color-border);"
            onmouseenter="this.style.borderColor='#FF5C5C'; this.style.transform='translateY(-2px)'"
            onmouseleave="this.style.borderColor=''; this.style.transform=''">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-lg"
              style="background: rgba(255,92,92,0.1);">🔮</div>
            <div>
              <div class="text-sm font-semibold" style="color: var(--color-text-primary);">What-If Simulator</div>
              <div class="text-xs" style="color: var(--color-text-muted);">Model spending changes</div>
            </div>
          </a>
          <a routerLink="/heatmap"
            class="ft-card flex items-center gap-3 transition-all duration-200 cursor-pointer no-underline"
            style="border: 1px solid var(--color-border);"
            onmouseenter="this.style.borderColor='#8B5CF6'; this.style.transform='translateY(-2px)'"
            onmouseleave="this.style.borderColor=''; this.style.transform=''">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-lg"
              style="background: rgba(139,92,246,0.1);">📅</div>
            <div>
              <div class="text-sm font-semibold" style="color: var(--color-text-primary);">Spending Heatmap</div>
              <div class="text-xs" style="color: var(--color-text-muted);">GitHub-style spend calendar</div>
            </div>
          </a>
          <a routerLink="/replay"
            class="ft-card flex items-center gap-3 transition-all duration-200 cursor-pointer no-underline"
            style="border: 1px solid var(--color-border);"
            onmouseenter="this.style.borderColor='#10B981'; this.style.transform='translateY(-2px)'"
            onmouseleave="this.style.borderColor=''; this.style.transform=''">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 text-lg"
              style="background: rgba(16,185,129,0.1);">🎬</div>
            <div>
              <div class="text-sm font-semibold" style="color: var(--color-text-primary);">Financial Replay</div>
              <div class="text-xs" style="color: var(--color-text-muted);">Your month in review</div>
            </div>
          </a>
        </div>

      }
    </div>
  `,
})
export class BehavioralComponent implements OnInit {
  private readonly analytics = inject(AnalyticsService);
  private readonly expenseService = inject(ExpenseService);
  private readonly drill = inject(DrillDownService);

  isLoading = signal(true);
  private dashboard = signal<DashboardAnalytics | null>(null);
  private expenses = signal<Expense[]>([]);

  ngOnInit(): void {
    const today = new Date();
    const ninetyDaysAgo = new Date(today);
    ninetyDaysAgo.setDate(today.getDate() - 90);

    forkJoin({
      dashboard: this.analytics.getDashboard(),
      expenses: this.expenseService.getExpenses({
        limit: 200,
        sortBy: 'transactionDate',
        sortOrder: 'desc',
        startDate: ninetyDaysAgo.toISOString().split('T')[0],
      }),
    }).subscribe({
      next: ({ dashboard, expenses }) => {
        this.dashboard.set(dashboard);
        this.expenses.set(expenses.items);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  private fmt(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  // ── Drill-down: a Money-Mood pattern → the transactions that evidence it ─────
  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name,
    glyph: getCategoryById(e.categoryId)?.icon ?? '📦', tone: '#FF4757',
  });

  private inMemoryFetch(rows: DrillRow[]) {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => of(applyListQuery(rows, params, DRILL_CONFIG));
  }

  openMoodDrill(mood: MoodPattern): void {
    if (mood.amount <= 0) return;
    const rows = this.expenses().filter(e => mood.filter(new Date(e.transactionDate))).map(this.expenseRow);
    this.drill.open({
      title: `${mood.label} · transactions`,
      subtitle: 'Spending in this pattern over the last 90 days',
      tone: 'coral',
      totalLabel: 'Total in this pattern',
      hasPeriod: false,
      sorts: DRILL_SORTS,
      defaultSort: 'date',
      fetch: this.inMemoryFetch(rows),
      emptyText: 'No transactions in this pattern',
    });
  }

  // ── Wealth Personality ──────────────────────────────────────────────────────
  personality = computed<Personality>(() => {
    const d = this.dashboard();
    if (!d) return 'Balanced Spender';

    const topCats = d.topCategories ?? [];
    const savingsRate = d.savingsRate ?? 0;
    const subs = d.upcomingSubscriptions ?? [];

    const food = topCats.find(c => ['food_delivery', 'dining_out', 'food_dining', 'coffee'].includes(c.categoryId));
    const subscriptionLoad = subs.length;
    const hasShopping = topCats.find(c => ['shopping', 'clothing', 'electronics'].includes(c.categoryId));
    const hasInvest = topCats.find(c => ['investments', 'mutual_funds'].includes(c.categoryId));

    if (savingsRate >= 30) return 'Strategic Saver';
    if (subscriptionLoad >= 5) return 'Subscription Addict';
    if (food && (food.percentage ?? 0) > 30) return 'Comfort Buyer';
    if (hasShopping && (hasShopping.percentage ?? 0) > 25) return 'Impulse Spender';
    if (hasInvest) return 'Lifestyle Optimizer';
    if (savingsRate >= 15) return 'Balanced Spender';
    if (d.monthlyExpenses < d.monthlyIncome * 0.5) return 'Minimalist';
    return 'Lifestyle Optimizer';
  });

  personalityColor = computed(() => {
    const map: Record<Personality, string> = {
      'Strategic Saver': '#10B981',
      'Comfort Buyer': '#F59E0B',
      'Lifestyle Optimizer': '#8B5CF6',
      'Impulse Spender': '#EF4444',
      'Subscription Addict': '#EC4899',
      'Minimalist': '#3B82F6',
      'Balanced Spender': '#06B6D4',
    };
    return map[this.personality()] ?? '#FF5C5C';
  });

  personalityEmoji = computed(() => {
    const map: Record<Personality, string> = {
      'Strategic Saver': '🎯', 'Comfort Buyer': '☕', 'Lifestyle Optimizer': '✨',
      'Impulse Spender': '🛍️', 'Subscription Addict': '📱', 'Minimalist': '🧘',
      'Balanced Spender': '⚖️',
    };
    return map[this.personality()] ?? '💡';
  });

  personalityDescription = computed(() => {
    const map: Record<Personality, string> = {
      'Strategic Saver': 'You prioritize saving and making intentional purchases. Your disciplined approach keeps you ahead financially — a rare trait.',
      'Comfort Buyer': 'Food, comfort, and convenience drive your spending. You value experiences and ease in daily life. Watch recurring small spends.',
      'Lifestyle Optimizer': 'You balance investing in your future with enjoying the present. Your spending reflects a growth mindset with lifestyle awareness.',
      'Impulse Spender': 'Shopping and instant gratification patterns are visible. High purchase frequency with lower long-term planning tendencies.',
      'Subscription Addict': 'You have a high subscription load — multiple recurring services eating into your monthly budget silently.',
      'Minimalist': 'You live below your means deliberately. Low expense-to-income ratio suggests intentional simplicity.',
      'Balanced Spender': 'Your spending across categories is fairly distributed. No extreme patterns — a healthy, thoughtful approach.',
    };
    return map[this.personality()] ?? '';
  });

  personalityTraits = computed(() => {
    const map: Record<Personality, string[]> = {
      'Strategic Saver': ['High savings rate', 'Budget-conscious', 'Goal-driven'],
      'Comfort Buyer': ['Food-heavy spend', 'Convenience-first', 'Repeat purchases'],
      'Lifestyle Optimizer': ['Balanced portfolio', 'Growth-oriented', 'Experiences'],
      'Impulse Spender': ['High frequency', 'Low planning', 'Emotional triggers'],
      'Subscription Addict': ['High recurring cost', 'Multiple services', 'Convenience seeker'],
      'Minimalist': ['Low expense ratio', 'Selective purchases', 'Financially lean'],
      'Balanced Spender': ['Diverse categories', 'Moderate savings', 'Stable patterns'],
    };
    return map[this.personality()] ?? [];
  });

  // ── Financial Energy ────────────────────────────────────────────────────────
  energyScore = computed(() => {
    const d = this.dashboard();
    if (!d) return 50;
    const savingsScore = Math.min((d.savingsRate / 20) * 40, 40);
    const budgetScore = (() => {
      const over = (d.budgetUtilization ?? []).filter(b => b.isOverBudget).length;
      const total = (d.budgetUtilization ?? []).length;
      if (total === 0) return 30;
      return Math.max(30 - (over * 10), 0);
    })();
    const scoreComp = Math.min((d.financialScore / 100) * 30, 30);
    return Math.round(savingsScore + budgetScore + scoreComp);
  });

  energyColor = computed(() => {
    const s = this.energyScore();
    if (s >= 70) return '#10B981';
    if (s >= 40) return '#F59E0B';
    return '#EF4444';
  });

  energyLabel = computed(() => {
    const s = this.energyScore();
    if (s >= 70) return 'Financially Stable';
    if (s >= 40) return 'Financially Cautious';
    return 'High Pressure';
  });

  energyMessage = computed(() => {
    const s = this.energyScore();
    if (s >= 70) return 'Your finances are in good shape';
    if (s >= 40) return 'Some pressure — watch your budget';
    return 'Overspending momentum detected';
  });

  energyIndicators = computed(() => {
    const d = this.dashboard();
    if (!d) return [];
    const savingsPct = Math.min(Math.round((d.savingsRate / 30) * 100), 100);
    const over = (d.budgetUtilization ?? []).filter(b => b.isOverBudget).length;
    const total = (d.budgetUtilization ?? []).length;
    const budgetPct = total > 0 ? Math.max(100 - (over / total) * 100, 0) : 80;
    const scorePct = d.financialScore ?? 50;
    return [
      { label: 'Savings Momentum', value: savingsPct, color: savingsPct >= 60 ? '#10B981' : '#F59E0B' },
      { label: 'Budget Discipline', value: Math.round(budgetPct), color: budgetPct >= 60 ? '#10B981' : '#EF4444' },
      { label: 'Financial Health', value: scorePct, color: scorePct >= 70 ? '#10B981' : scorePct >= 50 ? '#F59E0B' : '#EF4444' },
    ];
  });

  // ── Money Mood ──────────────────────────────────────────────────────────────
  moodPatterns = computed<MoodPattern[]>(() => {
    const exps = this.expenses();
    const moods = [
      { label: 'Late Night', emoji: '🌙', color: '#8B5CF6', filter: (d: Date) => d.getHours() >= 22 || d.getHours() < 6 },
      { label: 'Weekend Impulse', emoji: '🎉', color: '#EC4899', filter: (d: Date) => d.getDay() === 0 || d.getDay() === 6 },
      { label: 'Stress Spend', emoji: '😰', color: '#EF4444', filter: (d: Date) => d.getDay() >= 1 && d.getDay() <= 5 && d.getHours() >= 18 },
      { label: 'Morning Routine', emoji: '☀️', color: '#F59E0B', filter: (d: Date) => d.getHours() >= 7 && d.getHours() <= 10 },
      { label: 'Reward Spend', emoji: '🏆', color: '#10B981', filter: (d: Date) => d.getDay() === 5 },
    ];

    const totalExp = exps.reduce((s, e) => s + e.amount, 0) || 1;

    return moods.map(m => {
      const filtered = exps.filter(e => {
        const d = new Date(e.transactionDate);
        return m.filter(d);
      });
      const amount = filtered.reduce((s, e) => s + e.amount, 0);
      const intensity = Math.min(Math.round((amount / totalExp) * 300), 100);
      return { ...m, amount, intensity };
    });
  });

  moodInsight = computed(() => {
    const moods = this.moodPatterns();
    const highMood = moods.find(m => m.intensity > 60);
    if (!highMood) return '';
    if (highMood.label === 'Late Night') return `Your late-night spending is significantly higher than average — ${this.fmt(highMood.amount)} spent after 10 PM. This pattern often correlates with stress or boredom purchases.`;
    if (highMood.label === 'Weekend Impulse') return `Weekend spending is notably high at ${this.fmt(highMood.amount)}. Weekend shopping and dining impulses are driving your expense spikes.`;
    if (highMood.label === 'Stress Spend') return `Weekday evening purchases of ${this.fmt(highMood.amount)} suggest stress-induced spending patterns after work hours.`;
    return '';
  });

  // ── Life Areas ──────────────────────────────────────────────────────────────
  lifeAreas = computed<LifeArea[]>(() => {
    const d = this.dashboard();
    if (!d) return [];

    const areaColors: Record<string, string> = {
      Health: '#10B981', Learning: '#6366F1', Entertainment: '#EC4899',
      Relationships: '#F59E0B', Travel: '#0EA5E9', Lifestyle: '#A78BFA',
      Housing: '#8B5CF6', Food: '#F97316', Productivity: '#3B82F6', Finance: '#059669',
    };
    const areaIcons: Record<string, string> = {
      Health: '🏥', Learning: '📚', Entertainment: '🎬', Relationships: '💝',
      Travel: '✈️', Lifestyle: '💆', Housing: '🏠', Food: '🍽️',
      Productivity: '💻', Finance: '📈',
    };

    const totalExp = (d.topCategories ?? []).reduce((s, c) => s + c.total, 0) || 1;

    const result: LifeArea[] = Object.entries(LIFE_AREA_MAP).map(([name, cats]) => {
      const amount = (d.topCategories ?? [])
        .filter(c => cats.includes(c.categoryId))
        .reduce((s, c) => s + c.total, 0);
      return {
        name, icon: areaIcons[name] ?? '💡', color: areaColors[name] ?? '#6B7280',
        amount, percentage: Math.round((amount / totalExp) * 100), categories: cats,
      };
    }).filter(a => a.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 7);

    return result;
  });

  lifeAreaInsight = computed(() => {
    const areas = this.lifeAreas();
    const top = areas[0];
    const learning = areas.find(a => a.name === 'Learning');
    if (!top) return '';
    let msg = `${top.name} dominates your spending at ${top.percentage}%.`;
    if (learning && learning.percentage < 5) msg += ' Learning expenses are low — consider investing in skills.';
    return msg;
  });

  // ── Dopamine Analysis ───────────────────────────────────────────────────────
  private dopamineData = computed(() => {
    const d = this.dashboard();
    if (!d) return { growth: 0, long_value: 0, dopamine: 0, wasteful: 0, total: 1 };
    const total = (d.topCategories ?? []).reduce((s, c) => s + c.total, 0) || 1;
    const result = { growth: 0, long_value: 0, dopamine: 0, wasteful: 0, total };
    for (const cat of d.topCategories ?? []) {
      const type = DOPAMINE_MAP[cat.categoryId] ?? 'dopamine';
      result[type] += cat.total;
    }
    return result;
  });

  dopamineSummary = computed(() => {
    const data = this.dopamineData();
    return [
      { type: 'growth', icon: '🌱', label: 'Growth', color: '#10B981', amount: data.growth, pct: (data.growth / data.total) * 100 },
      { type: 'long_value', icon: '🏋️', label: 'Long-Term Value', color: '#3B82F6', amount: data.long_value, pct: (data.long_value / data.total) * 100 },
      { type: 'dopamine', icon: '⚡', label: 'Instant Dopamine', color: '#F59E0B', amount: data.dopamine, pct: (data.dopamine / data.total) * 100 },
      { type: 'wasteful', icon: '🚮', label: 'Wasteful', color: '#EF4444', amount: data.wasteful, pct: (data.wasteful / data.total) * 100 },
    ];
  });

  topDopamineItems = computed<DopamineItem[]>(() => {
    const d = this.dashboard();
    if (!d) return [];
    const typeConfig = {
      growth: { label: 'Growth Investment', color: '#10B981' },
      long_value: { label: 'Long-Term Value', color: '#3B82F6' },
      dopamine: { label: 'Instant Dopamine', color: '#F59E0B' },
      wasteful: { label: 'Wasteful', color: '#EF4444' },
    };
    return (d.topCategories ?? []).slice(0, 6).map(cat => {
      const type = DOPAMINE_MAP[cat.categoryId] ?? 'dopamine';
      const cfg = typeConfig[type];
      const catInfo = EXPENSE_CATEGORIES.find(c => c.id === cat.categoryId);
      return {
        category: cat.categoryName,
        icon: catInfo?.icon ?? '💰',
        amount: cat.total,
        type,
        label: cfg.label,
        color: cfg.color,
      };
    });
  });

  // ── Ghost Spend ─────────────────────────────────────────────────────────────
  ghostSpends = computed<GhostSpend[]>(() => {
    const d = this.dashboard();
    if (!d) return [];
    const result: GhostSpend[] = [];
    const cats = d.topCategories ?? [];

    const coffee = cats.find(c => c.categoryId === 'coffee');
    if (coffee && coffee.total > 200) {
      const perDay = coffee.total / 30;
      result.push({
        title: 'Daily Coffee & Snacks',
        icon: '☕',
        frequency: 'Daily habit',
        weeklyImpact: Math.round(perDay * 7),
        monthlyImpact: Math.round(coffee.total),
        yearlyImpact: Math.round(coffee.total * 12),
      });
    }

    const foodDel = cats.find(c => c.categoryId === 'food_delivery');
    if (foodDel && foodDel.total > 500) {
      result.push({
        title: 'Food Delivery Orders',
        icon: '🛵',
        frequency: 'Recurring pattern',
        weeklyImpact: Math.round(foodDel.total / 4),
        monthlyImpact: Math.round(foodDel.total),
        yearlyImpact: Math.round(foodDel.total * 12),
      });
    }

    const subs = d.upcomingSubscriptions ?? [];
    const subTotal = subs.reduce((s, sub) => s + sub.amount, 0);
    if (subTotal > 500) {
      result.push({
        title: `${subs.length} Recurring Subscriptions`,
        icon: '📱',
        frequency: 'Monthly auto-charge',
        weeklyImpact: Math.round(subTotal / 4),
        monthlyImpact: Math.round(subTotal),
        yearlyImpact: Math.round(subTotal * 12),
      });
    }

    const cab = cats.find(c => c.categoryId === 'cab');
    if (cab && cab.total > 1000) {
      result.push({
        title: 'Cab & Ride-share',
        icon: '🚕',
        frequency: 'Frequent commute',
        weeklyImpact: Math.round(cab.total / 4),
        monthlyImpact: Math.round(cab.total),
        yearlyImpact: Math.round(cab.total * 12),
      });
    }

    return result;
  });

  totalGhostYearly = computed(() =>
    this.ghostSpends().reduce((s, g) => s + g.yearlyImpact, 0)
  );

  // ── Invisible Patterns ──────────────────────────────────────────────────────
  invisiblePatterns = computed(() => {
    const d = this.dashboard();
    const exps = this.expenses();
    if (!d) return [];
    const patterns: { id: string; emoji: string; title: string; description: string; severity: 'high' | 'medium' | 'low' }[] = [];

    const lateNightTotal = exps.filter(e => {
      const h = new Date(e.transactionDate).getHours();
      return h >= 22 || h < 4;
    }).reduce((s, e) => s + e.amount, 0);
    if (lateNightTotal > 500) {
      patterns.push({
        id: 'late_night', emoji: '🌙', severity: 'high',
        title: 'Late-night spending detected',
        description: `You've spent ${this.fmt(lateNightTotal)} after 10 PM. Late-night purchases often lack intentionality.`,
      });
    }

    const monthlyExp = d.monthlyExpenses ?? 0;
    const avgMonthly = (d.monthlyTrends ?? []).slice(-3).reduce((s, t) => s + t.total, 0) / 3;
    if (avgMonthly > 0 && monthlyExp > avgMonthly * 1.15) {
      patterns.push({
        id: 'lifestyle_drift', emoji: '📈', severity: 'medium',
        title: 'Lifestyle drift in progress',
        description: `Your spending has been gradually increasing — ${this.fmt(monthlyExp)} vs 3-month average of ${this.fmt(Math.round(avgMonthly))}. This is lifestyle inflation.`,
      });
    }

    const foodTotal = (d.topCategories ?? []).filter(c => ['food_dining', 'food_delivery', 'dining_out', 'coffee'].includes(c.categoryId)).reduce((s, c) => s + c.total, 0);
    const totalCats = (d.topCategories ?? []).reduce((s, c) => s + c.total, 0) || 1;
    if (foodTotal / totalCats > 0.4) {
      patterns.push({
        id: 'food_dominance', emoji: '🍕', severity: 'medium',
        title: 'Food spend dominates budget',
        description: `Food & dining accounts for ${Math.round((foodTotal / totalCats) * 100)}% of your total expenses — significantly higher than the recommended 20%.`,
      });
    }

    const over = (d.budgetUtilization ?? []).filter(b => b.isOverBudget).length;
    if (over >= 2) {
      patterns.push({
        id: 'budget_breach', emoji: '🚨', severity: 'high',
        title: 'Multiple budget breaches',
        description: `${over} categories have exceeded their budgets this month. This pattern suggests either under-budgeting or impulse spending.`,
      });
    }

    if (d.savingsRate < 5) {
      patterns.push({
        id: 'low_savings', emoji: '⚠️', severity: 'high',
        title: 'Near-zero savings rate',
        description: `Only ${d.savingsRate?.toFixed(1)}% of income is being saved. At this rate, your financial buffer remains critically thin.`,
      });
    }

    if (patterns.length === 0) {
      patterns.push({
        id: 'healthy', emoji: '✅', severity: 'low',
        title: 'No alarming patterns detected',
        description: 'Your spending behavior looks healthy and intentional. Keep maintaining these habits!',
      });
    }

    return patterns.slice(0, 5);
  });
}

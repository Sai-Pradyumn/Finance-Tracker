import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { environment } from '../../../environments/environment';

interface FinancialScore {
  score: number;
  grade: string;
  breakdown: { savingsRate: number; budgetAdherence: number; expenseGrowth: number; incomeStability: number; };
  recommendations: string[];
}
interface ApiResp<T> { success: boolean; data: T; }

const GRADE_COLOR: Record<string, string> = { A:'#10b981', B:'#3b82f6', C:'#f59e0b', D:'#f97316', F:'#EF4444' };
const GRADE_LABEL: Record<string, string> = { A:'Excellent', B:'Good', C:'Fair', D:'Needs Work', F:'Critical' };

@Component({
  selector: 'app-health',
  standalone: true,
  imports: [RouterLink, ProgressBarComponent, TooltipDirective],
  template: `
    <div class="fh-page">

      <!-- Header -->
      <div class="fh-header">
        <div>
          <p class="fh-eyebrow">Intelligence</p>
          <h1 class="fh-title">Financial Health</h1>
          <p class="fh-sub">Your personalised finance score &amp; recommendations</p>
        </div>
      </div>

      @if (isLoading()) {
        <div class="fh-loading">
          <div class="fh-skeleton fh-skeleton--hero"></div>
          <div class="fh-skeleton-grid">
            @for (i of [1,2,3,4]; track i) { <div class="fh-skeleton fh-skeleton--card"></div> }
          </div>
        </div>
      } @else if (!score()) {
        <div class="fh-empty">
          <span style="font-size:3rem;">📊</span>
          <p>Add expenses and income to generate your health score.</p>
          <a routerLink="/expenses/new" class="fh-btn">Add First Expense</a>
        </div>
      } @else {

        <!-- Hero score ring -->
        <div class="fh-hero" [style.--grade-color]="gradeColor()" [style.cursor]="'pointer'"
          (click)="go('/analytics')" ftTip="Open deep analytics">
          <div class="fh-ring-wrap">
            <svg class="fh-ring" width="180" height="180" viewBox="0 0 180 180">
              <!-- background track -->
              <circle cx="90" cy="90" r="72" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="12"/>
              <!-- score arc -->
              <circle cx="90" cy="90" r="72" fill="none"
                stroke="white"
                stroke-width="12"
                stroke-linecap="round"
                [attr.stroke-dasharray]="circumference"
                [attr.stroke-dashoffset]="dashOffset()"
                transform="rotate(-90 90 90)"
                style="transition: stroke-dashoffset 1s cubic-bezier(0.34,1,0.64,1);"
              />
            </svg>
            <div class="fh-ring-inner">
              <span class="fh-score-num">{{ score()!.score }}</span>
              <span class="fh-score-sub">/ 100</span>
            </div>
          </div>
          <div class="fh-hero-right">
            <div class="fh-grade-badge">
              Grade <strong>{{ score()!.grade }}</strong>
            </div>
            <div class="fh-grade-label">{{ gradeLabel() }}</div>
            <p class="fh-grade-desc">
              Based on savings rate, budget adherence,<br>expense growth &amp; income stability.
            </p>
          </div>
        </div>

        <div class="fh-metrics">
          <div class="fh-metric" style="cursor: pointer;" (click)="go('/income')" ftTip="See your income">
            <div class="fh-metric__header">
              <span class="fh-metric__icon">💰</span>
              <span class="fh-metric__name">Savings Rate</span>
              <span class="fh-metric__pts">{{ score()!.breakdown.savingsRate }}<small>/40</small></span>
            </div>
            <app-progress-bar [percentage]="(score()!.breakdown.savingsRate / 40) * 100" [color]="barColor(score()!.breakdown.savingsRate, 40)" [showLabel]="false"></app-progress-bar>
            <p class="fh-metric__desc">Higher savings rate = higher score. Aim for 20%+.</p>
          </div>

          <div class="fh-metric" style="cursor: pointer;" (click)="go('/budgets')" ftTip="Review your budgets">
            <div class="fh-metric__header">
              <span class="fh-metric__icon">🎯</span>
              <span class="fh-metric__name">Budget Adherence</span>
              <span class="fh-metric__pts">{{ score()!.breakdown.budgetAdherence }}<small>/30</small></span>
            </div>
            <app-progress-bar [percentage]="(score()!.breakdown.budgetAdherence / 30) * 100" [color]="barColor(score()!.breakdown.budgetAdherence, 30)" [showLabel]="false"></app-progress-bar>
            <p class="fh-metric__desc">Points deducted for each budget overspent.</p>
          </div>

          <div class="fh-metric" style="cursor: pointer;" (click)="go('/expenses')" ftTip="See your expenses">
            <div class="fh-metric__header">
              <span class="fh-metric__icon">📉</span>
              <span class="fh-metric__name">Expense Growth</span>
              <span class="fh-metric__pts">{{ score()!.breakdown.expenseGrowth }}<small>/20</small></span>
            </div>
            <app-progress-bar [percentage]="(score()!.breakdown.expenseGrowth / 20) * 100" [color]="barColor(score()!.breakdown.expenseGrowth, 20)" [showLabel]="false"></app-progress-bar>
            <p class="fh-metric__desc">Month-over-month expense growth vs last month.</p>
          </div>

          <div class="fh-metric" style="cursor: pointer;" (click)="go('/income')" ftTip="See your income history">
            <div class="fh-metric__header">
              <span class="fh-metric__icon">📊</span>
              <span class="fh-metric__name">Income Stability</span>
              <span class="fh-metric__pts">{{ score()!.breakdown.incomeStability }}<small>/10</small></span>
            </div>
            <app-progress-bar [percentage]="(score()!.breakdown.incomeStability / 10) * 100" [color]="barColor(score()!.breakdown.incomeStability, 10)" [showLabel]="false"></app-progress-bar>
            <p class="fh-metric__desc">Coefficient of variation of last 3 months' income.</p>
          </div>
        </div>

        <!-- Recommendations -->
        @if (score()!.recommendations.length > 0) {
          <div class="fh-recs">
            <h2 class="fh-recs-title">💡 Recommendations</h2>
            @for (rec of score()!.recommendations; track rec) {
              <div class="fh-rec">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;margin-top:2px;">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
                <span>{{ rec }}</span>
              </div>
            }
          </div>
        }

        <!-- Quick links -->
        <div class="fh-links">
          <a routerLink="/budgets"   class="fh-link-card">🎯 Manage Budgets</a>
          <a routerLink="/goals"     class="fh-link-card">⭐ View Goals</a>
          <a routerLink="/analytics" class="fh-link-card">📊 Deep Analytics</a>
          <a routerLink="/reports"   class="fh-link-card">📄 Export Report</a>
        </div>
      }
    </div>
  `,
  styles: [`
    .fh-page { padding: 24px 28px; max-width: 860px; margin: 0 auto; }
    .fh-eyebrow { font-size: 0.75rem; font-weight: 600; color: #FF5C5C; letter-spacing: 0.07em; text-transform: uppercase; margin: 0 0 4px; }
    .fh-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.875rem; color: var(--color-text-primary); letter-spacing: -0.03em; margin: 0 0 6px; }
    .fh-sub { font-size: 0.875rem; color: var(--color-text-muted); margin: 0; }
    .fh-header { margin-bottom: 24px; }

    /* Skeleton */
    .fh-loading { display: flex; flex-direction: column; gap: 16px; }
    .fh-skeleton { background: var(--color-bg-secondary); border-radius: 16px; animation: pulse 1.2s ease infinite; }
    .fh-skeleton--hero { height: 180px; }
    .fh-skeleton-grid { display: grid; grid-template-columns: repeat(2,1fr); gap: 12px; }
    .fh-skeleton--card { height: 100px; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }

    /* Empty */
    .fh-empty { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 80px 24px; }
    .fh-empty p { font-size: 0.875rem; color: var(--color-text-muted); margin: 0; }
    .fh-btn { padding: 9px 18px; border-radius: 10px; background: linear-gradient(135deg,#FF5C5C,#e03a3a); color: #fff; font-size: 0.875rem; font-weight: 600; text-decoration: none; }

    /* Hero */
    .fh-hero {
      display: flex; align-items: center; gap: 32px;
      padding: 28px 32px; border-radius: 20px; margin-bottom: 24px;
      background: linear-gradient(135deg, var(--grade-color, #10b981) 0%, rgba(0,0,0,0.6) 100%);
      position: relative; overflow: hidden;
    }
    .fh-hero::before {
      content: ''; position: absolute; inset: 0;
      background: linear-gradient(135deg, rgba(0,0,0,0.1), rgba(0,0,0,0.45));
    }
    .fh-ring-wrap { position: relative; flex-shrink: 0; z-index: 1; }
    .fh-ring { display: block; }
    .fh-ring-inner { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
    .fh-score-num { font-family: 'Syne', sans-serif; font-size: 2.5rem; font-weight: 900; color: #fff; line-height: 1; }
    .fh-score-sub { font-size: 0.875rem; color: rgba(255,255,255,0.7); font-weight: 600; }
    .fh-hero-right { position: relative; z-index: 1; }
    .fh-grade-badge {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 4px 12px; border-radius: 999px;
      background: rgba(255,255,255,0.2);
      font-size: 0.875rem; color: #fff; font-weight: 600;
      margin-bottom: 8px;
    }
    .fh-grade-badge strong { font-size: 1.125rem; }
    .fh-grade-label { font-family: 'Syne', sans-serif; font-size: 1.5rem; font-weight: 800; color: #fff; margin-bottom: 8px; }
    .fh-grade-desc { font-size: 0.8125rem; color: rgba(255,255,255,0.75); line-height: 1.6; margin: 0; }

    /* Metrics */
    .fh-metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 24px; }
    .fh-metric { padding: 18px 20px; border-radius: 16px; border: 1.5px solid var(--color-border); background: var(--color-surface); }
    .fh-metric__header { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
    .fh-metric__icon { font-size: 1.125rem; }
    .fh-metric__name { flex: 1; font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary); }
    .fh-metric__pts { font-size: 1.25rem; font-weight: 800; color: var(--color-text-primary); letter-spacing: -0.02em; }
    .fh-metric__pts small { font-size: 0.75rem; font-weight: 500; color: var(--color-text-muted); }
    .fh-metric__desc { font-size: 0.75rem; color: var(--color-text-muted); margin: 0; line-height: 1.5; }

    /* Recs */
    .fh-recs { padding: 20px 22px; border-radius: 16px; border: 1.5px solid rgba(245,158,11,0.3); background: rgba(245,158,11,0.06); margin-bottom: 24px; }
    .fh-recs-title { font-size: 0.9375rem; font-weight: 700; color: var(--color-text-primary); margin: 0 0 14px; }
    .fh-rec { display: flex; gap: 10px; margin-bottom: 10px; font-size: 0.875rem; color: var(--color-text-secondary); line-height: 1.55; }
    .fh-rec:last-child { margin-bottom: 0; }

    /* Quick links */
    .fh-links { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px,1fr)); gap: 10px; }
    .fh-link-card {
      display: flex; align-items: center; justify-content: center; gap: 8px;
      padding: 12px; border-radius: 12px; text-decoration: none;
      border: 1.5px solid var(--color-border); background: var(--color-surface);
      font-size: 0.8125rem; font-weight: 600; color: var(--color-text-secondary);
      transition: all 0.15s;
    }
    .fh-link-card:hover { border-color: #FF5C5C; color: #FF5C5C; transform: translateY(-2px); }
  `],
})
export class HealthComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly score     = signal<FinancialScore | null>(null);
  readonly isLoading = signal(true);

  readonly circumference = 2 * Math.PI * 72;

  /** Cross-link a score factor to the workspace that drives it. */
  go(route: string): void { this.router.navigate([route]); }

  ngOnInit(): void {
    this.http.get<ApiResp<FinancialScore>>(`${environment.apiUrl}/analytics/financial-score`).subscribe({
      next: r => { this.score.set(r.data); this.isLoading.set(false); },
      error: () => this.isLoading.set(false),
    });
  }

  gradeColor   = computed(() => GRADE_COLOR[this.score()?.grade ?? 'C'] ?? '#f59e0b');
  gradeLabel   = computed(() => GRADE_LABEL[this.score()?.grade ?? 'C'] ?? 'Fair');
  dashOffset   = computed(() => this.circumference * (1 - (this.score()?.score ?? 0) / 100));

  barColor(pts: number, max: number): string {
    const pct = pts / max;
    if (pct >= 0.8) return '#10b981';
    if (pct >= 0.6) return '#3b82f6';
    if (pct >= 0.4) return '#f59e0b';
    return '#EF4444';
  }
}

import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgStyle } from '@angular/common';
import { map } from 'rxjs';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { AiCopilotService, CopilotSummary, AiInsight } from './ai-copilot.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { UserStateService } from '../../core/services/user-state.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { Expense, getCategoryById } from '../../shared/types/index';
import { BannerHeroComponent } from '../../shared/components/banner-hero/banner-hero.component';

const TXN_SORTS = [{ value: 'amount', label: 'Amount' }, { value: 'transactionDate', label: 'Date' }];
const DISMISSED_KEY = 'copilot_dismissed';

@Component({
  selector: 'app-ai-copilot',
  standalone: true,
  imports: [RouterLink, NgStyle, SkeletonComponent, CurrencyFormatPipe, BannerHeroComponent, TooltipDirective],
  styles: [`
    .ac-eyebrow { font-size: 0.75rem; font-weight: 700; color: rgba(255,255,255,0.7); letter-spacing: 0.07em; text-transform: uppercase; margin-bottom: 0.5rem; }
    .ac-banner-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.875rem; letter-spacing: -0.03em; color: #fff; line-height: 1.15; margin-bottom: 0.375rem; }
    .ac-banner-sub { font-size: 0.9375rem; color: rgba(255,255,255,0.8); font-weight: 500; max-width: 520px; }
    .ac-bot-badge { width: 4rem; height: 4rem; border-radius: 1.25rem; display: flex; align-items: center; justify-content: center; font-size: 1.875rem; background: rgba(255,255,255,0.15); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.2); flex-shrink: 0; }
    .ac-bot-count { font-size: 0.6875rem; font-weight: 700; color: rgba(255,255,255,0.7); text-transform: uppercase; letter-spacing: 0.07em; text-align: center; margin-top: 0.375rem; }

    .ac-section-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
    .ac-section-lbl { display: flex; align-items: center; gap: 0.625rem; }
    .ac-dot { width: 7px; height: 7px; border-radius: 50%; background: #c026d3; box-shadow: 0 0 6px rgba(192,38,211,0.5); flex-shrink: 0; }
    .ac-dot-red { background: #EF4444; box-shadow: 0 0 6px rgba(239,68,68,0.5); }
    .ac-dot-green { background: #10B981; box-shadow: 0 0 6px rgba(16,185,129,0.5); }
    .ac-section-title { font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.0625rem; color: var(--color-text-primary); letter-spacing: -0.02em; }

    .ac-insight-grid { display: grid; grid-template-columns: 1fr; gap: 1rem; }
    @media (min-width: 640px) { .ac-insight-grid { grid-template-columns: repeat(2, 1fr); } }
    @media (min-width: 1024px) { .ac-insight-grid { grid-template-columns: repeat(3, 1fr); } }

    .ac-insight-card {
      position: relative; overflow: hidden;
      background: var(--color-surface); border: 1px solid var(--color-border);
      border-radius: 1rem; padding: 1.25rem;
      transition: transform 220ms cubic-bezier(0.34,1.56,0.64,1), box-shadow 220ms ease;
    }
    .ac-insight-card:hover { transform: translateY(-3px); box-shadow: 0 12px 30px rgba(0,0,0,0.1); }
    .ac-insight-dot { position: absolute; top: 14px; right: 14px; width: 7px; height: 7px; border-radius: 50%; pointer-events: none; }
    .ac-insight-icon { width: 2.5rem; height: 2.5rem; border-radius: 0.75rem; display: flex; align-items: center; justify-content: center; font-size: 1.125rem; flex-shrink: 0; }
    .ac-type-badge { font-size: 0.625rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; padding: 0.25rem 0.625rem; border-radius: 9999px; flex-shrink: 0; }
    .ac-insight-title { font-weight: 700; font-size: 0.9375rem; color: var(--color-text-primary); letter-spacing: -0.01em; margin-bottom: 0.375rem; line-height: 1.3; }
    .ac-insight-body { font-size: 0.8125rem; color: var(--color-text-muted); line-height: 1.6; margin-bottom: 0.875rem; }
    .ac-metric-box { border-radius: 0.75rem; padding: 0.75rem; margin-bottom: 0.75rem; }
    .ac-metric-change { font-size: 0.6875rem; font-weight: 600; padding: 0.125rem 0.375rem; border-radius: 0.375rem; }
    .ac-metric-val { font-family: 'JetBrains Mono', monospace; font-size: 1.375rem; font-weight: 800; letter-spacing: -0.04em; margin-top: 2px; }
    .ac-action-link { display: inline-flex; align-items: center; gap: 0.375rem; font-size: 0.75rem; font-weight: 600; text-decoration: none; transition: opacity 150ms; background: none; border: none; padding: 0; cursor: pointer; }
    .ac-action-link:hover { opacity: 0.75; }
    .ac-card-actions { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
    .ac-dismiss-btn { width: 1.5rem; height: 1.5rem; border-radius: 0.5rem; border: 1px solid var(--color-border); background: transparent; color: var(--color-text-muted); font-size: 0.7rem; line-height: 1; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.15s ease; }
    .ac-dismiss-btn:hover { border-color: #EF4444; color: #EF4444; background: rgba(239,68,68,0.08); }
    .ac-restore-btn { font-size: 0.72rem; font-weight: 600; color: var(--color-text-muted); background: var(--color-bg-secondary); border: 1px solid var(--color-border); border-radius: 9999px; padding: 0.25rem 0.75rem; cursor: pointer; transition: all 0.15s ease; }
    .ac-restore-btn:hover { border-color: #c026d3; color: #c026d3; }

    .ac-card { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 1rem; padding: 1.25rem 1.5rem; }
    .ac-card-head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem; }
    .ac-highlight-pills { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .ac-highlight-pill { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.875rem; border-radius: 9999px; font-size: 0.875rem; font-weight: 500; background: rgba(192,38,211,0.07); border: 1px solid rgba(192,38,211,0.18); color: var(--color-text-secondary); }
    .ac-hl-dot { color: #c026d3; font-size: 0.625rem; }

    .ac-two-col { display: grid; grid-template-columns: 1fr; gap: 1.25rem; }
    @media (min-width: 1024px) { .ac-two-col { grid-template-columns: 1fr 1fr; } }

    .ac-leak-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.875rem; border-radius: 0.75rem; background: rgba(239,68,68,0.04); border: 1px solid rgba(239,68,68,0.1); transition: background 150ms; margin-bottom: 0.75rem; }
    .ac-leak-row:last-child { margin-bottom: 0; }
    .ac-leak-row:hover { background: rgba(239,68,68,0.08); }
    .ac-leak-icon { width: 2rem; height: 2rem; border-radius: 0.5rem; background: rgba(239,68,68,0.12); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ac-leak-amount { font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 800; color: #EF4444; letter-spacing: -0.03em; flex-shrink: 0; }

    .ac-opp-row { padding: 0.875rem; border-radius: 0.75rem; background: rgba(16,185,129,0.05); border: 1px solid rgba(16,185,129,0.15); transition: background 150ms; margin-bottom: 0.75rem; }
    .ac-opp-row:last-child { margin-bottom: 0; }
    .ac-opp-row:hover { background: rgba(16,185,129,0.09); }
    .ac-opp-icon { width: 2rem; height: 2rem; border-radius: 0.5rem; background: rgba(16,185,129,0.12); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ac-opp-amount { font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 800; color: #10B981; letter-spacing: -0.03em; }

    .ac-forecast { position: relative; overflow: hidden; border-radius: 1rem; padding: 1.25rem; background: linear-gradient(135deg, rgba(99,102,241,0.06) 0%, rgba(139,92,246,0.06) 100%); border: 1px solid rgba(99,102,241,0.2); }
    .ac-forecast-glow { position: absolute; top: 0; right: 0; width: 8rem; height: 8rem; border-radius: 9999px; background: radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%); transform: translate(30%,-30%); pointer-events: none; }
    .ac-forecast-icon { width: 3rem; height: 3rem; border-radius: 1rem; background: rgba(99,102,241,0.12); border: 1px solid rgba(99,102,241,0.2); display: flex; align-items: center; justify-content: center; font-size: 1.5rem; flex-shrink: 0; }
    .ac-forecast-badge { font-size: 0.625rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; padding: 0.25rem 0.5rem; border-radius: 9999px; background: rgba(99,102,241,0.12); color: #6366F1; border: 1px solid rgba(99,102,241,0.25); }

    .ac-refresh-btn { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.625rem 1.5rem; border-radius: 0.875rem; border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-text-secondary); font-size: 0.8125rem; font-weight: 600; cursor: pointer; transition: all 200ms; }
    .ac-refresh-btn:hover { border-color: #c026d3; color: #c026d3; background: rgba(192,38,211,0.05); transform: translateY(-1px); }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Banner ── -->
      <app-banner-hero
        gradient="linear-gradient(135deg, #FF5C5C 0%, #c026d3 55%, #7c3aed 100%)"
        eyebrow="Intelligence"
        [hasCustomLeft]="true">
        <ng-container bannerLeft>
          @if (summary()) {
            <div style="display:flex;align-items:center;gap:0.75rem;margin-bottom:0.625rem;">
              <span style="font-size:1.75rem;display:inline-block;">👋</span>
              <span style="font-size:0.8rem;font-weight:600;color:rgba(255,255,255,0.75);letter-spacing:0.07em;text-transform:uppercase;">{{ summary()!.greeting }}</span>
            </div>
            <h1 class="ac-banner-title">{{ userName() }}!</h1>
            <p class="ac-banner-sub">{{ summary()!.headline }}</p>
          } @else {
            <h1 class="ac-banner-title">AI Copilot</h1>
            <p class="ac-banner-sub">Your personal finance assistant</p>
          }
        </ng-container>
        @if (summary()) {
          <ng-container bannerRight>
            <div style="display:flex;flex-direction:column;align-items:center;">
              <div class="ac-bot-badge">🤖</div>
              <div class="ac-bot-count">{{ insights().length }} insights</div>
            </div>
          </ng-container>
        }
      </app-banner-hero>

      @if (isLoading()) {
        <div class="rounded-2xl p-7 shimmer animate-pulse" style="min-height:100px;"></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:1rem;">
          @for (i of [1,2,3,4,5,6]; track i) { <app-skeleton variant="card" /> }
        </div>
        <div class="rounded-2xl p-6 shimmer animate-pulse" style="min-height:80px;"></div>
      } @else if (!summary()) {
        <div class="ac-card" style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4rem 2rem;text-align:center;">
          <div style="font-size:3rem;margin-bottom:1rem;">🤖</div>
          <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1.125rem;color:var(--color-text-primary);margin-bottom:0.5rem;">No Insights Yet</h3>
          <p style="font-size:0.875rem;color:var(--color-text-muted);max-width:320px;">Start tracking your expenses and income — the copilot will generate personalised insights once you have data.</p>
          <a routerLink="/expenses/new" class="btn btn-primary mt-6">Add First Expense</a>
        </div>
      } @else {

        <!-- ── Insight Cards ── -->
        @if (insights().length > 0 || dismissedCount() > 0) {
          <div>
            <div class="ac-section-row">
              <div class="ac-section-lbl">
                <div class="ac-dot"></div>
                <span class="ac-section-title">Smart Insights</span>
              </div>
              <div style="display:flex;align-items:center;gap:0.625rem;">
                @if (dismissedCount() > 0) {
                  <button type="button" class="ac-restore-btn" (click)="restoreDismissed()" ftTip="Bring back insights you dismissed">
                    Restore {{ dismissedCount() }} dismissed
                  </button>
                }
                <span class="badge badge-blue">{{ insights().length }} found</span>
              </div>
            </div>
            @if (insights().length === 0) {
              <div class="ac-card" style="text-align:center;padding:2rem;color:var(--color-text-muted);font-size:0.875rem;">
                You've dismissed every insight. Use “Restore” above to bring them back.
              </div>
            }
            <div class="ac-insight-grid">
              @for (insight of insights(); track insight.id) {
                <div class="ac-insight-card">
                  <div class="ac-insight-dot"
                    [ngStyle]="{ background: insight.accentColor, 'box-shadow': '0 0 0 3px ' + insight.accentColor + '2e, 0 0 10px ' + insight.accentColor + '99' }">
                  </div>
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:0.75rem;">
                    <div class="ac-insight-icon" [ngStyle]="{ background: insight.accentColor + '18' }">{{ insight.icon }}</div>
                    <span class="ac-type-badge"
                      [ngStyle]="{ background: insight.accentColor + '18', color: insight.accentColor, border: '1px solid ' + insight.accentColor + '30' }">
                      {{ insight.type }}
                    </span>
                  </div>
                  <div class="ac-insight-title">{{ insight.title }}</div>
                  <p class="ac-insight-body">{{ insight.body }}</p>
                  @if (insight.metric) {
                    <div class="ac-metric-box" [ngStyle]="{ background: insight.accentColor + '0d', border: '1px solid ' + insight.accentColor + '20' }">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
                        <span style="font-size:0.75rem;font-weight:600;color:var(--color-text-muted);">{{ insight.metric.label }}</span>
                        @if (insight.metric.change) {
                          <span class="ac-metric-change"
                            [ngStyle]="{ background: (insight.metric.changePositive ? '#10B981' : '#EF4444') + '15', color: insight.metric.changePositive ? '#10B981' : '#EF4444' }">
                            {{ insight.metric.change }}
                          </span>
                        }
                      </div>
                      <div class="ac-metric-val" [ngStyle]="{ color: insight.accentColor }">{{ insight.metric.value }}</div>
                    </div>
                  }
                  <div class="ac-card-actions">
                    <span>
                      @if (insight.drill) {
                        <button type="button" class="ac-action-link" [ngStyle]="{ color: insight.accentColor }" (click)="openInsightDrill(insight)">
                          View records
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                        </button>
                      } @else if (insight.actionLabel && insight.actionRoute) {
                        <a [routerLink]="insight.actionRoute" class="ac-action-link" [ngStyle]="{ color: insight.accentColor }">
                          {{ insight.actionLabel }}
                          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
                        </a>
                      }
                    </span>
                    <button type="button" class="ac-dismiss-btn" (click)="dismiss(insight)" ftTip="Dismiss this insight" aria-label="Dismiss insight">✕</button>
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Weekly Highlights ── -->
        @if (summary()!.weeklyHighlights.length > 0) {
          <div class="ac-card">
            <div class="ac-card-head">
              <span style="font-size:1.125rem;">📌</span>
              <div class="ac-section-lbl">
                <div class="ac-dot"></div>
                <span class="ac-section-title">Weekly Highlights</span>
              </div>
            </div>
            <div class="ac-highlight-pills">
              @for (highlight of summary()!.weeklyHighlights; track $index) {
                <div class="ac-highlight-pill">
                  <span class="ac-hl-dot">●</span>
                  {{ highlight }}
                </div>
              }
            </div>
          </div>
        }

        <!-- ── Spending Leaks + Savings ── -->
        <div class="ac-two-col">

          @if (summary()!.spendingLeaks.length > 0) {
            <div class="ac-card">
              <div class="ac-card-head">
                <span style="font-size:1.125rem;">🔥</span>
                <div>
                  <div class="ac-section-lbl">
                    <div class="ac-dot ac-dot-red"></div>
                    <span class="ac-section-title">Spending Leaks</span>
                  </div>
                  <p style="font-size:0.75rem;color:var(--color-text-muted);margin-top:2px;">Your biggest expense categories</p>
                </div>
              </div>
              @for (leak of summary()!.spendingLeaks; track $index) {
                <div class="ac-leak-row">
                  <div style="display:flex;align-items:center;gap:0.75rem;min-width:0;flex:1;">
                    <div class="ac-leak-icon">🔥</div>
                    <div style="min-width:0;">
                      <div style="font-size:0.875rem;font-weight:600;color:var(--color-text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">{{ leak.category }}</div>
                      <span style="font-size:0.625rem;font-weight:700;text-transform:uppercase;letter-spacing:0.07em;padding:0.125rem 0.375rem;border-radius:9999px;margin-top:2px;display:inline-block;"
                        [ngStyle]="{
                          background: leak.trend === 'Rising' ? 'rgba(239,68,68,0.12)' : leak.trend === 'Falling' ? 'rgba(16,185,129,0.12)' : 'rgba(100,116,139,0.12)',
                          color: leak.trend === 'Rising' ? '#EF4444' : leak.trend === 'Falling' ? '#10B981' : '#64748B'
                        }">
                        {{ leak.trend === 'Rising' ? '▲' : leak.trend === 'Falling' ? '▼' : '━' }} {{ leak.trend }}
                      </span>
                    </div>
                  </div>
                  <div class="ac-leak-amount">{{ leak.amount | currencyFormat }}</div>
                </div>
              }
            </div>
          }

          @if (summary()!.savingsOpportunities.length > 0) {
            <div class="ac-card">
              <div class="ac-card-head">
                <span style="font-size:1.125rem;">💡</span>
                <div>
                  <div class="ac-section-lbl">
                    <div class="ac-dot ac-dot-green"></div>
                    <span class="ac-section-title">Savings Opportunities</span>
                  </div>
                  <p style="font-size:0.75rem;color:var(--color-text-muted);margin-top:2px;">Potential monthly savings</p>
                </div>
              </div>
              @for (opp of summary()!.savingsOpportunities; track $index) {
                <div class="ac-opp-row">
                  <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.75rem;margin-bottom:0.5rem;">
                    <div class="ac-opp-icon">💡</div>
                    <div style="text-align:right;flex-shrink:0;">
                      <div class="ac-opp-amount">{{ opp.amount | currencyFormat }}</div>
                      <div style="font-size:0.65rem;font-weight:600;color:#10B981;text-transform:uppercase;letter-spacing:0.05em;">/month</div>
                    </div>
                  </div>
                  <div style="font-size:0.875rem;font-weight:600;color:var(--color-text-primary);margin-bottom:0.25rem;">{{ opp.title }}</div>
                  <div style="font-size:0.75rem;color:var(--color-text-muted);line-height:1.5;">{{ opp.description }}</div>
                </div>
              }
            </div>
          }
        </div>

        <!-- ── Forecast ── -->
        @if (summary()!.forecastMessage) {
          <div class="ac-forecast">
            <div class="ac-forecast-glow"></div>
            <div style="position:relative;display:flex;align-items:flex-start;gap:1rem;">
              <div class="ac-forecast-icon">🔮</div>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.5rem;">
                  <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);letter-spacing:-0.02em;">Month-End Forecast</h3>
                  <span class="ac-forecast-badge">AI Prediction</span>
                </div>
                <p style="font-size:0.875rem;color:var(--color-text-secondary);line-height:1.65;">{{ summary()!.forecastMessage }}</p>
              </div>
            </div>
          </div>
        }

        <!-- ── Refresh ── -->
        <div style="display:flex;justify-content:center;padding-bottom:1rem;">
          <button class="ac-refresh-btn" (click)="load()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg>
            Refresh Insights
          </button>
        </div>

      }
    </div>
  `,
})
export class AiCopilotComponent implements OnInit {
  private readonly copilot = inject(AiCopilotService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly userState = inject(UserStateService);
  private readonly drill = inject(DrillDownService);
  private readonly expenseService = inject(ExpenseService);

  readonly summary = signal<CopilotSummary | null>(null);
  readonly isLoading = signal(true);
  readonly dismissed = signal<Set<string>>(new Set());

  /** Insights the user hasn't dismissed — what the page actually shows. */
  readonly insights = computed<AiInsight[]>(() =>
    (this.summary()?.insights ?? []).filter(i => !this.dismissed().has(i.id))
  );
  readonly dismissedCount = computed(() =>
    (this.summary()?.insights ?? []).filter(i => this.dismissed().has(i.id)).length
  );

  userName(): string {
    return this.auth.currentUser()?.name?.split(' ')[0] ?? 'there';
  }

  ngOnInit(): void {
    // Restore previously dismissed insight ids (persisted, cross-device).
    this.userState.get<string[]>(DISMISSED_KEY).subscribe({
      next: (ids) => { if (ids?.length) this.dismissed.set(new Set(ids)); },
      error: () => { /* first run / offline */ },
    });
    this.load();
  }

  load(): void {
    this.isLoading.set(true);
    this.copilot.generateInsights().subscribe({
      next: data => {
        this.summary.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to generate insights. Please try again.');
      },
    });
  }

  // ── Dismiss / restore (persisted via the generic state store) ───────────────
  dismiss(insight: AiInsight): void {
    this.dismissed.update(s => { const n = new Set(s); n.add(insight.id); return n; });
    this.persistDismissed();
    this.toast.success('Insight dismissed');
  }

  restoreDismissed(): void {
    this.dismissed.set(new Set());
    this.persistDismissed();
    this.toast.success('Dismissed insights restored');
  }

  private persistDismissed(): void {
    this.userState.save(DISMISSED_KEY, [...this.dismissed()]).subscribe({ error: () => {} });
  }

  // ── Act: drill into the records behind an insight ───────────────────────────
  private expenseRow = (e: Expense): DrillRow => {
    const cat = getCategoryById(e.categoryId);
    return {
      _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
      subtitle: cat?.name ?? e.categoryId, glyph: cat?.icon ?? '📦', tone: '#FF5C5C',
    };
  };

  private fetchExpenses = (params: Record<string, string | number | boolean | undefined>) =>
    this.expenseService.list(params).pipe(
      map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary }))
    );

  private toneFor(insight: AiInsight): 'coral' | 'teal' | 'violet' | 'gold' | 'neutral' {
    switch (insight.type) {
      case 'alert': case 'anomaly': return 'coral';
      case 'achievement': return 'teal';
      case 'pattern': return 'violet';
      case 'forecast': return 'gold';
      default: return 'neutral';
    }
  }

  openInsightDrill(insight: AiInsight): void {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const end = now.toISOString();
    const categoryId = insight.drill?.categoryId;
    const cat = categoryId ? getCategoryById(categoryId) : null;
    this.drill.open({
      title: insight.title,
      subtitle: cat ? `${cat.name} · this month` : 'This month',
      tone: this.toneFor(insight),
      totalLabel: 'Total spent',
      hasPeriod: true,
      initialParams: categoryId
        ? { categoryId, startDate: start, endDate: end }
        : { startDate: start, endDate: end },
      sorts: TXN_SORTS,
      defaultSort: 'amount',
      fetch: this.fetchExpenses,
      fullView: { route: '/expenses', queryParams: categoryId ? { categoryId } : {} },
      emptyText: 'No matching expenses this month',
    });
  }
}

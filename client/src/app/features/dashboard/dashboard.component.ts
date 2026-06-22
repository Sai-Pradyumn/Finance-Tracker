import {
  Component, inject, signal, computed, OnInit, OnDestroy, AfterViewInit,
  ElementRef, ViewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgStyle, DecimalPipe } from '@angular/common';
import { map } from 'rxjs';
import { Chart, registerables } from 'chart.js';
import { AuthService } from '../../core/services/auth.service';
import { DashboardService } from './services/dashboard.service';
import { ToastService } from '../../core/services/toast.service';
import { ThemeService } from '../../core/services/theme.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { ExpenseService } from '../expenses/services/expense.service';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { DateFormatPipe } from '../../shared/pipes/date-format.pipe';
import {
  DashboardAnalytics, Expense,
  formatCurrency, getCategoryById,
} from '../../shared/types/index';
import { NetworthService, NetworthSummary } from '../networth/networth.service';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterLink, NgStyle, DecimalPipe,
    SkeletonComponent, EmptyStateComponent,
    CurrencyFormatPipe, DateFormatPipe,
  ],
  styles: [`
    /* ═══ BANNER LAYER SYSTEM ═══ */
    .banner-wrap {
      position: relative;
      border-radius: 1.5rem;
      z-index: 2;
    }
    .banner-bg {
      position: absolute;
      inset: 0;
      border-radius: 1.5rem;
      overflow: hidden;
      z-index: 0;
    }
    .banner-content {
      position: relative;
      z-index: 10;
      padding: 2rem 2.5rem;
    }

    /* ═══ DECORATIVE RINGS — flow beyond the banner boundary ═══ */
    .deco-ring {
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      transition: transform 0.9s cubic-bezier(0.34, 1.56, 0.64, 1),
                  border-color 0.6s ease,
                  opacity 0.6s ease;
    }
    /* Largest ring — anchored top-right, bleeds outside */
    .deco-ring-1 {
      width: 390px; height: 390px;
      top: -125px; right: -105px;
      border: 1.5px solid rgba(255, 255, 255, 0.15);
      z-index: 1;
      animation: decoFloatA 9s ease-in-out infinite;
    }
    /* Medium ring */
    .deco-ring-2 {
      width: 265px; height: 265px;
      top: -60px; right: -35px;
      border: 1.5px solid rgba(255, 255, 255, 0.09);
      z-index: 1;
      animation: decoFloatA 12s ease-in-out infinite 1.6s reverse;
    }
    /* Small inner ring */
    .deco-ring-3 {
      width: 168px; height: 168px;
      top: 12px; right: 48px;
      border: 1px solid rgba(255, 255, 255, 0.06);
      z-index: 1;
      animation: decoFloatB 8s ease-in-out infinite 0.8s;
    }
    /* Bottom-left ring — flows BELOW the banner into next section */
    .deco-ring-bl {
      width: 330px; height: 330px;
      bottom: -145px; left: -75px;
      border: 1.5px solid rgba(255, 71, 87, 0.14);
      z-index: 1;
      animation: decoFloatB 11s ease-in-out infinite 2.2s;
    }

    /* ═══ AMBIENT GLOW ORBS ═══ */
    .deco-glow {
      position: absolute;
      border-radius: 50%;
      pointer-events: none;
      transition: transform 0.7s ease, opacity 0.7s ease;
    }
    .deco-glow-score {
      width: 260px; height: 260px;
      top: -80px; left: -60px;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.07) 0%, transparent 65%);
      z-index: 1;
      animation: glowPulse 5s ease-in-out infinite;
    }
    .deco-glow-emoji {
      width: 190px; height: 190px;
      top: -35px; right: 55px;
      background: radial-gradient(circle, rgba(255, 220, 100, 0.1) 0%, transparent 65%);
      z-index: 1;
      animation: glowPulse 4.5s ease-in-out infinite 1.5s;
    }
    /* Extra center glow for premium depth */
    .deco-glow-center {
      width: 500px; height: 200px;
      top: 50%; left: 50%;
      transform: translate(-50%, -50%);
      background: radial-gradient(ellipse, rgba(255, 120, 80, 0.06) 0%, transparent 70%);
      z-index: 1;
      animation: glowPulse 7s ease-in-out infinite 0.5s;
    }

    /* ═══ BANNER HOVER — all decorative elements react ═══ */
    .banner-hovered .deco-ring-1 {
      transform: scale(1.11) rotate(13deg);
      border-color: rgba(255, 255, 255, 0.27);
    }
    .banner-hovered .deco-ring-2 {
      transform: scale(1.08) rotate(-11deg);
      border-color: rgba(255, 255, 255, 0.18);
    }
    .banner-hovered .deco-ring-3 {
      transform: scale(1.15) rotate(22deg);
      border-color: rgba(255, 255, 255, 0.13);
    }
    .banner-hovered .deco-ring-bl {
      transform: scale(1.06) translateY(-16px);
      border-color: rgba(255, 71, 87, 0.26);
    }
    .banner-hovered .deco-glow-score {
      transform: scale(1.4);
      opacity: 1;
    }
    .banner-hovered .deco-glow-emoji {
      transform: scale(1.45);
    }
    .banner-hovered .deco-glow-center {
      transform: translate(-50%, -50%) scale(1.2);
      opacity: 1;
    }

    /* ═══ INTERACTION-SPECIFIC RING MOVEMENTS (dashboard only) ═══ */

    /* Score hover — rings burst outward from score anchor */
    .banner-ia-score .deco-ring-1 { transform: translate(-28px,-22px) scale(1.16) rotate(18deg); border-color: rgba(255,255,255,0.32); }
    .banner-ia-score .deco-ring-2 { transform: translate(-18px,12px) scale(1.12) rotate(-18deg); }
    .banner-ia-score .deco-ring-3 { transform: translate(10px,-18px) scale(1.20) rotate(30deg); }
    .banner-ia-score .deco-ring-bl { transform: translate(35px,-55px) scale(1.14); border-color: rgba(255,71,87,0.42); }
    .banner-ia-score .deco-glow-score { transform: scale(1.85); opacity: 1; }
    .banner-ia-score .deco-glow-center { transform: translate(-50%,-50%) scale(1.35); opacity: 1; }

    /* Emoji hover — rings drift toward the right side */
    .banner-ia-emoji .deco-ring-3 { transform: translate(55px,-28px) scale(1.30) rotate(38deg); border-color: rgba(255,255,255,0.24); }
    .banner-ia-emoji .deco-ring-2 { transform: translate(28px,-15px) scale(1.14) rotate(-22deg); }
    .banner-ia-emoji .deco-ring-1 { transform: translate(18px,-8px) scale(1.08) rotate(8deg); }
    .banner-ia-emoji .deco-glow-emoji { transform: scale(1.90); opacity: 1; }

    /* KPI stat hover — rings drift left and settle */
    .banner-ia-kpi .deco-ring-2 { transform: translate(-32px,22px) scale(1.14) rotate(-20deg); }
    .banner-ia-kpi .deco-ring-1 { transform: translate(-14px,6px) scale(1.07) rotate(6deg); }
    .banner-ia-kpi .deco-ring-bl { transform: translate(28px,-35px) scale(1.10) rotate(-12deg); border-color: rgba(255,71,87,0.32); }

    /* Score dot hover — alternating expand/contract pulse */
    .banner-ia-dot .deco-ring-1 { transform: scale(1.24) rotate(16deg); border-color: rgba(255,255,255,0.35); }
    .banner-ia-dot .deco-ring-2 { transform: scale(0.85) rotate(-25deg); border-color: rgba(255,255,255,0.05); }
    .banner-ia-dot .deco-ring-3 { transform: scale(1.38) rotate(32deg); }
    .banner-ia-dot .deco-ring-bl { transform: scale(0.90) translate(18px,-22px); }

    /* CTA hover — bottom-left ring rises dramatically */
    .banner-ia-cta .deco-ring-bl { transform: translate(12px,-70px) scale(1.18) rotate(-18deg); border-color: rgba(255,71,87,0.48); }
    .banner-ia-cta .deco-ring-1 { transform: translate(-8px,12px) scale(1.06) rotate(5deg); }
    .banner-ia-cta .deco-glow-center { transform: translate(-50%,-50%) scale(1.15); opacity: 0.8; }

    /* ═══ BANNER CONTENT MICRO-INTERACTIONS ═══ */
    .score-num {
      display: inline-block;
      transition: transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1), filter 0.35s ease;
      cursor: default;
    }
    .score-num:hover {
      transform: scale(1.05);
      filter: drop-shadow(0 0 28px rgba(255, 255, 255, 0.45));
    }
    .kpi-stat {
      padding: 0.375rem 0.625rem;
      border-radius: 0.5rem;
      transition: background 0.2s ease;
      cursor: default;
    }
    .kpi-stat:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    .score-emoji {
      display: inline-block;
      transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1), filter 0.3s ease;
      cursor: default;
    }
    .score-emoji:hover {
      transform: scale(1.2) rotate(-10deg);
      filter: drop-shadow(0 8px 20px rgba(0, 0, 0, 0.35));
    }
    .score-dot {
      cursor: default;
      transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .score-dot:hover {
      transform: scale(1.9);
    }
    .banner-cta-pill {
      transition: background 0.2s ease, transform 0.2s ease !important;
    }
    .banner-cta-pill:hover {
      transform: translateY(-2px) !important;
    }

    /* ═══ ALL CARDS — lift on hover ═══ */
    .dash-card-lift {
      transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
                  box-shadow 0.25s ease,
                  border-color 0.25s ease !important;
    }
    .dash-card-lift:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.22);
      border-color: rgba(255, 92, 92, 0.2) !important;
    }

    /* Net Worth card — green hover override */
    .dash-card-green:hover {
      border-color: rgba(16, 185, 129, 0.28) !important;
      box-shadow: 0 12px 40px rgba(16, 185, 129, 0.12) !important;
    }

    /* ═══ TRANSACTION ROWS ═══ */
    .txn-row {
      border-radius: 0.5rem;
      margin: 0 -0.75rem;
      padding: 0.75rem 0.75rem !important;
      transition: background 0.15s ease, transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
      cursor: pointer;
    }
    .txn-row:hover {
      background: var(--color-surface-raised);
      transform: translateX(5px);
    }

    /* ═══ TIMELINE ITEMS ═══ */
    .timeline-item {
      border-radius: 0.5rem;
      margin: 0 -0.5rem;
      padding: 0.375rem 0.5rem !important;
      transition: background 0.15s ease;
    }
    .timeline-item:hover {
      background: var(--color-surface-raised);
    }
    .timeline-dot {
      transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
    }
    .timeline-item:hover .timeline-dot {
      transform: scale(1.8) !important;
    }

    /* ═══ FINANCIAL PULSE METRICS ═══ */
    .dash-metric {
      transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
                  box-shadow 0.25s ease !important;
      cursor: default;
    }
    .dash-metric:hover {
      transform: translateY(-3px) scale(1.025);
    }
    .dash-metric-teal:hover {
      box-shadow: 0 8px 28px rgba(0, 212, 170, 0.28) !important;
    }
    .dash-metric-neutral:hover {
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2) !important;
    }

    /* ═══ BUDGET ROWS ═══ */
    .budget-row {
      border-radius: 0.5rem;
      margin: 0 -0.5rem;
      padding: 0.5rem !important;
      transition: background 0.15s ease;
      cursor: default;
    }
    .budget-row:hover {
      background: var(--color-surface-raised);
    }
    .budget-track {
      transition: height 0.2s ease;
      background: var(--color-border);
      border-radius: 999px;
      overflow: hidden;
    }
    .budget-row:hover .budget-track {
      height: 6px;
    }

    /* ═══ SUBSCRIPTION ROWS ═══ */
    .sub-row {
      border-radius: 0.5rem;
      margin: 0 -0.5rem;
      padding: 0.625rem 0.5rem !important;
      transition: background 0.15s ease, padding-left 0.15s ease;
      cursor: default;
    }
    .sub-row:hover {
      background: var(--color-surface-raised);
      padding-left: 0.875rem !important;
    }

    /* ═══ QUICK LINK PILLS ═══ */
    .quick-pill {
      transition: all 0.22s cubic-bezier(0.34, 1.56, 0.64, 1) !important;
    }
    .quick-pill:hover {
      transform: translateY(-3px) scale(1.06) !important;
      box-shadow: 0 6px 18px rgba(255, 92, 92, 0.22) !important;
      border-color: rgba(255, 92, 92, 0.5) !important;
      color: var(--color-text-primary) !important;
    }

    /* ═══ AI COPILOT CARD ═══ */
    .copilot-card {
      transition: transform 0.25s ease, box-shadow 0.25s ease,
                  border-color 0.25s ease !important;
    }
    .copilot-card:hover {
      transform: translateY(-3px);
      box-shadow: 0 12px 40px rgba(168, 85, 247, 0.14) !important;
      border-color: rgba(168, 85, 247, 0.22) !important;
    }
    .copilot-icon {
      transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .copilot-card:hover .copilot-icon {
      transform: scale(1.1) rotate(-8deg);
    }

    /* ═══ CATEGORY LEGEND ROWS ═══ */
    .cat-row {
      transition: background 0.15s ease;
      border-radius: 0.375rem;
      padding: 0.25rem;
      cursor: default;
    }
    .cat-row:hover {
      background: var(--color-surface-raised);
    }
    .cat-dot {
      transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    .cat-row:hover .cat-dot {
      transform: scale(1.5);
    }

    /* ═══ KEYFRAME ANIMATIONS ═══ */
    @keyframes decoFloatA {
      0%, 100% { transform: translate(0, 0) rotate(0deg); }
      33%       { transform: translate(7px, -12px) rotate(5deg); }
      66%       { transform: translate(-5px, 7px) rotate(-4deg); }
    }
    @keyframes decoFloatB {
      0%, 100% { transform: translate(0, 0) scale(1); }
      50%       { transform: translate(9px, 9px) scale(1.025); }
    }
    @keyframes glowPulse {
      0%, 100% { opacity: 0.65; transform: scale(1); }
      50%       { opacity: 1;    transform: scale(1.1); }
    }
  `],
  template: `
<div class="stagger" style="margin: -1.5rem; padding: 1.5rem; min-height: calc(100vh + 3rem);
            background: var(--color-bg); display: flex; flex-direction: column; gap: 1rem;">

  <!-- ═══════════════════════════════════════════════════════
       1. HERO BANNER — Financial Health Score
          Floating decorative rings flow beyond the card edge
       ═══════════════════════════════════════════════════════ -->
  <div class="banner-wrap"
       [class.banner-hovered]="bannerHovered()"
       [class.banner-ia-score]="bannerInteraction() === 'score'"
       [class.banner-ia-emoji]="bannerInteraction() === 'emoji'"
       [class.banner-ia-kpi]="bannerInteraction() === 'kpi'"
       [class.banner-ia-dot]="bannerInteraction() === 'dot'"
       [class.banner-ia-cta]="bannerInteraction() === 'cta'"
       (mouseenter)="bannerHovered.set(true)"
       (mouseleave)="bannerHovered.set(false); bannerInteraction.set(null)">

    <!-- Clipped background gradient (overflow:hidden scoped here, not the wrapper) -->
    <div class="banner-bg">
      <div style="position: absolute; inset: 0;
                  background: linear-gradient(135deg, #FF6B6B 0%, #FF4757 55%, #E84545 100%);"></div>
      <div style="position: absolute; inset: 0;
                  background: radial-gradient(ellipse at 28% 28%, rgba(255,255,255,0.12) 0%, transparent 55%);"></div>
      <div style="position: absolute; inset: 0;
                  background-image: radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px);
                  background-size: 24px 24px;"></div>
    </div>

    <!-- Decorative rings — positioned on wrapper so they overflow the card -->
    <div class="deco-ring deco-ring-1"></div>
    <div class="deco-ring deco-ring-2"></div>
    <div class="deco-ring deco-ring-3"></div>
    <div class="deco-ring deco-ring-bl"></div>

    <!-- Ambient glow orbs -->
    <div class="deco-glow deco-glow-score"></div>
    <div class="deco-glow deco-glow-emoji"></div>
    <div class="deco-glow deco-glow-center"></div>

    <!-- Content layer -->
    <div class="banner-content">
      <div class="flex items-start justify-between gap-6 flex-wrap">

        <!-- LEFT — Score + secondary KPIs -->
        <div class="flex-1" style="min-width: 240px;">
          <div style="font-size: 0.6875rem; font-weight: 700; color: rgba(255,255,255,0.65);
                      text-transform: uppercase; letter-spacing: 0.18em; margin-bottom: 0.75rem;">
            Financial Health Score
          </div>

          <!-- Main score number with hover pop -->
          <div class="flex items-end gap-3" style="margin-bottom: 1rem;">
            @if (isLoading()) {
              <div class="shimmer" style="width: 9rem; height: 6.5rem; border-radius: 0.5rem;"></div>
            } @else {
              <span class="score-num"
                style="font-family: 'Syne', sans-serif; font-weight: 900;
                       font-size: clamp(4.5rem, 9vw, 7.5rem); line-height: 0.9;
                       letter-spacing: -0.06em; color: #fff;"
                (mouseenter)="bannerInteraction.set('score')"
                (mouseleave)="bannerInteraction.set(null)">
                {{ analytics()?.financialScore ?? '--' }}
              </span>
              <div style="display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.875rem;">
                <span style="font-size: 1.375rem; font-weight: 600; color: rgba(255,255,255,0.5);">/100</span>
                <span style="display: inline-flex; align-items: center; padding: 0.2rem 0.875rem;
                             background: rgba(255,255,255,0.22); border-radius: 2rem;
                             font-size: 0.875rem; font-weight: 600; color: #fff; letter-spacing: 0.02em;">
                  {{ scoreGrade() }}
                </span>
              </div>
            }
          </div>

          <!-- 10 score dots — each hoverable -->
          @if (!isLoading() && analytics()) {
            <div class="flex items-center gap-1.5" style="margin-bottom: 1.375rem;">
              @for (seg of scoreSegments(); track seg.val) {
                <div class="score-dot"
                  style="width: 1.125rem; height: 1.125rem; border-radius: 50%;"
                  [style.background]="seg.active ? 'var(--dash-score-dot-on)' : 'var(--dash-score-dot-off)'"
                  (mouseenter)="bannerInteraction.set('dot')"
                  (mouseleave)="bannerInteraction.set(null)"></div>
              }
            </div>

            <!-- Secondary KPI chips — highlight on hover -->
            <div class="flex items-center gap-2 flex-wrap">
              <div class="kpi-stat" (mouseenter)="bannerInteraction.set('kpi')" (mouseleave)="bannerInteraction.set(null)">
                <div style="font-size: 0.55rem; font-weight: 700; color: rgba(255,255,255,0.5);
                            text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.2rem;">
                  Income
                </div>
                <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.0625rem;
                            font-weight: 800; color: #fff; letter-spacing: -0.03em;">
                  {{ (analytics()?.monthlyIncome ?? 0) | currencyFormat }}
                </div>
              </div>
              <div style="width: 1px; height: 2rem; background: rgba(255,255,255,0.2);"></div>
              <div class="kpi-stat" (mouseenter)="bannerInteraction.set('kpi')" (mouseleave)="bannerInteraction.set(null)">
                <div style="font-size: 0.55rem; font-weight: 700; color: rgba(255,255,255,0.5);
                            text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.2rem;">
                  Expenses
                </div>
                <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.0625rem;
                            font-weight: 800; color: #fff; letter-spacing: -0.03em;">
                  {{ (analytics()?.monthlyExpenses ?? 0) | currencyFormat }}
                </div>
              </div>
              <div style="width: 1px; height: 2rem; background: rgba(255,255,255,0.2);"></div>
              <div class="kpi-stat" (mouseenter)="bannerInteraction.set('kpi')" (mouseleave)="bannerInteraction.set(null)">
                <div style="font-size: 0.55rem; font-weight: 700; color: rgba(255,255,255,0.5);
                            text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.2rem;">
                  Net Saved
                </div>
                <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.0625rem;
                            font-weight: 800; letter-spacing: -0.03em;"
                  [style.color]="netThisMonth() >= 0 ? '#a7f3d0' : '#fca5a5'">
                  {{ netThisMonth() >= 0 ? '+' : '' }}{{ netThisMonth() | currencyFormat }}
                </div>
              </div>
            </div>
          }
        </div>

        <!-- RIGHT — Emoji + state pill + CTA -->
        <div class="flex flex-col items-end gap-3 flex-shrink-0">
          @if (!isLoading()) {
            <div class="score-emoji"
              style="font-size: 4rem; line-height: 1;
                     filter: drop-shadow(0 4px 12px rgba(0,0,0,0.25));"
              (mouseenter)="bannerInteraction.set('emoji')"
              (mouseleave)="bannerInteraction.set(null)">
              {{ scoreEmoji() }}
            </div>
            @if (analytics()) {
              <a routerLink="/pulse" class="banner-cta-pill no-underline flex items-center gap-2"
                style="padding: 0.4375rem 1rem; background: rgba(255,255,255,0.16);
                       backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,0.24);
                       border-radius: 2rem; font-size: 0.8125rem; font-weight: 600;
                       color: #fff; white-space: nowrap;"
                (mouseenter)="bannerInteraction.set('cta')" (mouseleave)="bannerInteraction.set(null)">
                <span class="animate-pulse"
                  style="width: 6px; height: 6px; border-radius: 50%; background: #fff; flex-shrink: 0;"></span>
                {{ financialStateLabel() }}
              </a>
              <a routerLink="/expenses/new" class="banner-cta-pill no-underline flex items-center gap-1.5"
                style="padding: 0.4375rem 1rem; background: rgba(255,255,255,0.1);
                       border: 1px solid rgba(255,255,255,0.2); border-radius: 2rem;
                       font-size: 0.8125rem; font-weight: 700; color: rgba(255,255,255,0.88);
                       white-space: nowrap;"
                (mouseenter)="bannerInteraction.set('cta')" (mouseleave)="bannerInteraction.set(null)">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2.5" stroke-linecap="round">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Add Expense
              </a>
            }
          }
        </div>

      </div>
    </div>
  </div>

  <!-- ═══════════════════════════════════════════════════════
       QUICK NAV PILLS
       ═══════════════════════════════════════════════════════ -->
  @if (!isLoading()) {
    <div style="overflow-x: auto;" class="no-scrollbar">
      <div class="flex items-center gap-2" style="min-width: max-content;">
        @for (link of quickLinks; track link.route) {
          <a [routerLink]="link.route" class="quick-pill no-underline"
            style="padding: 0.375rem 0.875rem; background: var(--color-surface);
                   border: 1px solid var(--color-border); border-radius: 2rem;
                   font-size: 0.8125rem; font-weight: 600; color: var(--color-text-secondary);
                   white-space: nowrap; display: inline-flex; align-items: center; gap: 0.375rem;">
            <span style="font-size: 0.875rem;">{{ link.icon }}</span>{{ link.label }}
          </a>
        }
      </div>
    </div>
  }

  <!-- ═══════════════════════════════════════════════════════
       2. CHARTS — Spending by Category + Monthly Trend
       ═══════════════════════════════════════════════════════ -->
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

    <!-- Spending by Category -->
    <div class="ft-card dash-card-lift">
      <div class="ft-section-head">
        <div>
          <div class="ft-section-title">Spending by Category</div>
          <div class="ft-section-sub">Where your money went this month</div>
        </div>
        <span style="font-size: 0.6875rem; padding: 3px 10px; border: 1px solid rgba(255,92,92,0.3);
                     color: #FF5C5C; border-radius: 2rem; font-weight: 600; flex-shrink: 0;">
          This month
        </span>
      </div>
      @if (isLoading()) {
        <div class="flex items-center justify-center h-48"><app-skeleton variant="circle" /></div>
      } @else if ((analytics()?.topCategories?.length ?? 0) === 0) {
        <app-empty-state icon="🍩" title="No spending data" description="Add expenses to see your category breakdown" />
      } @else {
        <div class="flex flex-col items-center">
          <div class="w-full max-w-[190px]"><canvas #categoryChart height="190"></canvas></div>
          <div class="grid grid-cols-2 gap-x-4 gap-y-1 mt-4 w-full">
            @for (cat of analytics()?.topCategories?.slice(0, 6); track cat.categoryId) {
              <div class="cat-row flex items-center gap-2" style="cursor:pointer;"
                   (click)="openCategoryDrill(cat.categoryId, cat.categoryName)" title="View transactions">
                <div class="cat-dot" style="width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0;"
                  [ngStyle]="{ background: getCategoryColor(cat.categoryId) }"></div>
                <span style="font-size: 0.75rem; color: var(--color-text-secondary);
                             overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1;">
                  {{ cat.categoryName }}
                </span>
                <span style="font-family: 'JetBrains Mono'; font-size: 0.75rem; font-weight: 700;
                             color: var(--color-text-primary); flex-shrink: 0;">
                  {{ cat.percentage | number:'1.0-0' }}%
                </span>
              </div>
            }
          </div>
        </div>
      }
    </div>

    <!-- Monthly Spending Trend -->
    <div class="ft-card dash-card-lift">
      <div class="ft-section-head">
        <div>
          <div class="ft-section-title">Monthly Spending Trend</div>
          <div class="ft-section-sub">Your expense pattern over time</div>
        </div>
        <span style="font-size: 0.6875rem; padding: 3px 10px; border: 1px solid rgba(255,92,92,0.3);
                     color: #FF5C5C; border-radius: 2rem; font-weight: 600; flex-shrink: 0;">
          Last 6 months
        </span>
      </div>
      @if (isLoading()) { <app-skeleton variant="chart" /> }
      @else { <canvas #trendsChart height="220"></canvas> }
    </div>

  </div>

  <!-- ═══════════════════════════════════════════════════════
       3. RECENT TRANSACTIONS + BUDGET STATUS
       ═══════════════════════════════════════════════════════ -->
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

    <!-- Recent Transactions -->
    <div class="ft-card dash-card-lift">
      <div class="ft-section-head">
        <div>
          <div class="ft-section-title">Recent Transactions</div>
          <div class="ft-section-sub">Your latest financial activity</div>
        </div>
        <a routerLink="/expenses" class="ft-section-link ft-link-teal">View all →</a>
      </div>
      @if (isLoading()) { <app-skeleton variant="table" /> }
      @else if ((analytics()?.recentTransactions?.length ?? 0) === 0) {
        <app-empty-state icon="📝" title="No transactions yet" description="Start tracking your expenses" />
      } @else {
        @for (txn of analytics()?.recentTransactions; track txn.id) {
          <div class="txn-row flex items-center gap-3">
            <div class="w-2.5 h-2.5 rounded-full flex-shrink-0 mt-0.5"
              [style.background]="txn.type === 'income' ? '#10B981' : '#FF4757'"></div>
            <div style="font-size: 1.0625rem; flex-shrink: 0; line-height: 1;">
              {{ getCategoryIcon(txn.categoryId) }}
            </div>
            <div class="flex-1 min-w-0">
              <div style="font-size: 0.9375rem; font-weight: 500; color: var(--color-text-primary);
                          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                {{ txn.title }}
              </div>
              <div style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 1px;">
                {{ txn.transactionDate | dateFormat:'short' }}
              </div>
            </div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 0.9375rem;
                        font-weight: 700; flex-shrink: 0; letter-spacing: -0.025em;"
              [class.text-money-positive]="txn.type === 'income'"
              [class.text-money-negative]="txn.type !== 'income'">
              {{ txn.type === 'income' ? '+' : '−' }}{{ txn.amount | currencyFormat }}
            </div>
          </div>
        }
      }
    </div>

    <!-- Budget Status with animated progress bars -->
    <div class="ft-card dash-card-lift">
      <div class="ft-section-head">
        <div>
          <div class="ft-section-title">Budget Status</div>
          <div class="ft-section-sub">How your spending compares to budget</div>
        </div>
        <a routerLink="/budgets" class="ft-section-link ft-link-coral">Manage →</a>
      </div>
      @if (isLoading()) { <app-skeleton variant="text" [lines]="5" /> }
      @else if ((analytics()?.budgetUtilization?.length ?? 0) === 0) {
        <app-empty-state icon="🎯" title="No budgets set" description="Create budgets to track your spending" />
      } @else {
        @for (budget of analytics()?.budgetUtilization?.slice(0, 5); track budget.categoryId) {
          <div class="budget-row" style="margin-bottom: 1.125rem; cursor:pointer;"
               (click)="openCategoryDrill(budget.categoryId, budget.categoryName)" title="View transactions">
            <div class="flex items-center justify-between" style="margin-bottom: 0.4rem;">
              <span style="font-size: 0.875rem; font-weight: 500; color: var(--color-text-secondary);
                           overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1;
                           margin-right: 0.5rem;">
                {{ budget.categoryName }}
              </span>
              <div class="flex items-center gap-1.5 flex-shrink-0">
                <span style="font-family: 'JetBrains Mono'; font-size: 0.8125rem; font-weight: 700;"
                  [style.color]="budget.isOverBudget ? '#EF4444' : 'var(--color-text-primary)'">
                  {{ budget.spentAmount | currencyFormat }}
                </span>
                <span style="font-size: 0.75rem; color: var(--color-text-muted);">
                  / {{ budget.budgetAmount | currencyFormat }}
                </span>
              </div>
            </div>
            <!-- Animated track — expands in height on hover via .budget-row:hover .budget-track -->
            <div class="budget-track" style="height: 4px;">
              <div style="height: 100%; border-radius: 999px;
                          transition: width 0.7s cubic-bezier(0.4, 0, 0.2, 1);"
                [style.width]="clampPct(budget.percentage) + '%'"
                [style.background]="budget.isOverBudget ? '#EF4444' : budget.percentage > 80 ? '#F59E0B' : '#10B981'"></div>
            </div>
          </div>
        }
      }
    </div>

  </div>

  <!-- ═══════════════════════════════════════════════════════
       4. AI FINANCIAL COPILOT — full-width
       ═══════════════════════════════════════════════════════ -->
  <div class="ft-card copilot-card" style="position: relative; overflow: hidden;">
    <!-- Ambient violet glow -->
    <div class="absolute pointer-events-none"
      style="top: -50px; right: 8%; width: 220px; height: 180px;
             background: radial-gradient(circle, rgba(168,85,247,0.12), transparent 70%);"></div>
    <div class="absolute pointer-events-none"
      style="bottom: -30px; left: 10%; width: 180px; height: 150px;
             background: radial-gradient(circle, rgba(255,107,157,0.08), transparent 70%);"></div>

    <div class="flex items-center gap-5 flex-wrap">
      <div class="copilot-icon"
        style="width: 3.5rem; height: 3.5rem; border-radius: 0.875rem; flex-shrink: 0;
               background: linear-gradient(135deg, #0D4A4A 0%, #134E4A 100%);
               display: flex; align-items: center; justify-content: center; font-size: 1.75rem;">
        🤖
      </div>
      <div class="flex-1" style="min-width: 200px;">
        <h3 style="font-size: 1.0625rem; font-weight: 600; color: var(--color-text-primary); margin-bottom: 0.2rem;">
          AI Financial Copilot
        </h3>
        <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-bottom: 0.625rem;">
          Get personalized insights, spending analysis &amp; savings recommendations — powered by Claude.
        </p>
        @if (!isLoading() && analytics()) {
          <div class="flex items-center gap-2 flex-wrap">
            @if ((analytics()?.remainingBudget ?? 0) < 0) {
              <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.75rem;
                           font-weight: 600; padding: 3px 10px;
                           background: rgba(239,68,68,0.1); color: #EF4444; border-radius: 2rem;">
                ● Budget exceeded
              </span>
            }
            @if ((analytics()?.savingsRate ?? 0) < 10) {
              <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.75rem;
                           font-weight: 600; padding: 3px 10px;
                           background: rgba(245,158,11,0.1); color: #F59E0B; border-radius: 2rem;">
                ● Low savings rate
              </span>
            }
            @if ((analytics()?.financialScore ?? 0) > 75) {
              <span style="display: inline-flex; align-items: center; gap: 4px; font-size: 0.75rem;
                           font-weight: 600; padding: 3px 10px;
                           background: rgba(16,185,129,0.1); color: #10B981; border-radius: 2rem;">
                ● Strong financial health
              </span>
            }
            <span style="display: inline-flex; align-items: center; font-size: 0.75rem; font-weight: 600;
                         padding: 3px 10px; border: 1px solid rgba(255,184,0,0.35);
                         color: #FFB800; border-radius: 2rem;">
              Score: {{ analytics()?.financialScore ?? 0 }}/100
            </span>
          </div>
        }
      </div>
      <a routerLink="/ai-copilot" class="no-underline flex-shrink-0"
        style="padding: 0.625rem 1.5rem;
               background: linear-gradient(135deg, #FF6B9D 0%, #A855F7 100%);
               border-radius: 2rem; font-size: 0.875rem; font-weight: 700; color: #fff;
               box-shadow: 0 4px 20px rgba(168,85,247,0.35);
               transition: all 0.3s cubic-bezier(0.34,1.56,0.64,1); white-space: nowrap;"
        onmouseenter="this.style.transform='scale(1.06) translateY(-2px)'; this.style.boxShadow='0 10px 30px rgba(168,85,247,0.55)'"
        onmouseleave="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 20px rgba(168,85,247,0.35)'">
        View Insights →
      </a>
    </div>
  </div>

  <!-- ═══════════════════════════════════════════════════════
       5. ACTIVITY TIMELINE + FINANCIAL PULSE
       ═══════════════════════════════════════════════════════ -->
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

    <!-- Activity Timeline -->
    <div class="ft-card dash-card-lift">
      <div class="ft-section-head">
        <div>
          <div class="ft-section-title">Activity Timeline</div>
          <div class="ft-section-sub">Your financial story today</div>
        </div>
        <a routerLink="/activity" class="ft-section-link ft-link-teal">View all →</a>
      </div>
      @if (isLoading()) { <app-skeleton variant="text" [lines]="4" /> }
      @else if ((analytics()?.recentTransactions?.length ?? 0) === 0) {
        <app-empty-state icon="⚡" title="No activity yet" description="Transactions will appear here" />
      } @else {
        @for (txn of analytics()?.recentTransactions?.slice(0, 6); track txn.id) {
          <div class="timeline-item flex items-start gap-3 relative" style="padding-bottom: 0.875rem;">
            <!-- Vertical timeline line -->
            <div class="absolute w-px"
              style="top: 0.625rem; bottom: 0; left: calc(0.5rem + 4.5px);
                     background: var(--color-border);"></div>
            <!-- Animated dot -->
            <div class="timeline-dot w-2.5 h-2.5 rounded-full flex-shrink-0 relative z-10"
              style="margin-top: 3px; border: 2px solid var(--color-surface);"
              [style.background]="txn.type === 'income' ? '#10B981' : '#FF4757'"></div>
            <div class="flex-1 min-w-0">
              <div style="font-size: 0.9375rem; font-weight: 500; color: var(--color-text-primary);
                          overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                {{ txn.title }}
              </div>
              <div class="flex items-center justify-between" style="margin-top: 1px;">
                <span style="font-size: 0.75rem; color: var(--color-text-muted);">
                  {{ txn.transactionDate | dateFormat:'short' }}
                </span>
                <span style="font-family: 'JetBrains Mono'; font-size: 0.875rem; font-weight: 700;
                             letter-spacing: -0.025em;"
                  [style.color]="txn.type === 'income' ? '#10B981' : '#FF4757'">
                  {{ txn.type === 'income' ? '+' : '−' }}{{ txn.amount | currencyFormat }}
                </span>
              </div>
            </div>
          </div>
        }
      }
    </div>

    <!-- Financial Pulse — 2×2 metrics grid, each lifts on hover -->
    <div class="ft-card dash-card-lift">
      <div class="ft-section-head">
        <div>
          <div class="ft-section-title">Financial Pulse</div>
          <div class="ft-section-sub">Key metrics at a glance</div>
        </div>
        <a routerLink="/analytics" class="ft-section-link ft-link-coral">Full report →</a>
      </div>
      @if (isLoading()) { <app-skeleton variant="text" [lines]="4" /> }
      @else if (analytics()) {
        <div class="grid grid-cols-2 gap-3">

          <div class="dash-metric dash-metric-teal"
            style="background: linear-gradient(135deg, #0D4A4A 0%, #134E4A 100%);
                   border-radius: 0.75rem; padding: 1.125rem;">
            <div style="font-size: 0.55rem; font-weight: 700; color: rgba(0,212,170,0.6);
                        text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.4rem;">
              Savings Rate
            </div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 2.25rem; font-weight: 900;
                        color: #00D4AA; line-height: 1; letter-spacing: -0.045em;">
              {{ (analytics()?.savingsRate ?? 0) | number:'1.0-0' }}%
            </div>
          </div>

          <div class="dash-metric dash-metric-neutral"
            style="background: var(--color-surface-raised); border-radius: 0.75rem;
                   padding: 1.125rem; border: 1px solid var(--color-border);">
            <div style="font-size: 0.55rem; font-weight: 700; color: var(--color-text-muted);
                        text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.4rem;">
              Budget Used
            </div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 2.25rem; font-weight: 900;
                        line-height: 1; letter-spacing: -0.045em;"
              [style.color]="budgetUsagePercent() > 90 ? '#EF4444' : budgetUsagePercent() > 70 ? '#F59E0B' : 'var(--color-text-primary)'">
              {{ budgetUsagePercent() | number:'1.0-0' }}%
            </div>
          </div>

          <div class="dash-metric dash-metric-neutral"
            style="background: var(--color-surface-raised); border-radius: 0.75rem;
                   padding: 1.125rem; border: 1px solid var(--color-border);">
            <div style="font-size: 0.55rem; font-weight: 700; color: var(--color-text-muted);
                        text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.4rem;">
              Net This Month
            </div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.875rem; font-weight: 900;
                        line-height: 1; letter-spacing: -0.04em;"
              [style.color]="netThisMonth() >= 0 ? '#10B981' : '#EF4444'">
              {{ netThisMonth() >= 0 ? '+' : '' }}{{ netThisMonth() | currencyFormat }}
            </div>
          </div>

          <div class="dash-metric dash-metric-neutral"
            style="background: var(--color-surface-raised); border-radius: 0.75rem;
                   padding: 1.125rem; border: 1px solid var(--color-border);">
            <div style="font-size: 0.55rem; font-weight: 700; color: var(--color-text-muted);
                        text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.4rem;">
              Avg Daily Spend
            </div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 1.875rem; font-weight: 900;
                        line-height: 1; letter-spacing: -0.04em; color: var(--color-text-primary);">
              {{ avgDailySpend() | currencyFormat }}
            </div>
          </div>

        </div>
      }
    </div>

  </div>

  <!-- ═══════════════════════════════════════════════════════
       6. UPCOMING RENEWALS + NET WORTH
       ═══════════════════════════════════════════════════════ -->
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">

    <!-- Upcoming Renewals -->
    <div class="ft-card dash-card-lift">
      <div class="ft-section-head">
        <div>
          <div class="ft-section-title">Upcoming Renewals</div>
          <div class="ft-section-sub">Subscriptions due soon</div>
        </div>
        <a routerLink="/subscriptions" class="ft-section-link ft-link-teal">View all →</a>
      </div>
      @if (isLoading()) { <app-skeleton variant="text" [lines]="3" /> }
      @else if ((analytics()?.upcomingSubscriptions?.length ?? 0) === 0) {
        <div class="flex flex-col items-center justify-center" style="padding: 2rem 0;">
          <div style="width: 3.5rem; height: 3.5rem; border-radius: 0.875rem; margin-bottom: 1rem;
                      background: linear-gradient(135deg, #0D4A4A 0%, #134E4A 100%);
                      display: flex; align-items: center; justify-content: center; font-size: 1.75rem;">
            🔄
          </div>
          <div style="font-size: 0.9375rem; font-weight: 600; color: var(--color-text-primary);">
            No upcoming renewals
          </div>
          <div style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem; text-align: center;">
            You're all clear for now
          </div>
        </div>
      } @else {
        @for (sub of analytics()?.upcomingSubscriptions?.slice(0, 5); track sub.id) {
          <div class="sub-row flex items-center justify-between">
            <div>
              <div style="font-size: 0.9375rem; font-weight: 500; color: var(--color-text-primary);">
                {{ sub.name }}
              </div>
              <div style="font-size: 0.75rem; font-weight: 600; margin-top: 2px;"
                [style.color]="sub.daysUntilRenewal <= 3 ? '#EF4444' : 'var(--color-text-muted)'">
                {{ sub.daysUntilRenewal === 0 ? '🔴 Today' : sub.daysUntilRenewal <= 3 ? '⚠️ ' + sub.daysUntilRenewal + 'd' : sub.daysUntilRenewal + ' days' }}
              </div>
            </div>
            <div style="font-family: 'JetBrains Mono', monospace; font-size: 1rem; font-weight: 700;
                        color: var(--color-text-primary);">
              {{ sub.amount | currencyFormat }}
            </div>
          </div>
        }
      }
    </div>

    <!-- Net Worth — green hover accent -->
    <a routerLink="/networth" class="no-underline block ft-card ft-card-lift dash-card-green"
      style="cursor: pointer;">
      <div class="ft-section-head">
        <div>
          <div class="ft-section-title">Net Worth</div>
          <div class="ft-section-sub">Total assets minus liabilities</div>
        </div>
        <span class="ft-section-link" style="color: #10B981;">View →</span>
      </div>
      @if (networthLoading()) {
        <div class="shimmer h-12 w-40 rounded" style="margin-bottom: 1rem;"></div>
      } @else {
        <div style="font-family: 'JetBrains Mono', monospace; font-size: 2.5rem; font-weight: 900;
                    line-height: 1; letter-spacing: -0.045em; margin-bottom: 1.125rem;"
          [style.color]="(networth()?.netWorth ?? 0) >= 0 ? '#10B981' : '#EF4444'">
          {{ (networth()?.netWorth ?? 0) | currencyFormat }}
        </div>
        @if (networth()) {
          <div class="flex items-center gap-6">
            <div style="padding: 0.25rem 0.5rem; border-radius: 0.375rem;
                        transition: background 0.2s ease; cursor: default;"
              onmouseenter="this.style.background='var(--color-surface-raised)'"
              onmouseleave="this.style.background='transparent'">
              <div style="font-size: 0.55rem; font-weight: 700; color: var(--color-text-muted);
                          text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.25rem;">
                Assets
              </div>
              <div style="font-family: 'JetBrains Mono'; font-size: 1rem; font-weight: 700; color: #10B981;">
                {{ (networth()?.totalAssets ?? 0) | currencyFormat }}
              </div>
            </div>
            <div style="padding: 0.25rem 0.5rem; border-radius: 0.375rem;
                        transition: background 0.2s ease; cursor: default;"
              onmouseenter="this.style.background='var(--color-surface-raised)'"
              onmouseleave="this.style.background='transparent'">
              <div style="font-size: 0.55rem; font-weight: 700; color: var(--color-text-muted);
                          text-transform: uppercase; letter-spacing: 0.14em; margin-bottom: 0.25rem;">
                Liabilities
              </div>
              <div style="font-family: 'JetBrains Mono'; font-size: 1rem; font-weight: 700; color: #EF4444;">
                {{ (networth()?.totalLiabilities ?? 0) | currencyFormat }}
              </div>
            </div>
          </div>
        }
      }
    </a>

  </div>

</div>
  `,
})
export class DashboardComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('categoryChart') categoryChartRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('trendsChart')   trendsChartRef!:   ElementRef<HTMLCanvasElement>;

  private readonly dashboardService = inject(DashboardService);
  private readonly authService      = inject(AuthService);
  private readonly toast            = inject(ToastService);
  readonly         themeService     = inject(ThemeService);
  private readonly networthService  = inject(NetworthService);
  private readonly drill            = inject(DrillDownService);
  private readonly expenseService   = inject(ExpenseService);

  readonly analytics          = signal<DashboardAnalytics | null>(null);
  readonly isLoading          = signal(true);
  readonly networth           = signal<NetworthSummary | null>(null);
  readonly networthLoading    = signal(true);
  readonly bannerHovered      = signal(false);
  readonly bannerInteraction  = signal<'score' | 'emoji' | 'kpi' | 'dot' | 'cta' | null>(null);

  private categoryChartInstance: Chart | null = null;
  private trendsChartInstance:   Chart | null = null;

  readonly greeting = computed(() => {
    const h = new Date().getHours();
    if (h < 12) return 'morning';
    if (h < 17) return 'afternoon';
    return 'evening';
  });

  readonly currentMonth = computed(() =>
    new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  );

  userName(): string {
    return this.authService.currentUser()?.name?.split(' ')[0] ?? 'there';
  }

  scoreGrade(): string {
    const s = this.analytics()?.financialScore ?? 0;
    if (s >= 90) return 'Excellent';
    if (s >= 75) return 'Good';
    if (s >= 60) return 'Fair';
    if (s >= 40) return 'Needs Work';
    return 'Critical';
  }

  scoreEmoji(): string {
    const s = this.analytics()?.financialScore ?? 0;
    if (s >= 90) return '🌟';
    if (s >= 75) return '😊';
    if (s >= 60) return '😐';
    if (s >= 40) return '😟';
    return '😰';
  }

  readonly scoreSegments = computed(() => {
    const score = this.analytics()?.financialScore ?? 0;
    return [10,20,30,40,50,60,70,80,90,100].map(val => ({ val, active: score >= val }));
  });

  readonly budgetUsagePercent = computed(() => {
    const a = this.analytics();
    if (!a) return 0;
    const totalBudget = a.budgetUtilization.reduce((s, b) => s + b.budgetAmount, 0);
    const totalSpent  = a.budgetUtilization.reduce((s, b) => s + b.spentAmount,  0);
    return totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;
  });

  readonly netThisMonth = computed(() => {
    const a = this.analytics();
    return a ? a.monthlyIncome - a.monthlyExpenses : 0;
  });

  readonly avgDailySpend = computed(() => {
    const a = this.analytics();
    if (!a) return 0;
    const day = new Date().getDate();
    return day > 0 ? a.monthlyExpenses / day : 0;
  });

  readonly daysLeftInMonth = computed(() => {
    const now = new Date();
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Math.max(1, last - now.getDate() + 1);
  });

  readonly safeToSpendToday = computed(() => {
    const a = this.analytics();
    if (!a) return 0;
    return Math.floor(Math.max(0, a.remainingBudget) / this.daysLeftInMonth());
  });

  financialStateLabel(): string {
    const a = this.analytics();
    if (!a) return 'Calculating…';
    const over = (a.budgetUtilization ?? []).filter(b => b.isOverBudget).length;
    const rate = a.savingsRate ?? 0;
    if (over >= 3 || rate < 0)  return 'Overspending';
    if (over >= 1 || rate < 15) return 'Under Pressure';
    return 'Financially Stable';
  }

  clampPct(value: number): number { return Math.min(value, 100); }

  getCategoryColor(id: string): string { return getCategoryById(id)?.color ?? '#6B7280'; }
  getCategoryIcon(id: string):  string { return getCategoryById(id)?.icon  ?? '📦'; }

  // ── Drill-downs: every chart segment / row opens its underlying records ─────
  private currentMonthRange(): { startDate: string; endDate: string } {
    const n = new Date();
    return {
      startDate: new Date(n.getFullYear(), n.getMonth(), 1, 0, 0, 0, 0).toISOString(),
      endDate: new Date(n.getFullYear(), n.getMonth() + 1, 0, 23, 59, 59, 999).toISOString(),
    };
  }

  private expenseRow = (e: Expense): DrillRow => ({
    _id: e._id,
    title: e.title,
    amount: e.amount,
    date: e.transactionDate,
    subtitle: getCategoryById(e.categoryId)?.name,
    glyph: getCategoryById(e.categoryId)?.icon ?? '📦',
    tone: '#FF4757',
  });

  openCategoryDrill(categoryId: string, name: string): void {
    const range = this.currentMonthRange();
    this.drill.open({
      title: `${name} · expenses`,
      subtitle: this.currentMonth(),
      tone: 'coral',
      totalLabel: 'Total spent',
      initialParams: { categoryId, ...range },
      sorts: [
        { value: 'transactionDate', label: 'Date' },
        { value: 'amount', label: 'Amount' },
      ],
      defaultSort: 'amount',
      hasPeriod: true,
      fetch: params => this.expenseService.list(params).pipe(
        map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary }))),
      fullView: { route: '/expenses', queryParams: { categoryId } },
      emptyText: 'No expenses in this category',
    });
  }

  openMonthDrill(year: number, month: number): void {
    const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0).toISOString();
    const endDate = new Date(year, month, 0, 23, 59, 59, 999).toISOString();
    this.drill.open({
      title: `${MONTH_NAMES[month - 1]} ${year} · expenses`,
      tone: 'coral',
      totalLabel: 'Total spent',
      initialParams: { startDate, endDate },
      sorts: [
        { value: 'transactionDate', label: 'Date' },
        { value: 'amount', label: 'Amount' },
      ],
      defaultSort: 'transactionDate',
      hasPeriod: true,
      fetch: params => this.expenseService.list(params).pipe(
        map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary }))),
      fullView: { route: '/expenses', queryParams: { period: 'custom', from: startDate, to: endDate } },
      emptyText: 'No expenses this month',
    });
  }

  readonly quickLinks = [
    { route: '/today',      icon: '📋', label: 'Today View' },
    { route: '/behavioral', icon: '🧠', label: 'Behavioral' },
    { route: '/simulator',  icon: '🔮', label: 'Simulator' },
    { route: '/replay',     icon: '🎬', label: 'Replay' },
    { route: '/pulse',      icon: '💓', label: 'Pulse' },
    { route: '/afford',     icon: '💡', label: 'Can I Afford?' },
    { route: '/cashflow',   icon: '📊', label: 'Cash Flow' },
    { route: '/challenges', icon: '🏅', label: 'Challenges' },
    { route: '/networth',   icon: '🏦', label: 'Net Worth' },
    { route: '/debt',       icon: '💳', label: 'Debt & EMI' },
  ];

  ngOnInit():        void { this.loadAnalytics(); this.loadNetworth(); }
  ngAfterViewInit(): void { /* charts rendered after data loads */ }
  ngOnDestroy():     void {
    this.categoryChartInstance?.destroy();
    this.trendsChartInstance?.destroy();
  }

  private loadNetworth(): void {
    this.networthService.getSummary().subscribe({
      next: data => { this.networth.set(data); this.networthLoading.set(false); },
      error: ()   => { this.networthLoading.set(false); },
    });
  }

  private loadAnalytics(): void {
    this.isLoading.set(true);
    this.dashboardService.getDashboardAnalytics().subscribe({
      next: data => {
        this.analytics.set(data);
        this.isLoading.set(false);
        setTimeout(() => {
          this.renderCategoryChart(data);
          this.renderTrendsChart(data);
        }, 50);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load dashboard data');
      },
    });
  }

  private get chartGridColor(): string {
    return this.themeService.isDark() ? 'rgba(255,255,255,0.05)' : '#f1f5f9';
  }
  private get chartTextColor(): string {
    return this.themeService.isDark() ? '#6B7280' : '#94a3b8';
  }

  private renderCategoryChart(data: DashboardAnalytics): void {
    const canvas = this.categoryChartRef?.nativeElement;
    if (!canvas || !data.topCategories?.length) return;
    this.categoryChartInstance?.destroy();
    this.categoryChartInstance = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: data.topCategories.map(c => c.categoryName),
        datasets: [{
          data: data.topCategories.map(c => c.total),
          backgroundColor: data.topCategories.map(c => getCategoryById(c.categoryId)?.color ?? '#FFB800'),
          borderWidth: 3,
          borderColor: getComputedStyle(document.documentElement).getPropertyValue('--color-surface').trim() || '#1c1c1f',
          hoverBorderWidth: 3,
          hoverOffset: 8,
        }],
      },
      options: {
        responsive: true,
        cutout: '68%',
        animation: { animateRotate: true, duration: 900 },
        onHover: (evt, els) => {
          const target = evt.native?.target as HTMLElement | undefined;
          if (target) target.style.cursor = els.length ? 'pointer' : 'default';
        },
        onClick: (_evt, els) => {
          if (!els.length) return;
          const cat = data.topCategories[els[0].index];
          if (cat) this.openCategoryDrill(cat.categoryId, cat.categoryName);
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(13,13,15,0.95)',
            padding: 10,
            cornerRadius: 10,
            bodyFont: { size: 12, family: 'Inter' },
            callbacks: { label: ctx => ` ${ctx.label}: ${formatCurrency(ctx.parsed as number)}` },
          },
        },
      },
    });
  }

  private renderTrendsChart(data: DashboardAnalytics): void {
    const canvas = this.trendsChartRef?.nativeElement;
    if (!canvas) return;
    const trends = (data.monthlyTrends ?? []).slice(-6);
    this.trendsChartInstance?.destroy();
    this.trendsChartInstance = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: trends.map(t => MONTH_NAMES[t.month - 1]),
        datasets: [{
          label: 'Expenses',
          data: trends.map(t => t.total),
          backgroundColor: 'rgba(255,71,87,0.15)',
          borderColor:     '#FF4757',
          borderWidth: 2,
          borderRadius: 8,
          borderSkipped: false,
          hoverBackgroundColor: 'rgba(255,71,87,0.28)',
        }],
      },
      options: {
        responsive: true,
        animation: { duration: 900 },
        onHover: (evt, els) => {
          const target = evt.native?.target as HTMLElement | undefined;
          if (target) target.style.cursor = els.length ? 'pointer' : 'default';
        },
        onClick: (_evt, els) => {
          if (!els.length) return;
          const t = trends[els[0].index];
          if (t) this.openMonthDrill(t.year, t.month);
        },
        scales: {
          y: {
            beginAtZero: true,
            grid:  { color: this.chartGridColor },
            border: { display: false },
            ticks: {
              color: this.chartTextColor,
              font: { size: 11, family: 'Inter' },
              callback: val => '₹' + Number(val).toLocaleString('en-IN'),
            },
          },
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: this.chartTextColor, font: { size: 11, family: 'Inter' } },
          },
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(13,13,15,0.95)',
            padding: 10,
            cornerRadius: 10,
            bodyFont: { size: 12, family: 'Inter' },
            callbacks: { label: ctx => ` ${formatCurrency(ctx.parsed.y ?? 0)}` },
          },
        },
      },
    });
  }
}

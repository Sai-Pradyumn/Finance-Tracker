import {
  Component, inject, signal, computed, OnInit, OnDestroy, AfterViewInit,
  ElementRef, ViewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Observable, of } from 'rxjs';
import { Chart, registerables } from 'chart.js';
import { DebtService, Debt, DEBT_TYPES } from './debt.service';
import { ToastService } from '../../core/services/toast.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { RawQuery } from '../../core/services/list-query.util';
import { ListResult, ListSummary } from '../../shared/types/index';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { SkeletonComponent } from '../../shared/components/skeleton/skeleton.component';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { BannerHeroComponent, BannerKpi } from '../../shared/components/banner-hero/banner-hero.component';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

Chart.register(...registerables);

@Component({
  selector: 'app-debt',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, CurrencyFormatPipe, SkeletonComponent, ProgressBarComponent, BannerHeroComponent, TooltipDirective, ClickableDirective],
  providers: [CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ══ HERO BANNER ══ -->
      <app-banner-hero
        gradient="amber"
        eyebrow="Plan & Grow · Debt Freedom"
        title="Debt & EMI Tracker"
        subtitle="Track loans, EMIs, and your path to financial freedom"
        [kpis]="bannerKpis()">
        @if (!modalOpen()) {
          <button bannerRight class="bh-cta-pill" (click)="openModal()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            Add Loan
          </button>
        }
      </app-banner-hero>

      <!-- ══ INLINE FORM ══ -->
      @if (modalOpen()) {
        <div class="ft-card animate-scale-in">
          <div class="ft-section-head" style="padding-bottom:1rem;margin-bottom:1rem;border-bottom:1px solid var(--color-border);">
            <div>
              <span class="ft-page-eyebrow" style="color:#FFB800;">Wealth Planning</span>
              <div class="ft-section-title" style="margin-top:0.25rem;">{{ editingId() ? 'Edit Loan' : 'Add New Loan' }}</div>
            </div>
            <button (click)="closeModal()" class="ft-back-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">

            <!-- Loan type picker -->
            <div class="ft-field">
              <label class="ft-label">Loan Type *</label>
              <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">
                @for (t of debtTypes; track t.value) {
                  <button type="button" (click)="selectType(t.value)"
                    class="flex flex-col items-center gap-1 p-3 rounded-xl transition-all duration-150"
                    [style.background]="form.controls['type'].value === t.value ? t.color + '18' : 'var(--color-bg-secondary)'"
                    [style.border]="form.controls['type'].value === t.value ? '1.5px solid ' + t.color : '1.5px solid var(--color-border)'">
                    <span class="text-lg">{{ t.icon }}</span>
                    <span class="text-[10px] font-semibold text-center leading-tight"
                      [style.color]="form.controls['type'].value === t.value ? t.color : 'var(--color-text-muted)'">
                      {{ t.label }}
                    </span>
                  </button>
                }
              </div>
            </div>

            <!-- Lender name -->
            <div class="ft-field">
              <label class="ft-label" for="lenderName">Bank / Lender Name *</label>
              <input id="lenderName" formControlName="lenderName" type="text" class="ft-input" placeholder="e.g. HDFC Bank, SBI" />
              @if (form.controls['lenderName'].touched && form.controls['lenderName'].invalid) {
                <span class="error-text">Lender name is required</span>
              }
            </div>

            <!-- Amounts row -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="ft-field">
                <label class="ft-label" for="principalAmount">Loan Amount (₹) *</label>
                <input id="principalAmount" formControlName="principalAmount" type="number" min="0" class="ft-input" placeholder="e.g. 2500000" />
              </div>
              <div class="ft-field">
                <label class="ft-label" for="outstandingAmount">Outstanding (₹) *</label>
                <input id="outstandingAmount" formControlName="outstandingAmount" type="number" min="0" class="ft-input" placeholder="Current balance" />
              </div>
            </div>

            <!-- Rate & Tenure row -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="ft-field">
                <label class="ft-label" for="interestRate">Interest Rate (% p.a.) *</label>
                <input id="interestRate" formControlName="interestRate" type="number" min="0" max="100" step="0.1" class="ft-input" placeholder="e.g. 8.5" />
              </div>
              <div class="ft-field">
                <label class="ft-label" for="tenureMonths">Total Tenure (months) *</label>
                <input id="tenureMonths" formControlName="tenureMonths" type="number" min="1" class="ft-input" placeholder="e.g. 240" />
              </div>
            </div>

            <!-- EMI & Due Day row -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="ft-field">
                <label class="ft-label" for="emiAmount">EMI Amount (₹) *</label>
                <input id="emiAmount" formControlName="emiAmount" type="number" min="0" class="ft-input" placeholder="Monthly EMI" />
              </div>
              <div class="ft-field">
                <label class="ft-label" for="dueDay">EMI Due Day *</label>
                <input id="dueDay" formControlName="dueDay" type="number" min="1" max="28" class="ft-input" placeholder="1 to 28" />
              </div>
            </div>

            <!-- Start date -->
            <div class="ft-field">
              <label class="ft-label" for="startDate">Start Date *</label>
              <input id="startDate" formControlName="startDate" type="date" class="ft-input" />
            </div>

            <!-- Notes -->
            <div class="ft-field">
              <label class="ft-label" for="notes">Notes <span style="color:var(--color-text-muted);font-weight:400;">(optional)</span></label>
              <input id="notes" formControlName="notes" type="text" class="ft-input" placeholder="Any additional details" />
            </div>

            <div class="flex gap-3 pt-1" style="border-top:1px solid var(--color-border);">
              <button type="button" (click)="closeModal()" class="btn btn-secondary flex-1 justify-center">Cancel</button>
              <button type="submit" class="btn btn-primary flex-1 justify-center" [disabled]="isSaving()">
                @if (isSaving()) {
                  <span class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full inline-block" style="animation:spin 0.7s linear infinite;"></span>
                } @else {
                  {{ editingId() ? 'Update Loan' : 'Save Loan' }}
                }
              </button>
            </div>
          </form>
        </div>
      }

      <!-- ══ KPI STAT CARDS ══ -->
      @if (isLoading()) {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          @for (i of [1,2,3,4]; track i) { <app-skeleton variant="card" /> }
        </div>
      } @else {
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:rgba(239,68,68,0.1);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              </div>
              <span class="badge badge-red">Total Debt</span>
            </div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:#EF4444;">{{ totalOutstanding() | currencyFormat }}</div>
              <div class="ft-page-eyebrow" style="margin-top:0.25rem;">Outstanding Balance</div>
            </div>
          </div>

          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:rgba(245,158,11,0.1);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              </div>
              <span class="badge badge-yellow">Monthly</span>
            </div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:var(--color-text-primary);">{{ totalEmi() | currencyFormat }}</div>
              <div class="ft-page-eyebrow" style="margin-top:0.25rem;">Monthly EMI Burden</div>
            </div>
          </div>

          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:rgba(99,102,241,0.1);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
              </div>
              <span class="badge badge-blue">Active</span>
            </div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:#6366F1;">{{ activeDebts().length }}</div>
              <div class="ft-page-eyebrow" style="margin-top:0.25rem;">Active Loans</div>
            </div>
          </div>

          <div class="ft-card" style="display:flex;flex-direction:column;gap:0.5rem;">
            <div class="flex items-center justify-between">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background:rgba(16,185,129,0.1);">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
              </div>
              <span class="badge badge-green">Interest</span>
            </div>
            <div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:1.375rem;font-weight:900;letter-spacing:-0.04em;color:#10B981;">{{ totalInterestRemaining() | currencyFormat }}</div>
              <div class="ft-page-eyebrow" style="margin-top:0.25rem;">Interest Left to Pay</div>
            </div>
          </div>
        </div>
      }

      <!-- ══ DEBT CARDS + CHART ══ -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">

        <!-- Debt list — 2 cols -->
        <div class="lg:col-span-2 space-y-4">

          @if (isLoading()) {
            @for (i of [1,2,3]; track i) { <div class="shimmer h-36 rounded-2xl"></div> }
          } @else if (activeDebts().length === 0) {
            <div class="ft-card flex flex-col items-center justify-center py-16 text-center">
              <div class="text-5xl mb-4 animate-float">🎉</div>
              <h3 style="font-size:1.125rem;font-weight:700;color:var(--color-text-primary);">Debt-free!</h3>
              <p class="text-sm mt-2" style="color:var(--color-text-muted);">No active loans. Add one to track your progress.</p>
              <button (click)="openModal()" class="btn-coral mt-5">Add Loan</button>
            </div>
          } @else {
            @for (debt of activeDebts(); track debt._id) {
              <div class="ft-card ft-card-lift group" style="position:relative;cursor:pointer;"
                ftClickable [attr.aria-label]="'View payoff schedule for ' + debt.lenderName"
                (click)="openAmortizationDrill(debt)">
                <div [style]="'position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:' + getDebtMeta(debt.type).color + ';box-shadow:0 0 0 3px ' + getDebtMeta(debt.type).color + '2e,0 0 10px ' + getDebtMeta(debt.type).color + '99;pointer-events:none;'"></div>
                <div class="flex items-start justify-between gap-3 mb-4">
                  <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                      [style.background]="getDebtMeta(debt.type).color + '18'">
                      {{ getDebtMeta(debt.type).icon }}
                    </div>
                    <div>
                      <div class="font-bold text-sm" style="color:var(--color-text-primary);">{{ debt.lenderName }}</div>
                      <div class="text-xs mt-0.5" style="color:var(--color-text-muted);">{{ getDebtMeta(debt.type).label }} · {{ debt.interestRate }}% p.a.</div>
                    </div>
                  </div>
                  <div class="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button (click)="$event.stopPropagation(); openEditModal(debt)"
                      class="w-7 h-7 rounded-lg flex items-center justify-center transition-all"
                      style="background:rgba(99,102,241,0.1);color:#6366F1;" ftTip="Edit">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                      </svg>
                    </button>
                    <button (click)="$event.stopPropagation(); markClosed(debt._id)"
                      class="w-7 h-7 rounded-lg flex items-center justify-center transition-all"
                      style="background:rgba(16,185,129,0.1);color:#10B981;" ftTip="Mark Closed">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    </button>
                    <button (click)="$event.stopPropagation(); deleteDebt(debt._id)"
                      class="w-7 h-7 rounded-lg flex items-center justify-center transition-all"
                      style="background:rgba(239,68,68,0.1);color:#EF4444;" ftTip="Delete">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
                      </svg>
                    </button>
                  </div>
                </div>

                <!-- 3-col stats -->
                <div class="grid grid-cols-3 gap-3 mb-4">
                  <div class="text-center p-2 rounded-xl" style="background:var(--color-bg);">
                    <div class="text-xs font-bold mb-0.5" style="color:var(--color-text-muted);">Outstanding</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:800;color:#EF4444;">{{ debt.outstandingAmount | currencyFormat }}</div>
                  </div>
                  <div class="text-center p-2 rounded-xl" style="background:var(--color-bg);">
                    <div class="text-xs font-bold mb-0.5" style="color:var(--color-text-muted);">EMI / month</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:800;color:var(--color-text-primary);">{{ debt.emiAmount | currencyFormat }}</div>
                  </div>
                  <div class="text-center p-2 rounded-xl" style="background:var(--color-bg);">
                    <div class="text-xs font-bold mb-0.5" style="color:var(--color-text-muted);">Months Left</div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:800;color:#6366F1;">{{ debt.monthsRemaining }}</div>
                  </div>
                </div>

                <!-- Progress bar -->
                <div>
                  <div class="flex justify-between mb-1.5">
                    <span class="text-xs font-semibold" style="color:var(--color-text-muted);">{{ debt.paidPercent }}% repaid</span>
                    <span class="text-xs font-semibold" style="color:var(--color-text-muted);">Payoff: {{ debt.payoffDate | date:'MMM yyyy' }}</span>
                  </div>
                  <app-progress-bar
                    [percentage]="debt.paidPercent"
                    [variant]="debt.paidPercent >= 75 ? 'success' : debt.paidPercent >= 40 ? 'warning' : 'danger'"
                    [showLabel]="false"
                    size="sm"
                  />
                  <div class="mt-1.5 flex items-center justify-between gap-2 text-[11px]" style="color:var(--color-text-muted);">
                    <span>Due on {{ debt.dueDay }}{{ ordinal(debt.dueDay) }} every month · Interest remaining: {{ debt.interestRemaining | currencyFormat }}</span>
                    <span class="debt-schedule-hint" style="color:#F59E0B;font-weight:600;white-space:nowrap;">View schedule →</span>
                  </div>
                </div>
              </div>
            }
          }

          <!-- Closed loans -->
          @if (closedDebts().length > 0) {
            <div class="ft-card" style="opacity:0.65;">
              <div class="flex items-center gap-2 mb-3">
                <div class="w-2 h-2 rounded-full" style="background:#10B981;"></div>
                <h3 class="text-sm font-bold" style="color:var(--color-text-secondary);">Closed Loans ({{ closedDebts().length }})</h3>
              </div>
              <div class="space-y-2">
                @for (debt of closedDebts(); track debt._id) {
                  <div class="flex items-center justify-between py-2 px-3 rounded-xl" style="background:var(--color-bg);">
                    <div class="flex items-center gap-2">
                      <span>{{ getDebtMeta(debt.type).icon }}</span>
                      <span class="text-sm font-medium" style="color:var(--color-text-secondary);">{{ debt.lenderName }}</span>
                    </div>
                    <div class="flex items-center gap-3">
                      <span class="badge badge-green">Closed</span>
                      <button (click)="deleteDebt(debt._id)" class="text-xs" style="color:var(--color-text-muted);">Remove</button>
                    </div>
                  </div>
                }
              </div>
            </div>
          }
        </div>

        <!-- Right column -->
        <div class="space-y-5">

          <!-- EMI Calendar -->
          <div class="ft-card">
            <div class="ft-section-head" style="margin-bottom:1rem;">
              <div class="ft-section-title">This Month's EMIs</div>
            </div>
            @if (isLoading()) {
              <app-skeleton variant="text" [lines]="4" />
            } @else if (activeDebts().length === 0) {
              <div class="text-center py-6 text-3xl">🎉</div>
            } @else {
              <div class="space-y-2">
                @for (debt of sortedByDueDay(); track debt._id) {
                  <div class="flex items-center justify-between py-2.5 px-3 rounded-xl transition-all"
                    [style.background]="isDueThisWeek(debt.dueDay) ? 'rgba(239,68,68,0.06)' : 'var(--color-bg)'">
                    <div class="flex items-center gap-2.5 min-w-0">
                      <div class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-sm"
                        [style.background]="getDebtMeta(debt.type).color + '18'">
                        {{ getDebtMeta(debt.type).icon }}
                      </div>
                      <div class="min-w-0">
                        <div class="text-xs font-semibold truncate" style="color:var(--color-text-primary);">{{ debt.lenderName }}</div>
                        <div class="text-[11px]" [style.color]="isDueThisWeek(debt.dueDay) ? '#EF4444' : 'var(--color-text-muted)'">
                          {{ isDueThisWeek(debt.dueDay) ? '⚡ Due soon — ' : '' }}{{ debt.dueDay }}{{ ordinal(debt.dueDay) }}
                        </div>
                      </div>
                    </div>
                    <div style="font-family:'JetBrains Mono',monospace;font-size:0.8125rem;font-weight:700;color:var(--color-text-primary);">
                      {{ debt.emiAmount | currencyFormat }}
                    </div>
                  </div>
                }
                <div class="flex items-center justify-between pt-2 mt-1" style="border-top:1px solid var(--color-border);">
                  <span class="text-xs font-bold" style="color:var(--color-text-secondary);">Total this month</span>
                  <span style="font-family:'JetBrains Mono',monospace;font-size:0.9375rem;font-weight:800;color:#EF4444;">{{ totalEmi() | currencyFormat }}</span>
                </div>
              </div>
            }
          </div>

          <!-- Debt Strategy -->
          @if (!isLoading() && activeDebts().length > 1) {
            <div class="ft-card" style="background:linear-gradient(135deg,rgba(139,92,246,0.06),rgba(99,102,241,0.04));border-color:rgba(139,92,246,0.2);">
              <div class="flex items-center gap-2 mb-3">
                <span class="text-xl">🧠</span>
                <h3 class="text-sm font-bold" style="color:var(--color-text-primary);">Debt-Freedom Strategy</h3>
              </div>
              <div class="flex gap-2 mb-3">
                <button (click)="strategy.set('avalanche')"
                  class="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all"
                  [style.background]="strategy() === 'avalanche' ? '#8B5CF6' : 'var(--color-bg)'"
                  [style.color]="strategy() === 'avalanche' ? '#fff' : 'var(--color-text-muted)'">
                  Avalanche
                </button>
                <button (click)="strategy.set('snowball')"
                  class="flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all"
                  [style.background]="strategy() === 'snowball' ? '#8B5CF6' : 'var(--color-bg)'"
                  [style.color]="strategy() === 'snowball' ? '#fff' : 'var(--color-text-muted)'">
                  Snowball
                </button>
              </div>
              <p class="text-[11px] leading-relaxed mb-3" style="color:var(--color-text-muted);">
                @if (strategy() === 'avalanche') {
                  Pay highest interest first. Saves the most money overall.
                } @else {
                  Pay smallest balance first. Builds momentum and motivation.
                }
              </p>
              <div class="space-y-2">
                @for (debt of strategyOrder(); track debt._id; let i = $index) {
                  <div class="flex items-center gap-2">
                    <div class="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white flex-shrink-0"
                      [style.background]="i === 0 ? '#8B5CF6' : 'var(--color-border-strong)'">{{ i + 1 }}</div>
                    <div class="flex-1 min-w-0">
                      <div class="text-xs font-semibold truncate" style="color:var(--color-text-primary);">{{ debt.lenderName }}</div>
                      <div class="text-[10px]" style="color:var(--color-text-muted);">
                        {{ strategy() === 'avalanche' ? debt.interestRate + '% p.a.' : (debt.outstandingAmount | currencyFormat) + ' left' }}
                      </div>
                    </div>
                    @if (i === 0) {
                      <span class="badge badge-purple" style="font-size:0.6rem;">Focus here</span>
                    }
                  </div>
                }
              </div>
            </div>
          }

          <!-- Prepay Calculator -->
          @if (!isLoading() && activeDebts().length > 0) {
            <div class="ft-card">
              <div class="ft-section-head" style="margin-bottom:1rem;">
                <div class="ft-section-title">Prepayment Impact</div>
              </div>
              <div class="ft-field" style="margin-bottom:1rem;">
                <label class="ft-label">Extra Payment</label>
                <input type="number" [value]="prepayAmount()" (input)="prepayAmount.set(+$any($event.target).value)"
                  class="ft-input" placeholder="e.g. 50000" />
              </div>
              @if (prepayAmount() > 0) {
                <div class="p-3 rounded-xl text-xs space-y-1.5" style="background:rgba(16,185,129,0.08);border:1px solid rgba(16,185,129,0.2);">
                  <div class="flex justify-between">
                    <span style="color:var(--color-text-muted);">Interest saved</span>
                    <span class="font-bold" style="color:#10B981;">~{{ estimatedInterestSaved() | currencyFormat }}</span>
                  </div>
                  <div class="flex justify-between">
                    <span style="color:var(--color-text-muted);">Months saved</span>
                    <span class="font-bold" style="color:#10B981;">~{{ estimatedMonthsSaved() }} months</span>
                  </div>
                </div>
              }
            </div>
          }

        </div>
      </div>

    </div>

    <style>
      .debt-schedule-hint { opacity: 0; transform: translateX(-4px); transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
      .group:hover .debt-schedule-hint { opacity: 1; transform: translateX(0); }
    </style>
  `,
})
export class DebtComponent implements OnInit, OnDestroy, AfterViewInit {
  private readonly debtService = inject(DebtService);
  private readonly toast       = inject(ToastService);
  private readonly fb          = inject(FormBuilder);
  private readonly drill       = inject(DrillDownService);

  readonly debts     = signal<Debt[]>([]);
  readonly isLoading = signal(true);
  readonly isSaving  = signal(false);
  readonly modalOpen = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly strategy  = signal<'avalanche' | 'snowball'>('avalanche');
  readonly prepayAmount = signal(0);
  private readonly currencyPipe = inject(CurrencyFormatPipe);

  readonly bannerKpis = computed<BannerKpi[]>(() => {
    if (this.isLoading() || this.activeDebts().length === 0) return [];
    return [
      { label: 'Total Debt', value: this.currencyPipe.transform(this.totalOutstanding()) ?? '', color: 'rgba(255,160,160,0.95)' },
      { label: 'Monthly EMI', value: this.currencyPipe.transform(this.totalEmi()) ?? '' },
      { label: 'Active Loans', value: String(this.activeDebts().length) },
      { label: 'Interest Left', value: this.currencyPipe.transform(this.totalInterestRemaining()) ?? '', color: 'rgba(255,220,120,0.95)' },
    ];
  });

  readonly debtTypes = DEBT_TYPES;

  readonly form = this.fb.group({
    type:              ['home_loan', Validators.required],
    lenderName:        ['', [Validators.required, Validators.minLength(1)]],
    principalAmount:   [null as number | null, [Validators.required, Validators.min(0)]],
    outstandingAmount: [null as number | null, [Validators.required, Validators.min(0)]],
    interestRate:      [null as number | null, [Validators.required, Validators.min(0)]],
    tenureMonths:      [null as number | null, [Validators.required, Validators.min(1)]],
    emiAmount:         [null as number | null, [Validators.required, Validators.min(0)]],
    startDate:         ['', Validators.required],
    dueDay:            [1, [Validators.required, Validators.min(1), Validators.max(28)]],
    notes:             [''],
  });

  readonly activeDebts  = computed(() => this.debts().filter(d => d.status === 'active'));
  readonly closedDebts  = computed(() => this.debts().filter(d => d.status === 'closed'));
  readonly totalOutstanding   = computed(() => this.activeDebts().reduce((s, d) => s + d.outstandingAmount, 0));
  readonly totalEmi           = computed(() => this.activeDebts().reduce((s, d) => s + d.emiAmount, 0));
  readonly totalInterestRemaining = computed(() => this.activeDebts().reduce((s, d) => s + d.interestRemaining, 0));
  readonly sortedByDueDay = computed(() => [...this.activeDebts()].sort((a, b) => a.dueDay - b.dueDay));

  readonly strategyOrder = computed(() => {
    const active = [...this.activeDebts()];
    if (this.strategy() === 'avalanche') return active.sort((a, b) => b.interestRate - a.interestRate);
    return active.sort((a, b) => a.outstandingAmount - b.outstandingAmount);
  });

  readonly estimatedInterestSaved = computed(() => {
    const extra = this.prepayAmount();
    if (!extra || this.activeDebts().length === 0) return 0;
    const highest = [...this.activeDebts()].sort((a, b) => b.interestRate - a.interestRate)[0];
    if (!highest) return 0;
    return Math.round(extra * (highest.interestRate / 100));
  });

  readonly estimatedMonthsSaved = computed(() => {
    const extra = this.prepayAmount();
    if (!extra || this.activeDebts().length === 0) return 0;
    const d = [...this.activeDebts()].sort((a, b) => b.interestRate - a.interestRate)[0];
    if (!d || d.emiAmount <= 0) return 0;
    return Math.round(extra / d.emiAmount);
  });

  getDebtMeta(type: string) {
    return DEBT_TYPES.find(t => t.value === type) ?? { icon: '📋', color: '#64748B', label: type };
  }

  // ── Drill-down: loan → its amortization schedule (month-by-month payments) ──
  private buildSchedule(debt: Debt): DrillRow[] {
    const rows: DrillRow[] = [];
    const monthlyRate = debt.interestRate / 100 / 12;
    let balance = debt.outstandingAmount;
    const base = new Date();
    base.setDate(debt.dueDay);
    if (base.getTime() < Date.now()) base.setMonth(base.getMonth() + 1);

    for (let i = 0; i < 600 && balance > 0.5; i++) {
      const interest = balance * monthlyRate;
      let principalPortion = debt.emiAmount - interest;
      if (principalPortion <= 0) break;                       // EMI can't cover interest
      if (principalPortion > balance) principalPortion = balance;
      const payment = principalPortion + interest;
      balance -= principalPortion;
      const date = new Date(base);
      date.setMonth(base.getMonth() + i);
      rows.push({
        _id: String(i + 1),
        title: `Payment ${i + 1}`,
        amount: Math.round(payment),
        date: date.toISOString(),
        subtitle: `Principal ${this.currencyPipe.transform(Math.round(principalPortion))} · Interest ${this.currencyPipe.transform(Math.round(interest))} · Balance ${this.currencyPipe.transform(Math.round(balance))}`,
        glyph: '📅',
        tone: '#EF4444',
      });
    }
    return rows;
  }

  private scheduleFetch(rows: DrillRow[]): (params: RawQuery) => Observable<ListResult<DrillRow>> {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => {
      let list = rows;
      const q = String(params['search'] ?? '').trim().toLowerCase();
      if (q) list = list.filter(r => r.title.toLowerCase().includes(q) || (r.subtitle ?? '').toLowerCase().includes(q));

      const sortBy = String(params['sortBy'] ?? 'date');
      const dir = params['sortOrder'] === 'asc' ? 1 : -1;
      list = [...list].sort((a, b) => sortBy === 'amount'
        ? ((a.amount ?? 0) - (b.amount ?? 0)) * dir
        : (Number(a._id) - Number(b._id)) * dir);

      const total = list.length;
      const values = list.map(r => r.amount ?? 0);
      const sum = values.reduce((s, v) => s + v, 0);
      const summary: ListSummary = {
        sum, count: total,
        avg: total ? sum / total : 0,
        min: total ? Math.min(...values) : 0,
        max: total ? Math.max(...values) : 0,
      };

      const limit = Number(params['limit'] ?? 20) || 20;
      const page = Number(params['page'] ?? 1) || 1;
      const start = (page - 1) * limit;
      return of({ items: list.slice(start, start + limit), pagination: { total, page, limit, pages: Math.ceil(total / limit) || 0 }, summary });
    };
  }

  openAmortizationDrill(debt: Debt): void {
    const rows = this.buildSchedule(debt);
    this.drill.open({
      title: `${debt.lenderName} · payoff schedule`,
      subtitle: `${this.currencyPipe.transform(debt.emiAmount)}/mo · ${debt.interestRate}% p.a. · ${rows.length} payment${rows.length === 1 ? '' : 's'} left`,
      tone: 'coral',
      totalLabel: 'Total remaining',
      hasPeriod: false,
      sorts: [{ value: 'date', label: 'Order' }, { value: 'amount', label: 'Payment' }],
      defaultSort: 'date',
      fetch: this.scheduleFetch(rows),
      emptyText: rows.length === 0 ? 'EMI does not cover monthly interest — increase the EMI to make progress' : 'No scheduled payments',
    });
  }

  isDueThisWeek(day: number): boolean {
    const today = new Date().getDate();
    return day >= today && day <= today + 7;
  }

  ordinal(n: number): string {
    const s = ['th','st','nd','rd'];
    const v = n % 100;
    return s[(v - 20) % 10] || s[v] || s[0];
  }

  selectType(type: string): void { this.form.controls['type'].setValue(type); }

  ngOnInit(): void { this.load(); }
  ngAfterViewInit(): void {}
  ngOnDestroy(): void {}

  private load(): void {
    this.isLoading.set(true);
    this.debtService.getAll().subscribe({
      next: data => { this.debts.set(data); this.isLoading.set(false); },
      error: () => { this.isLoading.set(false); this.toast.error('Failed to load loans'); },
    });
  }

  openModal(): void {
    this.editingId.set(null);
    this.form.reset({ type: 'home_loan', dueDay: 1 });
    this.modalOpen.set(true);
  }

  openEditModal(debt: Debt): void {
    this.editingId.set(debt._id);
    this.form.patchValue({
      type: debt.type,
      lenderName: debt.lenderName,
      principalAmount: debt.principalAmount,
      outstandingAmount: debt.outstandingAmount,
      interestRate: debt.interestRate,
      tenureMonths: debt.tenureMonths,
      emiAmount: debt.emiAmount,
      startDate: debt.startDate.split('T')[0],
      dueDay: debt.dueDay,
      notes: debt.notes ?? '',
    });
    this.modalOpen.set(true);
  }

  closeModal(): void { this.modalOpen.set(false); }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.isSaving.set(true);
    const raw = this.form.getRawValue();
    const payload = {
      type: raw.type!,
      lenderName: raw.lenderName!,
      principalAmount: raw.principalAmount!,
      outstandingAmount: raw.outstandingAmount!,
      interestRate: raw.interestRate!,
      tenureMonths: raw.tenureMonths!,
      emiAmount: raw.emiAmount!,
      startDate: raw.startDate!,
      dueDay: raw.dueDay!,
      notes: raw.notes || undefined,
    };
    const op = this.editingId()
      ? this.debtService.update(this.editingId()!, payload as any)
      : this.debtService.create(payload as any);

    op.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.closeModal();
        this.toast.success(this.editingId() ? 'Loan updated!' : 'Loan added!');
        this.load();
      },
      error: () => { this.isSaving.set(false); this.toast.error('Failed to save loan'); },
    });
  }

  markClosed(id: string): void {
    this.debtService.update(id, { status: 'closed' } as any).subscribe({
      next: () => { this.toast.success('Loan marked as closed! 🎉'); this.load(); },
      error: () => this.toast.error('Failed to update'),
    });
  }

  deleteDebt(id: string): void {
    this.debtService.delete(id).subscribe({
      next: () => { this.toast.success('Loan removed'); this.load(); },
      error: () => this.toast.error('Failed to delete'),
    });
  }
}

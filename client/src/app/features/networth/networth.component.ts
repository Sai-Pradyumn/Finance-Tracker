import {
  Component, inject, signal, computed, OnInit, OnDestroy, AfterViewInit, ElementRef, ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { Observable, of } from 'rxjs';
import { Chart, registerables } from 'chart.js';
import {
  NetworthService, NetworthSummary, NetworthEntry,
  ASSET_CATEGORIES, LIABILITY_CATEGORIES,
} from './networth.service';
import { ToastService } from '../../core/services/toast.service';
import { ThemeService } from '../../core/services/theme.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { RawQuery } from '../../core/services/list-query.util';
import { ListResult, ListSummary } from '../../shared/types/index';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { BannerHeroComponent, BannerKpi } from '../../shared/components/banner-hero/banner-hero.component';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';

Chart.register(...registerables);

@Component({
  selector: 'app-networth',
  standalone: true,
  imports: [FormsModule, DecimalPipe, CurrencyFormatPipe, BannerHeroComponent, TooltipDirective, ClickableDirective],
  providers: [CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ── Hero Banner ── -->
      <app-banner-hero [gradient]="netWorthBannerBg()" [hasCustomLeft]="true" [kpis]="bannerKpis()">
        <div bannerLeft>
          <span class="nw-banner-eyebrow">Plan &amp; Grow · Net Worth</span>
          <div class="nw-banner-label">Total Net Worth</div>
          @if (isLoading()) {
            <div class="shimmer h-12 w-48 rounded-xl mb-2"></div>
          } @else {
            <div class="nw-banner-amount nw-banner-amount--hover">
              {{ summary()?.netWorth | currencyFormat }}
            </div>
          }
          <p class="nw-banner-status">
            {{ (summary()?.netWorth ?? 0) >= 0 ? '↑ You are building wealth' : '↓ Liabilities exceed assets' }}
          </p>
        </div>
        @if (!modalOpen()) {
          <button bannerRight class="bh-cta-pill" (click)="openModal('asset')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            Add Entry
          </button>
        }
      </app-banner-hero>

      <!-- ── Inline Add / Edit Form ── -->
      @if (modalOpen()) {
        <div class="ft-card animate-scale-in">
          <div class="ft-section-head" style="padding-bottom:1rem;margin-bottom:1rem;border-bottom:1px solid var(--color-border);">
            <div>
              <span class="ft-page-eyebrow" style="color:#10B981;">Net Worth</span>
              <div class="ft-section-title" style="margin-top:0.25rem;">{{ editingEntry() ? 'Edit Entry' : (modalType() === 'asset' ? 'Add Asset' : 'Add Liability') }}</div>
            </div>
            <button (click)="closeModal()" class="ft-back-btn">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <!-- Type toggle (only when adding) -->
          @if (!editingEntry()) {
            <div class="flex gap-2 mb-5 p-1 rounded-xl" style="background:var(--color-bg);">
              <button (click)="modalType.set('asset')"
                class="flex-1 py-2 rounded-lg text-sm font-semibold transition-all duration-200"
                [style.background]="modalType() === 'asset' ? 'linear-gradient(135deg,#10B981,#059669)' : 'transparent'"
                [style.color]="modalType() === 'asset' ? '#fff' : 'var(--color-text-muted)'">
                Asset
              </button>
              <button (click)="modalType.set('liability')"
                class="flex-1 py-2 rounded-lg text-sm font-semibold transition-all duration-200"
                [style.background]="modalType() === 'liability' ? 'linear-gradient(135deg,#EF4444,#DC2626)' : 'transparent'"
                [style.color]="modalType() === 'liability' ? '#fff' : 'var(--color-text-muted)'">
                Liability
              </button>
            </div>
          }

          <div class="flex flex-col gap-4">
            <!-- Category -->
            @if (!editingEntry()) {
              <div class="ft-field">
                <label class="ft-label">Category</label>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  @for (cat of currentCategories(); track cat.value) {
                    <button
                      (click)="form.category = cat.value"
                      class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all duration-150 text-left"
                      [style.background]="form.category === cat.value ? cat.color + '18' : 'var(--color-bg)'"
                      [style.border]="form.category === cat.value ? '1.5px solid ' + cat.color : '1.5px solid var(--color-border)'"
                      [style.color]="form.category === cat.value ? cat.color : 'var(--color-text-secondary)'">
                      <span>{{ cat.icon }}</span>
                      <span class="truncate text-xs">{{ cat.label }}</span>
                    </button>
                  }
                </div>
              </div>
            }

            <!-- Name -->
            <div class="ft-field">
              <label class="ft-label">Name *</label>
              <input [(ngModel)]="form.name" type="text" placeholder="e.g. SBI Savings Account" class="ft-input" />
            </div>

            <!-- Value -->
            <div class="ft-field">
              <label class="ft-label">Value (₹) *</label>
              <input [(ngModel)]="form.value" type="number" min="0" placeholder="0" class="ft-input"
                style="font-family:'JetBrains Mono',monospace;" />
            </div>

            <!-- Note -->
            <div class="ft-field">
              <label class="ft-label">Note <span style="color:var(--color-text-muted);font-weight:400;">(optional)</span></label>
              <input [(ngModel)]="form.note" type="text" placeholder="e.g. Emergency fund" class="ft-input" />
            </div>
          </div>

          <div class="flex gap-3 mt-5 pt-4" style="border-top:1px solid var(--color-border);">
            <button (click)="closeModal()" class="btn btn-secondary flex-1 justify-center">Cancel</button>
            <button (click)="saveEntry()" [disabled]="isSaving()"
              class="btn btn-primary flex-1 justify-center"
              [style.background]="modalType() === 'asset' ? '#10B981' : '#EF4444'"
              style="box-shadow:0 4px 16px rgba(0,0,0,0.2);">
              @if (isSaving()) {
                <span class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full inline-block" style="animation:spin 0.7s linear infinite;"></span>
              } @else {
                {{ isSaving() ? 'Saving…' : (editingEntry() ? 'Update Entry' : 'Save Entry') }}
              }
            </button>
          </div>
        </div>
      }

      <!-- ── Ratio Bar ── -->
      @if (!isLoading() && summary()) {
        <div class="ft-card" style="padding:1rem;">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-bold" style="color:#10B981;">
              Assets {{ assetPercent() | number:'1.0-0' }}%
            </span>
            <span class="text-xs font-semibold" style="color:var(--color-text-muted);">
              Debt Ratio: {{ debtRatio() | number:'1.0-0' }}%
            </span>
            <span class="text-xs font-bold" style="color:#EF4444;">
              Liabilities {{ liabilityPercent() | number:'1.0-0' }}%
            </span>
          </div>
          <div class="flex rounded-full overflow-hidden" style="height:10px;background:var(--color-border);">
            <div style="transition:width 0.8s ease;"
              [style.width]="assetPercent() + '%'"
              [style.background]="'linear-gradient(90deg, #10B981, #059669)'">
            </div>
            <div style="transition:width 0.8s ease;"
              [style.width]="liabilityPercent() + '%'"
              [style.background]="'linear-gradient(90deg, #F97316, #EF4444)'">
            </div>
          </div>
          <div class="flex items-center gap-4 mt-2">
            <div class="flex items-center gap-1.5 text-[11px]" style="color:var(--color-text-muted);">
              <div class="w-2 h-2 rounded-full" style="background:#10B981;"></div>
              Total Assets: {{ summary()?.totalAssets | currencyFormat }}
            </div>
            <div class="flex items-center gap-1.5 text-[11px]" style="color:var(--color-text-muted);">
              <div class="w-2 h-2 rounded-full" style="background:#EF4444;"></div>
              Total Liabilities: {{ summary()?.totalLiabilities | currencyFormat }}
            </div>
          </div>
        </div>
      }

      <!-- ── Main Grid: Assets | Liabilities ── -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">

        <!-- ASSETS panel -->
        <div class="ft-card">
          <div class="ft-section-head" style="margin-bottom:1.25rem;">
            <div>
              <div class="ft-section-title">Assets</div>
              <div class="ft-section-sub">What you own</div>
            </div>
            <div class="flex items-center gap-2">
              <button (click)="openAllDrill('asset')" ftTip="View all assets"
                class="nw-total-btn"
                style="font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:800;color:#10B981;">
                {{ (summary()?.totalAssets ?? 0) | currencyFormat }}
              </button>
              <button (click)="openModal('asset')"
                class="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-200"
                style="background:rgba(16,185,129,0.1);color:#10B981;border:1px solid rgba(16,185,129,0.2);"
                ftTip="Add Asset">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
              </button>
            </div>
          </div>

          @if (isLoading()) {
            <div class="space-y-3">
              @for (i of [1,2,3]; track i) {
                <div class="shimmer h-16 rounded-xl"></div>
              }
            </div>
          } @else if (assetGroups().length === 0) {
            <div class="flex flex-col items-center justify-center py-10 text-center">
              <div class="text-4xl mb-3">🏦</div>
              <p class="text-sm font-semibold" style="color:var(--color-text-secondary);">No assets added yet</p>
              <p class="text-xs mt-1" style="color:var(--color-text-muted);">Add bank accounts, investments, property…</p>
              <button (click)="openModal('asset')" class="btn btn-primary mt-4" style="font-size:0.8125rem;">
                Add First Asset
              </button>
            </div>
          } @else {
            <div class="space-y-3">
              @for (group of assetGroups(); track group.category) {
                <div class="rounded-xl overflow-hidden" style="border:1px solid var(--color-border);">
                  <div class="flex items-center justify-between px-4 py-3 cursor-pointer"
                    style="background:rgba(16,185,129,0.04);"
                    ftClickable [attr.aria-label]="'Toggle ' + group.category + ' assets group'"
                    (click)="toggleGroup('asset-' + group.category)">
                    <div class="flex items-center gap-3">
                      <span class="text-base">{{ getCategoryMeta('asset', group.category).icon }}</span>
                      <div>
                        <div class="text-sm font-semibold" style="color:var(--color-text-primary);">{{ group.label }}</div>
                        <div class="text-[11px]" style="color:var(--color-text-muted);">{{ group.entries.length }} item{{ group.entries.length !== 1 ? 's' : '' }}</div>
                      </div>
                    </div>
                    <div class="flex items-center gap-2">
                      <span style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:700;color:#10B981;">
                        {{ group.total | currencyFormat }}
                      </span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                        stroke-linecap="round" stroke-linejoin="round" style="color:var(--color-text-muted);"
                        [style.transform]="isGroupOpen('asset-' + group.category) ? 'rotate(180deg)' : 'rotate(0deg)'"
                        class="transition-transform duration-200">
                        <polyline points="6 9 12 15 18 9"/>
                      </svg>
                    </div>
                  </div>

                  @if (isGroupOpen('asset-' + group.category)) {
                    <div class="divide-y" style="border-top:1px solid var(--color-border);">
                      @for (entry of group.entries; track entry._id) {
                        <div class="flex items-center justify-between px-4 py-2.5 group"
                          style="background:var(--color-surface);">
                          <div class="flex-1 min-w-0">
                            <div class="text-sm font-medium truncate" style="color:var(--color-text-primary);">{{ entry.name }}</div>
                            @if (entry.note) {
                              <div class="text-[11px] truncate" style="color:var(--color-text-muted);">{{ entry.note }}</div>
                            }
                          </div>
                          <div class="flex items-center gap-2 ml-3 flex-shrink-0">
                            <span style="font-family:'JetBrains Mono',monospace;font-size:0.8125rem;font-weight:600;color:var(--color-text-primary);">
                              {{ entry.value | currencyFormat }}
                            </span>
                            <button (click)="openEditModal(entry)"
                              class="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-lg flex items-center justify-center transition-all"
                              style="background:rgba(99,102,241,0.1);color:#6366F1;" ftTip="Edit">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                              </svg>
                            </button>
                            <button (click)="confirmDelete(entry)"
                              class="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-lg flex items-center justify-center transition-all"
                              style="background:rgba(239,68,68,0.1);color:#EF4444;" ftTip="Delete">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
                                <path d="M10 11v6"/><path d="M14 11v6"/>
                              </svg>
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>

        <!-- LIABILITIES panel -->
        <div class="ft-card">
          <div class="ft-section-head" style="margin-bottom:1.25rem;">
            <div>
              <div class="ft-section-title">Liabilities</div>
              <div class="ft-section-sub">What you owe</div>
            </div>
            <div class="flex items-center gap-2">
              <button (click)="openAllDrill('liability')" ftTip="View all liabilities"
                class="nw-total-btn"
                style="font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:800;color:#EF4444;">
                {{ (summary()?.totalLiabilities ?? 0) | currencyFormat }}
              </button>
              <button (click)="openModal('liability')"
                class="w-7 h-7 rounded-lg flex items-center justify-center transition-all duration-200"
                style="background:rgba(239,68,68,0.1);color:#EF4444;border:1px solid rgba(239,68,68,0.2);"
                ftTip="Add Liability">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
              </button>
            </div>
          </div>

          @if (isLoading()) {
            <div class="space-y-3">
              @for (i of [1,2]; track i) {
                <div class="shimmer h-16 rounded-xl"></div>
              }
            </div>
          } @else if (liabilityGroups().length === 0) {
            <div class="flex flex-col items-center justify-center py-10 text-center">
              <div class="text-4xl mb-3">🎉</div>
              <p class="text-sm font-semibold" style="color:var(--color-text-secondary);">No liabilities!</p>
              <p class="text-xs mt-1" style="color:var(--color-text-muted);">Add loans, credit card balances…</p>
              <button (click)="openModal('liability')" class="btn mt-4" style="font-size:0.8125rem;border:1px solid var(--color-border);color:var(--color-text-secondary);">
                Add Liability
              </button>
            </div>
          } @else {
            <div class="space-y-3">
              @for (group of liabilityGroups(); track group.category) {
                <div class="rounded-xl overflow-hidden" style="border:1px solid var(--color-border);">
                  <div class="flex items-center justify-between px-4 py-3 cursor-pointer"
                    style="background:rgba(239,68,68,0.04);"
                    ftClickable [attr.aria-label]="'Toggle ' + group.category + ' liabilities group'"
                    (click)="toggleGroup('liability-' + group.category)">
                    <div class="flex items-center gap-3">
                      <span class="text-base">{{ getCategoryMeta('liability', group.category).icon }}</span>
                      <div>
                        <div class="text-sm font-semibold" style="color:var(--color-text-primary);">{{ group.label }}</div>
                        <div class="text-[11px]" style="color:var(--color-text-muted);">{{ group.entries.length }} item{{ group.entries.length !== 1 ? 's' : '' }}</div>
                      </div>
                    </div>
                    <div class="flex items-center gap-2">
                      <span style="font-family:'JetBrains Mono',monospace;font-size:0.875rem;font-weight:700;color:#EF4444;">
                        {{ group.total | currencyFormat }}
                      </span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
                        stroke-linecap="round" stroke-linejoin="round" style="color:var(--color-text-muted);"
                        [style.transform]="isGroupOpen('liability-' + group.category) ? 'rotate(180deg)' : 'rotate(0deg)'"
                        class="transition-transform duration-200">
                        <polyline points="6 9 12 15 18 9"/>
                      </svg>
                    </div>
                  </div>

                  @if (isGroupOpen('liability-' + group.category)) {
                    <div class="divide-y" style="border-top:1px solid var(--color-border);">
                      @for (entry of group.entries; track entry._id) {
                        <div class="flex items-center justify-between px-4 py-2.5 group"
                          style="background:var(--color-surface);">
                          <div class="flex-1 min-w-0">
                            <div class="text-sm font-medium truncate" style="color:var(--color-text-primary);">{{ entry.name }}</div>
                            @if (entry.note) {
                              <div class="text-[11px] truncate" style="color:var(--color-text-muted);">{{ entry.note }}</div>
                            }
                          </div>
                          <div class="flex items-center gap-2 ml-3 flex-shrink-0">
                            <span style="font-family:'JetBrains Mono',monospace;font-size:0.8125rem;font-weight:600;color:#EF4444;">
                              {{ entry.value | currencyFormat }}
                            </span>
                            <button (click)="openEditModal(entry)"
                              class="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-lg flex items-center justify-center transition-all"
                              style="background:rgba(99,102,241,0.1);color:#6366F1;" ftTip="Edit">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2v-7"/>
                                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                              </svg>
                            </button>
                            <button (click)="confirmDelete(entry)"
                              class="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-lg flex items-center justify-center transition-all"
                              style="background:rgba(239,68,68,0.1);color:#EF4444;" ftTip="Delete">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
                                <path d="M10 11v6"/><path d="M14 11v6"/>
                              </svg>
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }
        </div>
      </div>

      <!-- ── Breakdown Chart ── -->
      @if (!isLoading() && (assetGroups().length > 0 || liabilityGroups().length > 0)) {
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">

          <!-- Asset breakdown donut -->
          <div class="ft-card">
            <div class="ft-section-head" style="margin-bottom:1.25rem;">
              <div>
                <div class="ft-section-title">Asset Breakdown</div>
                <div class="ft-section-sub">Where your wealth lives</div>
              </div>
            </div>
            @if (assetGroups().length === 0) {
              <div class="flex items-center justify-center h-40 text-3xl opacity-30">🏦</div>
            } @else {
              <div class="flex flex-col items-center">
                <div class="w-full max-w-[200px]">
                  <canvas #assetChart height="200"></canvas>
                </div>
                <p class="nw-chart-hint">Click a slice to view its accounts</p>
                <div class="grid grid-cols-2 gap-x-4 gap-y-2 mt-4 w-full">
                  @for (group of assetGroups(); track group.category) {
                    <div class="flex items-center gap-2 text-xs">
                      <div class="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                        [style.background]="getCategoryMeta('asset', group.category).color"></div>
                      <span class="truncate" style="color:var(--color-text-secondary);">{{ group.label }}</span>
                      <span class="ml-auto font-bold" style="color:var(--color-text-primary);">
                        {{ (summary()?.totalAssets ?? 0) > 0 ? ((group.total / (summary()?.totalAssets ?? 1)) * 100 | number:'1.0-0') : 0 }}%
                      </span>
                    </div>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Liability breakdown donut -->
          <div class="ft-card">
            <div class="ft-section-head" style="margin-bottom:1.25rem;">
              <div>
                <div class="ft-section-title">Liability Breakdown</div>
                <div class="ft-section-sub">What you owe and where</div>
              </div>
            </div>
            @if (liabilityGroups().length === 0) {
              <div class="flex flex-col items-center justify-center h-40 gap-2">
                <div class="text-4xl">🎉</div>
                <p class="text-sm font-semibold" style="color:var(--color-text-secondary);">No liabilities!</p>
              </div>
            } @else {
              <div class="flex flex-col items-center">
                <div class="w-full max-w-[200px]">
                  <canvas #liabilityChart height="200"></canvas>
                </div>
                <p class="nw-chart-hint">Click a slice to view its accounts</p>
                <div class="grid grid-cols-2 gap-x-4 gap-y-2 mt-4 w-full">
                  @for (group of liabilityGroups(); track group.category) {
                    <div class="flex items-center gap-2 text-xs">
                      <div class="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                        [style.background]="getCategoryMeta('liability', group.category).color"></div>
                      <span class="truncate" style="color:var(--color-text-secondary);">{{ group.label }}</span>
                      <span class="ml-auto font-bold" style="color:var(--color-text-primary);">
                        {{ (summary()?.totalLiabilities ?? 0) > 0 ? ((group.total / (summary()?.totalLiabilities ?? 1)) * 100 | number:'1.0-0') : 0 }}%
                      </span>
                    </div>
                  }
                </div>
              </div>
            }
          </div>

        </div>
      }

      <!-- ── Tips Card ── -->
      @if (!isLoading()) {
        <div class="ft-card" style="background:linear-gradient(135deg,rgba(99,102,241,0.06),rgba(139,92,246,0.06));border-color:rgba(99,102,241,0.2);">
          <div class="flex items-start gap-4">
            <div class="text-2xl flex-shrink-0 animate-float">💡</div>
            <div>
              <h3 class="text-sm font-bold mb-1" style="color:var(--color-text-primary);">{{ tipTitle() }}</h3>
              <p class="text-xs" style="color:var(--color-text-muted);line-height:1.6;">{{ tipBody() }}</p>
            </div>
          </div>
        </div>
      }

    </div>


    <!-- ════════════════════ DELETE CONFIRM ════════════════════ -->
    @if (deleteTarget()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(0,0,0,0.5);backdrop-filter:blur(4px);" (click)="deleteTarget.set(null)">
        <div class="w-full max-w-sm rounded-2xl p-6 animate-scale-in" style="background:var(--color-surface);box-shadow:0 25px 50px rgba(0,0,0,0.3);" (click)="$event.stopPropagation()">
          <div class="text-center mb-4">
            <div class="text-4xl mb-3">🗑️</div>
            <h3 class="text-base font-bold" style="color:var(--color-text-primary);">Delete "{{ deleteTarget()?.name }}"?</h3>
            <p class="text-sm mt-1" style="color:var(--color-text-muted);">This will remove it from your net worth calculation.</p>
          </div>
          <div class="flex gap-3">
            <button (click)="deleteTarget.set(null)" class="btn flex-1" style="border:1px solid var(--color-border);color:var(--color-text-secondary);">Cancel</button>
            <button (click)="doDelete()" class="btn flex-1" style="background:#EF4444;color:#fff;">Delete</button>
          </div>
        </div>
      </div>
    }

    <style>
      /* Projected bannerLeft content styles */
      .nw-banner-eyebrow { display: block; font-size: 0.625rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: rgba(255,255,255,0.65); margin-bottom: 0.5rem; }
      .nw-banner-label { font-size: 0.75rem; font-weight: 600; color: rgba(255,255,255,0.65); text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.5rem; }
      .nw-banner-amount { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 2.75rem; line-height: 1; letter-spacing: -0.04em; color: #fff; margin-bottom: 0.375rem; transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), filter 0.25s ease; cursor: default; }
      .nw-banner-amount--hover:hover { transform: scale(1.04); filter: drop-shadow(0 0 24px rgba(255,255,255,0.4)); }
      .nw-banner-status { font-size: 0.875rem; color: rgba(255,255,255,0.7); margin-top: 0.25rem; }

      .nw-total-btn {
        background: none; border: none; cursor: pointer; padding: 0.1rem 0.35rem;
        border-radius: 0.5rem; transition: background 0.15s ease, transform 0.15s ease;
      }
      .nw-total-btn:hover { background: var(--color-bg-secondary); transform: translateY(-1px); }
      .nw-chart-hint {
        font-size: 0.6875rem; color: var(--color-text-muted); margin-top: 0.5rem; text-align: center;
      }
    </style>
  `,
})
export class NetworthComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('assetChart')     assetChartRef!:     ElementRef<HTMLCanvasElement>;
  @ViewChild('liabilityChart') liabilityChartRef!: ElementRef<HTMLCanvasElement>;

  private readonly networthService = inject(NetworthService);
  private readonly toast           = inject(ToastService);
  private readonly themeService    = inject(ThemeService);
  private readonly currencyPipe    = inject(CurrencyFormatPipe);
  private readonly drill           = inject(DrillDownService);

  readonly summary   = signal<NetworthSummary | null>(null);
  readonly isLoading = signal(true);
  readonly isSaving  = signal(false);
  readonly modalOpen = signal(false);
  readonly modalType = signal<'asset' | 'liability'>('asset');
  readonly editingEntry = signal<NetworthEntry | null>(null);
  readonly deleteTarget = signal<NetworthEntry | null>(null);

  readonly bannerKpis = computed<BannerKpi[]>(() => {
    if (this.isLoading() || !this.summary()) return [];
    return [
      { label: 'Assets', value: this.currencyPipe.transform(this.summary()!.totalAssets) ?? '', color: 'rgba(160,255,220,0.95)' },
      { label: 'Liabilities', value: this.currencyPipe.transform(this.summary()!.totalLiabilities) ?? '', color: 'rgba(255,160,160,0.9)' },
    ];
  });

  private openGroups = new Set<string>();
  private assetChartInstance:     Chart | null = null;
  private liabilityChartInstance: Chart | null = null;

  form: { name: string; value: number | null; note: string; category: string } = {
    name: '', value: null, note: '', category: '',
  };

  readonly assetGroups = computed(() => {
    const s = this.summary();
    if (!s) return [];
    return Object.entries(s.assetsByCategory)
      .map(([cat, g]) => ({ category: cat, ...g }))
      .sort((a, b) => b.total - a.total);
  });

  readonly liabilityGroups = computed(() => {
    const s = this.summary();
    if (!s) return [];
    return Object.entries(s.liabilitiesByCategory)
      .map(([cat, g]) => ({ category: cat, ...g }))
      .sort((a, b) => b.total - a.total);
  });

  readonly currentCategories = computed(() =>
    this.modalType() === 'asset' ? ASSET_CATEGORIES : LIABILITY_CATEGORIES
  );

  readonly assetPercent = computed(() => {
    const s = this.summary();
    if (!s) return 50;
    const total = s.totalAssets + s.totalLiabilities;
    return total > 0 ? (s.totalAssets / total) * 100 : 100;
  });

  readonly liabilityPercent = computed(() => 100 - this.assetPercent());

  readonly debtRatio = computed(() => {
    const s = this.summary();
    if (!s || s.totalAssets === 0) return 0;
    return (s.totalLiabilities / s.totalAssets) * 100;
  });

  netWorthBannerBg(): string {
    const nw = this.summary()?.netWorth ?? 0;
    if (nw >= 0) return 'linear-gradient(135deg, #10B981 0%, #047857 100%)';
    return 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)';
  }

  getCategoryMeta(type: 'asset' | 'liability', cat: string) {
    const list = type === 'asset' ? ASSET_CATEGORIES : LIABILITY_CATEGORIES;
    return list.find(c => c.value === cat) ?? { icon: '📦', color: '#64748B', label: cat };
  }

  // ── Drill-downs: net-worth bucket / total → its underlying accounts ──
  private entryRow(e: NetworthEntry, tone: string): DrillRow {
    return {
      _id: e._id,
      title: e.name,
      amount: e.value,
      subtitle: e.note?.trim() || this.getCategoryMeta(e.type, e.category).label,
      glyph: this.getCategoryMeta(e.type, e.category).icon,
      tone,
      date: e.createdAt,
    };
  }

  /** Build a fetch that filters/sorts/paginates an in-memory set of entries. */
  private buildEntryFetch(entries: NetworthEntry[], tone: string): (params: RawQuery) => Observable<ListResult<DrillRow>> {
    return (params: RawQuery): Observable<ListResult<DrillRow>> => {
      let rows = entries.map(e => this.entryRow(e, tone));

      const q = String(params['search'] ?? '').trim().toLowerCase();
      if (q) rows = rows.filter(r =>
        r.title.toLowerCase().includes(q) ||
        (r.subtitle ?? '').toLowerCase().includes(q) ||
        String(r.amount ?? '').includes(q));

      const sortBy = String(params['sortBy'] ?? 'amount');
      const dir = params['sortOrder'] === 'asc' ? 1 : -1;
      rows.sort((a, b) => sortBy === 'title'
        ? a.title.localeCompare(b.title) * dir
        : ((a.amount ?? 0) - (b.amount ?? 0)) * dir);

      const total = rows.length;
      const values = rows.map(r => r.amount ?? 0);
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
      const items = rows.slice(start, start + limit);

      return of({ items, pagination: { total, page, limit, pages: Math.ceil(total / limit) || 0 }, summary });
    };
  }

  openBucketDrill(type: 'asset' | 'liability', category: string, label: string): void {
    const s = this.summary();
    const byCat = type === 'asset' ? s?.assetsByCategory : s?.liabilitiesByCategory;
    const entries = byCat?.[category]?.entries ?? [];
    this.drill.open({
      title: `${label} · ${type === 'asset' ? 'assets' : 'liabilities'}`,
      subtitle: `${entries.length} account${entries.length === 1 ? '' : 's'}`,
      tone: type === 'asset' ? 'teal' : 'coral',
      totalLabel: type === 'asset' ? 'Total value' : 'Total owed',
      hasPeriod: false,
      sorts: [{ value: 'amount', label: 'Value' }, { value: 'title', label: 'Name' }],
      defaultSort: 'amount',
      fetch: this.buildEntryFetch(entries, type === 'asset' ? '#10B981' : '#EF4444'),
      emptyText: 'No accounts in this bucket',
    });
  }

  openAllDrill(type: 'asset' | 'liability'): void {
    const entries = (this.summary()?.entries ?? []).filter(e => e.type === type);
    this.drill.open({
      title: type === 'asset' ? 'All assets' : 'All liabilities',
      subtitle: `${entries.length} account${entries.length === 1 ? '' : 's'}`,
      tone: type === 'asset' ? 'teal' : 'coral',
      totalLabel: type === 'asset' ? 'Total assets' : 'Total liabilities',
      hasPeriod: false,
      sorts: [{ value: 'amount', label: 'Value' }, { value: 'title', label: 'Name' }],
      defaultSort: 'amount',
      fetch: this.buildEntryFetch(entries, type === 'asset' ? '#10B981' : '#EF4444'),
      emptyText: type === 'asset' ? 'No assets yet' : 'No liabilities — nicely done!',
    });
  }

  isGroupOpen(key: string): boolean { return this.openGroups.has(key); }
  toggleGroup(key: string): void {
    if (this.openGroups.has(key)) this.openGroups.delete(key);
    else this.openGroups.add(key);
  }

  tipTitle(): string {
    const dr = this.debtRatio();
    if (dr === 0) return 'Great financial health!';
    if (dr < 30) return 'Healthy debt ratio';
    if (dr < 60) return 'Moderate debt load';
    return 'High debt relative to assets';
  }

  tipBody(): string {
    const dr = this.debtRatio();
    const nw = this.summary()?.netWorth ?? 0;
    if (dr === 0) return 'You have no liabilities. Keep building assets through investments, FDs, and savings to grow your net worth over time.';
    if (dr < 30) return `Your debt ratio is ${dr.toFixed(0)}% — well within the healthy range. Focus on growing your investment portfolio to accelerate wealth building.`;
    if (dr < 60) return `Debt is ${dr.toFixed(0)}% of your assets. Consider accelerating loan repayments or increasing investments to improve your ratio below 30%.`;
    return `Your liabilities are ${dr.toFixed(0)}% of your assets. Prioritise debt reduction — paying off high-interest liabilities first has the highest ROI.`;
  }

  openModal(type: 'asset' | 'liability'): void {
    this.editingEntry.set(null);
    this.modalType.set(type);
    this.form = { name: '', value: null, note: '', category: this.currentCategories()[0]?.value ?? '' };
    this.modalOpen.set(true);
  }

  openEditModal(entry: NetworthEntry): void {
    this.editingEntry.set(entry);
    this.modalType.set(entry.type);
    this.form = { name: entry.name, value: entry.value, note: entry.note ?? '', category: entry.category };
    this.modalOpen.set(true);
  }

  closeModal(): void { this.modalOpen.set(false); this.editingEntry.set(null); }

  confirmDelete(entry: NetworthEntry): void { this.deleteTarget.set(entry); }

  saveEntry(): void {
    if (!this.form.name.trim() || !this.form.value) {
      this.toast.error('Name and value are required');
      return;
    }
    this.isSaving.set(true);
    const payload = {
      type: this.modalType(),
      category: this.form.category,
      name: this.form.name.trim(),
      value: Number(this.form.value),
      note: this.form.note.trim() || undefined,
    };

    const editing = this.editingEntry();
    const op = editing
      ? this.networthService.updateEntry(editing._id, payload)
      : this.networthService.createEntry(payload);

    op.subscribe({
      next: () => {
        this.isSaving.set(false);
        this.closeModal();
        this.toast.success(editing ? 'Entry updated' : 'Entry added');
        this.loadSummary();
      },
      error: () => {
        this.isSaving.set(false);
        this.toast.error('Failed to save entry');
      },
    });
  }

  doDelete(): void {
    const entry = this.deleteTarget();
    if (!entry) return;
    this.networthService.deleteEntry(entry._id).subscribe({
      next: () => {
        this.deleteTarget.set(null);
        this.toast.success('Entry deleted');
        this.loadSummary();
      },
      error: () => this.toast.error('Failed to delete entry'),
    });
  }

  ngOnInit():        void { this.loadSummary(); }
  ngAfterViewInit(): void { /* charts rendered after data loads */ }
  ngOnDestroy():     void {
    this.assetChartInstance?.destroy();
    this.liabilityChartInstance?.destroy();
  }

  private loadSummary(): void {
    this.isLoading.set(true);
    this.networthService.getSummary().subscribe({
      next: data => {
        this.summary.set(data);
        this.isLoading.set(false);
        setTimeout(() => {
          this.renderAssetChart(data);
          this.renderLiabilityChart(data);
        }, 60);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load net worth data');
      },
    });
  }

  private renderAssetChart(data: NetworthSummary): void {
    const canvas = this.assetChartRef?.nativeElement;
    if (!canvas) return;
    const groups = Object.entries(data.assetsByCategory).map(([cat, g]) => ({
      category: cat, label: g.label, total: g.total, color: this.getCategoryMeta('asset', cat).color,
    }));
    if (!groups.length) return;
    this.assetChartInstance?.destroy();
    this.assetChartInstance = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: groups.map(g => g.label),
        datasets: [{
          data: groups.map(g => g.total),
          backgroundColor: groups.map(g => g.color),
          borderWidth: 3,
          borderColor: getComputedStyle(document.documentElement).getPropertyValue('--color-surface').trim() || '#fff',
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true, cutout: '68%',
        animation: { animateRotate: true, duration: 700 },
        onHover: (evt, els) => {
          const t = evt.native?.target as HTMLElement | undefined;
          if (t) t.style.cursor = els.length ? 'pointer' : 'default';
        },
        onClick: (_evt, els) => {
          if (!els.length) return;
          const g = groups[els[0]!.index];
          if (g) this.openBucketDrill('asset', g.category, g.label);
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(15,23,42,0.9)', padding: 10, cornerRadius: 10,
            callbacks: { label: ctx => ` ${ctx.label}: ₹${(ctx.parsed as number).toLocaleString('en-IN')}` },
          },
        },
      },
    });
  }

  private renderLiabilityChart(data: NetworthSummary): void {
    const canvas = this.liabilityChartRef?.nativeElement;
    if (!canvas) return;
    const groups = Object.entries(data.liabilitiesByCategory).map(([cat, g]) => ({
      category: cat, label: g.label, total: g.total, color: this.getCategoryMeta('liability', cat).color,
    }));
    if (!groups.length) return;
    this.liabilityChartInstance?.destroy();
    this.liabilityChartInstance = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: groups.map(g => g.label),
        datasets: [{
          data: groups.map(g => g.total),
          backgroundColor: groups.map(g => g.color),
          borderWidth: 3,
          borderColor: getComputedStyle(document.documentElement).getPropertyValue('--color-surface').trim() || '#fff',
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true, cutout: '68%',
        animation: { animateRotate: true, duration: 700 },
        onHover: (evt, els) => {
          const t = evt.native?.target as HTMLElement | undefined;
          if (t) t.style.cursor = els.length ? 'pointer' : 'default';
        },
        onClick: (_evt, els) => {
          if (!els.length) return;
          const g = groups[els[0]!.index];
          if (g) this.openBucketDrill('liability', g.category, g.label);
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(15,23,42,0.9)', padding: 10, cornerRadius: 10,
            callbacks: { label: ctx => ` ${ctx.label}: ₹${(ctx.parsed as number).toLocaleString('en-IN')}` },
          },
        },
      },
    });
  }
}

import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgStyle, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { map } from 'rxjs';
import { GoalService } from '../services/goal.service';
import { ToastService } from '../../../core/services/toast.service';
import { DrillDownService, DrillRow } from '../../../core/services/drill-down.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SelectDropdownComponent, SelectOption } from '../../../shared/components/select-dropdown/select-dropdown.component';
import { SearchInputComponent } from '../../../shared/components/search-input/search-input.component';
import { TooltipDirective } from '../../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../../shared/directives/clickable.directive';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../../shared/components/progress-bar/progress-bar.component';
import { BannerHeroComponent, BannerKpi } from '../../../shared/components/banner-hero/banner-hero.component';
import { Goal, GoalContribution, ConfirmDialogConfig } from '../../../shared/types/index';

const ACCENT = '#00D4AA';

@Component({
  selector: 'app-goals-list',
  standalone: true,
  imports: [
    FormsModule, NgStyle, DecimalPipe,
    SkeletonComponent, ConfirmDialogComponent,
    SelectDropdownComponent, SearchInputComponent, TooltipDirective, ClickableDirective,
    CurrencyFormatPipe, ProgressBarComponent,
    BannerHeroComponent,
  ],
  providers: [CurrencyFormatPipe],
  template: `
    <div class="ft-page stagger">

      <!-- ══ HERO BANNER ══ -->
      <app-banner-hero
        gradient="teal"
        eyebrow="Plan & Grow · Goals"
        title="Financial Goals"
        subtitle="Every big dream starts with a small, consistent step"
        [kpis]="bannerKpis()">
        <button bannerRight class="bh-cta-pill" (click)="navigateToAdd()">
          <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          New Goal
        </button>
      </app-banner-hero>

      <!-- Loading / Empty -->
      @if (isLoading()) {
        <div class="goals-grid">
          @for (i of [1,2,3,4]; track i) {
            <div class="ft-card" style="padding:1.25rem;">
              <app-skeleton variant="text" [lines]="4" />
            </div>
          }
        </div>
      } @else if (goals().length === 0) {
        <div class="ft-card">
          <div class="ft-empty">
            <div class="ft-empty-icon">⭐</div>
            <p class="ft-empty-title">No goals yet</p>
            <p class="ft-empty-sub">Set a financial goal and start building your future</p>
            <button class="btn-coral" (click)="navigateToAdd()" style="margin-top: 0.5rem;">Create Your First Goal</button>
          </div>
        </div>
      } @else {

        <!-- ══ CONTROLS BAR ══ -->
        <div class="gl-controls">
          <div class="gl-controls-search">
            <app-search-input
              [accent]="accent"
              placeholder="Search goals…"
              [ngModel]="search()"
              (searched)="search.set($event)" />
          </div>
          <div class="gl-controls-right">
            <div class="gl-control-field">
              <app-select-dropdown
                [options]="statusOptions"
                [accent]="accent"
                placeholder="All goals"
                [ngModel]="statusFilter()"
                (changed)="statusFilter.set($event)" />
            </div>
            <div class="gl-control-field">
              <app-select-dropdown
                [options]="sortOptions"
                [accent]="accent"
                [allowEmpty]="false"
                [ngModel]="sortBy()"
                (changed)="sortBy.set($event)" />
            </div>
            <button class="gl-order-btn" [ftTip]="sortOrder() === 'desc' ? 'High → Low' : 'Low → High'"
              (click)="toggleSortOrder()" aria-label="Toggle sort direction">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
                stroke-linecap="round" stroke-linejoin="round"
                [style.transform]="sortOrder() === 'asc' ? 'rotate(180deg)' : 'rotate(0deg)'"
                style="transition:transform 0.25s cubic-bezier(0.34,1.56,0.64,1);">
                <line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>
              </svg>
            </button>
          </div>
        </div>

        @if (search() || statusFilter()) {
          <div class="gl-chips">
            @if (search()) {
              <button class="gl-chip" (click)="search.set('')"><span>“{{ search() }}”</span><span class="gl-chip-x">×</span></button>
            }
            @if (statusFilter(); as st) {
              <button class="gl-chip" (click)="statusFilter.set('')"><span>{{ statusLabel(st) }}</span><span class="gl-chip-x">×</span></button>
            }
            <button class="gl-chip-clear" (click)="clearFilters()">Clear all</button>
            <span class="gl-chip-count">{{ viewGoals().length }} of {{ goals().length }}</span>
          </div>
        }

        <!-- Inline Contribute Form -->
        @if (showContributeModal() && contributingGoal()) {
          <div class="ft-card animate-scale-in" style="border-color:rgba(0,212,170,0.3);">
            <div class="contribute-modal-head">
              <div>
                <span class="ft-page-eyebrow" style="color:#00D4AA;">Contribute</span>
                <h2 class="contribute-title">Add to {{ contributingGoal()!.title }}</h2>
              </div>
              <button class="close-btn" (click)="closeContributeModal()" aria-label="Close">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>

            <!-- Goal preview -->
            <div class="contribute-goal-preview" [style.background]="(contributingGoal()!.color || '#00D4AA') + '10'" [style.border-color]="(contributingGoal()!.color || '#00D4AA') + '30'">
              <div class="contribute-goal-icon" [ngStyle]="{ background: (contributingGoal()!.color || '#00D4AA') + '20' }">
                {{ contributingGoal()!.icon || '🎯' }}
              </div>
              <div>
                <p class="contribute-goal-name">{{ contributingGoal()!.title }}</p>
                <p class="contribute-goal-remaining">
                  Remaining:
                  <span style="font-family:'JetBrains Mono',monospace; font-weight:700;">
                    {{ (contributingGoal()!.targetAmount - contributingGoal()!.currentAmount) | currencyFormat }}
                  </span>
                </p>
              </div>
            </div>

            <div class="ft-field">
              <label class="ft-label">Amount (₹) *</label>
              <input
                type="number"
                [(ngModel)]="contributeAmount"
                class="ft-input"
                placeholder="0"
                min="1"
                style="font-family:'JetBrains Mono',monospace; font-size:1.25rem; font-weight:700; text-align:center;"
              />
            </div>

            <div class="ft-field">
              <label class="ft-label">Note <span style="color:var(--color-text-muted);font-weight:400;">(optional)</span></label>
              <input type="text" [(ngModel)]="contributeNote" class="ft-input" placeholder="e.g. Bonus, monthly transfer…" maxlength="300" />
            </div>

            <div class="contribute-actions">
              <button class="btn btn-secondary flex-1" (click)="closeContributeModal()">Cancel</button>
              <button
                class="contribute-confirm-btn flex-1"
                [disabled]="!contributeAmount || contributeAmount <= 0 || isSaving()"
                [style.background]="contributingGoal()!.color || '#00D4AA'"
                (click)="onContribute()"
              >
                @if (isSaving()) {
                  <span class="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                } @else {
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 4v16m8-8H4"/>
                  </svg>
                  Add Contribution
                }
              </button>
            </div>
          </div>
        }

        @if (viewGoals().length === 0) {
          <div class="ft-card">
            <div class="ft-empty">
              <div class="ft-empty-icon">🔍</div>
              <p class="ft-empty-title">No goals match your filters</p>
              <button class="btn-coral" (click)="clearFilters()" style="margin-top: 0.5rem;">Clear filters</button>
            </div>
          </div>
        } @else {
        <!-- Goals Grid -->
        <div class="goals-grid">
          @for (goal of viewGoals(); track goal._id) {
            <div class="goal-card" [class.goal-card--done]="goal.isCompleted"
              ftClickable [attr.aria-label]="'View contributions for ' + goal.title"
              [style.--goal-color]="goal.color || '#00D4AA'"
              (click)="openContributionsDrill(goal)">

              <!-- Color accent top bar -->
              <div class="goal-accent-bar" [style.background]="goal.isCompleted ? '#10B981' : (goal.color || '#00D4AA')"></div>

              <!-- Icon glow orb -->
              <div class="goal-icon-orb" [style.background]="(goal.isCompleted ? '#10B981' : (goal.color || '#00D4AA')) + '18'">
                <span class="goal-icon">{{ goal.icon || '🎯' }}</span>
              </div>

              <!-- Title + deadline -->
              <div class="goal-head">
                <div class="goal-title-row">
                  <p class="goal-title">{{ goal.title }}</p>
                  @if (goal.isCompleted) {
                    <span class="goal-done-badge">✓ Done</span>
                  }
                </div>
                <p class="goal-deadline">
                  {{ daysRemaining(goal.deadline) > 0 ? daysRemaining(goal.deadline) + ' days left' : 'Deadline passed' }}
                  · {{ formatDate(goal.deadline) }}
                </p>
              </div>

              <!-- Progress amounts -->
              <div class="goal-amounts">
                <span class="goal-current" [style.color]="goal.isCompleted ? '#10B981' : (goal.color || '#00D4AA')">
                  {{ goal.currentAmount | currencyFormat }}
                </span>
                <span class="goal-target">of {{ goal.targetAmount | currencyFormat }}</span>
              </div>

              <!-- Progress bar -->
              <app-progress-bar
                [percentage]="goalProgress(goal)"
                [color]="goal.isCompleted ? '#10B981' : (goal.color || '#00D4AA')"
                [showLabel]="false"
                size="sm"
              />

              <!-- Progress % + to-go -->
              <div class="goal-progress-row">
                <span class="goal-pct" [style.color]="goal.isCompleted ? '#10B981' : (goal.color || '#00D4AA')">
                  {{ goalProgress(goal) | number:'1.0-0' }}% reached
                </span>
                @if (!goal.isCompleted) {
                  <span class="goal-to-go">{{ (goal.targetAmount - goal.currentAmount) | currencyFormat }} to go</span>
                }
              </div>

              <!-- On-track hint -->
              @if (monthlyNeeded(goal); as need) {
                <div class="goal-track-hint">
                  💡 Save <strong>{{ need | currencyFormat }}/mo</strong> to hit target on time
                </div>
              } @else if (!goal.isCompleted && daysRemaining(goal.deadline) <= 0) {
                <div class="goal-track-hint goal-track-hint--warn">⚠ Deadline passed — adjust target or date</div>
              }

              <!-- Actions -->
              <div class="goal-actions">
                <button (click)="$event.stopPropagation(); navigateToEdit(goal._id)" class="goal-action-btn" ftTip="Edit">✏️</button>
                @if (!goal.isCompleted) {
                  <button (click)="$event.stopPropagation(); openContributeModal(goal)" class="goal-contribute-btn"
                    [style.background]="(goal.color || '#00D4AA') + '18'"
                    [style.border-color]="(goal.color || '#00D4AA') + '40'"
                    [style.color]="goal.color || '#00D4AA'">
                    + Contribute
                  </button>
                }
                <button (click)="$event.stopPropagation(); confirmDelete(goal._id)" class="goal-action-btn" ftTip="Delete">🗑</button>
              </div>
            </div>
          }
        </div>
        }
      }

    </div>

    <!-- Confirm Delete Dialog -->
    @if (showDeleteConfirm()) {
      <app-confirm-dialog
        [config]="deleteConfig"
        (confirmed)="deleteGoal()"
        (cancelled)="showDeleteConfirm.set(false)"
      />
    }

    <style>
      /* ══ CONTROLS ══ */
      .gl-controls { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
      .gl-controls-search { flex: 1; min-width: 220px; }
      .gl-controls-right { display: flex; align-items: center; gap: 0.625rem; }
      .gl-control-field { width: 160px; }
      .gl-order-btn {
        width: 42px; height: 42px; flex-shrink: 0;
        border-radius: 0.875rem;
        display: flex; align-items: center; justify-content: center;
        border: 1.5px solid color-mix(in srgb, ${ACCENT} 18%, transparent);
        background: var(--color-surface);
        color: ${ACCENT}; cursor: pointer;
        transition: border-color 0.2s ease, transform 0.18s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s ease;
      }
      .gl-order-btn:hover {
        border-color: color-mix(in srgb, ${ACCENT} 40%, transparent);
        transform: translateY(-1px);
        box-shadow: 0 4px 16px color-mix(in srgb, ${ACCENT} 14%, transparent);
      }
      @media (max-width: 640px) {
        .gl-controls-right { width: 100%; }
        .gl-control-field { flex: 1; width: auto; }
      }
      .gl-chips { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
      .gl-chip {
        display: inline-flex; align-items: center; gap: 0.4rem;
        padding: 0.3rem 0.7rem; border-radius: 9999px;
        background: color-mix(in srgb, ${ACCENT} 10%, transparent);
        border: 1px solid color-mix(in srgb, ${ACCENT} 28%, transparent);
        color: ${ACCENT}; font-size: 0.78rem; font-weight: 600; cursor: pointer;
        transition: background 0.15s ease, transform 0.15s ease;
      }
      .gl-chip:hover { background: color-mix(in srgb, ${ACCENT} 18%, transparent); transform: translateY(-1px); }
      .gl-chip-x { font-size: 0.95rem; line-height: 1; opacity: 0.8; }
      .gl-chip-clear { font-size: 0.78rem; font-weight: 600; color: var(--color-text-muted); background: none; border: none; cursor: pointer; padding: 0.3rem 0.4rem; }
      .gl-chip-clear:hover { color: var(--color-text-primary); }
      .gl-chip-count { margin-left: auto; font-size: 0.78rem; color: var(--color-text-muted); }

      /* ══ GOALS GRID ══ */
      .goals-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 1rem;
      }

      .goal-card {
        position: relative;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: 1rem;
        padding: 1.25rem;
        display: flex;
        flex-direction: column;
        gap: 0.875rem;
        overflow: hidden;
        cursor: pointer;
        text-align: left;
        transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1),
                    box-shadow 0.25s ease,
                    border-color 0.25s ease;
      }
      .goal-card:hover {
        transform: translateY(-3px);
        box-shadow: 0 12px 40px rgba(0,0,0,0.18);
        border-color: color-mix(in srgb, var(--goal-color, #00D4AA) 30%, transparent);
      }
      .goal-card:focus-visible { outline: 2px solid var(--goal-color, #00D4AA); outline-offset: 2px; }
      .goal-card--done:hover { border-color: rgba(16,185,129,0.35) !important; }

      .goal-accent-bar {
        position: absolute;
        top: 0; left: 0; right: 0;
        height: 3px;
        border-radius: 1rem 1rem 0 0;
        transition: height 0.25s cubic-bezier(0.34,1.56,0.64,1);
      }
      .goal-card:hover .goal-accent-bar { height: 4px; }

      .goal-icon-orb {
        width: 48px; height: 48px;
        border-radius: 14px;
        display: flex; align-items: center; justify-content: center;
        transition: transform 0.3s cubic-bezier(0.34,1.56,0.64,1);
      }
      .goal-card:hover .goal-icon-orb { transform: scale(1.1) rotate(-5deg); }
      .goal-icon { font-size: 1.625rem; line-height: 1; }

      .goal-head { flex: 1; }
      .goal-title-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; }
      .goal-title { font-size: 1.0625rem; font-weight: 600; color: var(--color-text-primary); }
      .goal-done-badge { font-size: 0.6875rem; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: rgba(16,185,129,0.12); color: #10B981; border: 1px solid rgba(16,185,129,0.25); flex-shrink: 0; }
      .goal-deadline { font-size: 0.75rem; color: var(--color-text-muted); }

      .goal-amounts { display: flex; align-items: baseline; justify-content: space-between; }
      .goal-current { font-family: 'JetBrains Mono', monospace; font-size: 1.5rem; font-weight: 900; letter-spacing: -0.04em; }
      .goal-target { font-size: 0.8125rem; color: var(--color-text-muted); }

      .goal-progress-row { display: flex; align-items: center; justify-content: space-between; }
      .goal-pct { font-size: 0.75rem; font-weight: 700; }
      .goal-to-go { font-size: 0.75rem; color: var(--color-text-muted); }

      .goal-track-hint {
        font-size: 0.72rem; color: var(--color-text-muted);
        background: color-mix(in srgb, ${ACCENT} 7%, transparent);
        border: 1px solid color-mix(in srgb, ${ACCENT} 16%, transparent);
        border-radius: 0.625rem; padding: 0.35rem 0.6rem;
      }
      .goal-track-hint strong { color: var(--color-text-primary); }
      .goal-track-hint--warn {
        background: rgba(245,158,11,0.08);
        border-color: rgba(245,158,11,0.25);
        color: #b45309;
      }

      .goal-actions { display: flex; align-items: center; gap: 6px; padding-top: 0.5rem; border-top: 1px solid var(--color-border); }
      .goal-action-btn {
        width: 30px; height: 30px;
        border-radius: 8px;
        display: flex; align-items: center; justify-content: center;
        background: var(--color-surface-raised);
        border: 1px solid var(--color-border);
        cursor: pointer; font-size: 0.875rem;
        transition: background 0.15s, transform 0.18s cubic-bezier(0.34,1.56,0.64,1);
        flex-shrink: 0;
      }
      .goal-action-btn:hover { background: var(--color-surface); transform: scale(1.15); }
      .goal-contribute-btn {
        flex: 1;
        padding: 0.375rem 0.75rem;
        border-radius: 8px;
        border: 1px solid transparent;
        font-size: 0.8125rem; font-weight: 600;
        cursor: pointer;
        transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), filter 0.2s;
      }
      .goal-contribute-btn:hover { transform: translateY(-1px) scale(1.02); filter: brightness(1.1); }

      /* Contribute modal */
      .contribute-modal-head { display: flex; align-items: flex-start; justify-content: space-between; padding-bottom: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--color-border); }
      .contribute-title { font-size: 1.0625rem; font-weight: 700; color: var(--color-text-primary); margin-top: 0.125rem; }
      .close-btn { width: 32px; height: 32px; border-radius: 8px; background: var(--color-bg-secondary); border: 1px solid var(--color-border); display: flex; align-items: center; justify-content: center; cursor: pointer; color: var(--color-text-muted); transition: background 0.15s, color 0.15s; }
      .close-btn:hover { background: var(--color-surface); color: #EF4444; }
      .contribute-goal-preview { display: flex; align-items: center; gap: 0.75rem; padding: 0.875rem 1rem; border-radius: 0.875rem; border: 1px solid; margin-bottom: 1rem; }
      .contribute-goal-icon { width: 40px; height: 40px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 1.375rem; flex-shrink: 0; }
      .contribute-goal-name { font-size: 0.9375rem; font-weight: 600; color: var(--color-text-primary); }
      .contribute-goal-remaining { font-size: 0.75rem; color: var(--color-text-muted); margin-top: 2px; }
      .contribute-actions { display: flex; gap: 0.75rem; padding-top: 1rem; border-top: 1px solid var(--color-border); }
      .contribute-confirm-btn {
        display: flex; align-items: center; justify-content: center; gap: 6px;
        padding: 0.625rem 1rem;
        border-radius: 10px; border: none;
        font-size: 0.875rem; font-weight: 600; color: #fff;
        cursor: pointer;
        transition: filter 0.2s, transform 0.2s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s;
      }
      .contribute-confirm-btn:hover:not([disabled]) { filter: brightness(1.1); transform: translateY(-1px); box-shadow: 0 6px 20px rgba(0,0,0,0.2); }
      .contribute-confirm-btn[disabled] { opacity: 0.5; cursor: not-allowed; }
    </style>
  `,
})
export class GoalsListComponent implements OnInit {
  private readonly goalService = inject(GoalService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly drill = inject(DrillDownService);
  private readonly currencyPipe = inject(CurrencyFormatPipe);

  readonly accent = ACCENT;

  readonly goals = signal<Goal[]>([]);
  readonly isLoading = signal(false);
  readonly showContributeModal = signal(false);
  readonly showDeleteConfirm = signal(false);
  readonly contributingGoal = signal<Goal | null>(null);
  readonly isSaving = signal(false);

  // ── List controls ──
  readonly search = signal('');
  readonly statusFilter = signal('');
  readonly sortBy = signal('progress');
  readonly sortOrder = signal<'asc' | 'desc'>('desc');

  readonly statusOptions: SelectOption[] = [
    { value: 'active', label: 'Active', icon: '🎯' },
    { value: 'completed', label: 'Completed', icon: '✅' },
  ];
  readonly sortOptions: SelectOption[] = [
    { value: 'progress', label: 'Progress' },
    { value: 'targetAmount', label: 'Target' },
    { value: 'currentAmount', label: 'Saved' },
    { value: 'deadline', label: 'Deadline' },
    { value: 'title', label: 'Name' },
  ];

  contributeAmount: number | null = null;
  contributeNote = '';
  private goalToDelete: string | null = null;

  readonly deleteConfig: ConfirmDialogConfig = {
    title: 'Delete Goal',
    message: 'Are you sure you want to delete this goal? All progress will be lost.',
    confirmLabel: 'Delete',
    isDanger: true,
  };

  readonly activeGoals = computed(() => this.goals().filter(g => !g.isCompleted).length);
  readonly completedGoals = computed(() => this.goals().filter(g => g.isCompleted).length);
  readonly totalSaved = computed(() => this.goals().reduce((s, g) => s + g.currentAmount, 0));
  readonly totalNeeded = computed(() =>
    this.goals().filter(g => !g.isCompleted).reduce((s, g) => s + (g.targetAmount - g.currentAmount), 0)
  );

  readonly viewGoals = computed<Goal[]>(() => {
    let list = [...this.goals()];
    const q = this.search().trim().toLowerCase();
    if (q) list = list.filter(g => g.title.toLowerCase().includes(q));

    const st = this.statusFilter();
    if (st === 'active') list = list.filter(g => !g.isCompleted);
    else if (st === 'completed') list = list.filter(g => g.isCompleted);

    const key = this.sortBy();
    const dir = this.sortOrder() === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (key === 'title') {
        return a.title.toLowerCase() < b.title.toLowerCase() ? -dir : a.title.toLowerCase() > b.title.toLowerCase() ? dir : 0;
      }
      if (key === 'deadline') {
        const av = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        const bv = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
        return (av - bv) * dir;
      }
      const av = key === 'progress' ? this.goalProgress(a) : (a as unknown as Record<string, number>)[key] ?? 0;
      const bv = key === 'progress' ? this.goalProgress(b) : (b as unknown as Record<string, number>)[key] ?? 0;
      return (av - bv) * dir;
    });
    return list;
  });

  readonly bannerKpis = computed<BannerKpi[]>(() => {
    if (this.isLoading() || this.goals().length === 0) return [];
    return [
      { label: 'Active', value: String(this.activeGoals()) },
      { label: 'Completed', value: String(this.completedGoals()), color: 'rgba(160,255,220,0.95)' },
      { label: 'Total Saved', value: this.currencyPipe.transform(this.totalSaved()) ?? '' },
      { label: 'Still Needed', value: this.currencyPipe.transform(this.totalNeeded()) ?? '', color: 'rgba(255,220,120,0.9)' },
    ];
  });

  ngOnInit(): void {
    this.loadGoals();
  }

  loadGoals(): void {
    this.isLoading.set(true);
    this.goalService.getGoals().subscribe({
      next: goals => {
        this.goals.set(goals);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.error('Failed to load goals');
      },
    });
  }

  goalProgress(goal: Goal): number {
    if (goal.targetAmount === 0) return 0;
    return Math.min(100, (goal.currentAmount / goal.targetAmount) * 100);
  }

  daysRemaining(deadline: string): number {
    if (!deadline) return 1;
    const diff = new Date(deadline).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  /** Monthly amount needed to reach target by the deadline (null when N/A). */
  monthlyNeeded(goal: Goal): number | null {
    if (goal.isCompleted) return null;
    const remaining = goal.targetAmount - goal.currentAmount;
    if (remaining <= 0) return null;
    const days = this.daysRemaining(goal.deadline);
    if (days <= 0) return null;
    const months = Math.max(1, days / 30);
    return remaining / months;
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return 'No deadline';
    return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  // ── Controls ──
  toggleSortOrder(): void { this.sortOrder.update(o => (o === 'asc' ? 'desc' : 'asc')); }
  clearFilters(): void { this.search.set(''); this.statusFilter.set(''); }
  statusLabel(value: string): string { return this.statusOptions.find(o => o.value === value)?.label ?? value; }

  // ── Drill-down: goal → its contribution log ──
  private contributionRow = (c: GoalContribution): DrillRow => ({
    _id: c._id,
    title: c.note?.trim() || 'Contribution',
    amount: c.amount,
    date: c.date,
    glyph: '💰',
    tone: ACCENT,
  });

  openContributionsDrill(goal: Goal): void {
    this.drill.open({
      title: `${goal.title} · contributions`,
      subtitle: `${this.currencyPipe.transform(goal.currentAmount)} of ${this.currencyPipe.transform(goal.targetAmount)} saved`,
      tone: 'teal',
      totalLabel: 'Total contributed',
      hasPeriod: false,
      sorts: [
        { value: 'date', label: 'Date' },
        { value: 'amount', label: 'Amount' },
      ],
      defaultSort: 'date',
      fetch: params => this.goalService.getContributions(goal._id, params).pipe(
        map(res => ({ items: res.items.map(this.contributionRow), pagination: res.pagination, summary: res.summary }))),
      onRowClick: () => this.openContributeModal(goal),
      emptyText: 'No contributions logged yet — add one to start the history',
    });
  }

  navigateToAdd(): void {
    void this.router.navigate(['/goals/new']);
  }

  navigateToEdit(id: string): void {
    void this.router.navigate(['/goals', id, 'edit']);
  }

  openContributeModal(goal: Goal): void {
    this.contributingGoal.set(goal);
    this.contributeAmount = null;
    this.contributeNote = '';
    this.showContributeModal.set(true);
  }

  closeContributeModal(): void {
    this.showContributeModal.set(false);
    this.contributingGoal.set(null);
  }

  onContribute(): void {
    if (!this.contributingGoal() || !this.contributeAmount) return;
    this.isSaving.set(true);
    const note = this.contributeNote.trim();
    this.goalService.contributeToGoal(this.contributingGoal()!._id, this.contributeAmount, note || undefined).subscribe({
      next: updatedGoal => {
        this.toast.success(`Contribution added! ${updatedGoal.isCompleted ? '🎉 Goal completed!' : ''}`);
        this.closeContributeModal();
        this.loadGoals();
        this.isSaving.set(false);
      },
      error: () => {
        this.toast.error('Failed to add contribution');
        this.isSaving.set(false);
      },
    });
  }

  confirmDelete(id: string): void {
    this.goalToDelete = id;
    this.showDeleteConfirm.set(true);
  }

  deleteGoal(): void {
    if (!this.goalToDelete) return;
    this.showDeleteConfirm.set(false);
    this.goalService.deleteGoal(this.goalToDelete).subscribe({
      next: () => {
        this.toast.success('Goal deleted');
        this.loadGoals();
      },
      error: () => this.toast.error('Failed to delete goal'),
    });
    this.goalToDelete = null;
  }
}

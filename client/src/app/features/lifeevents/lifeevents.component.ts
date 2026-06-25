import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  signal,
  computed,
} from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ToastService } from '../../core/services/toast.service';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { LifeEventService, PlannedEvent } from './lifeevent.service';
import { GoalService } from '../goals/services/goal.service';

// ── Life Events Catalogue ──
interface LifeEventDef {
  id: string;
  icon: string;
  label: string;
  minCost: number;
  maxCost: number;
  description: string;
}

const LIFE_EVENTS: LifeEventDef[] = [
  { id: 'wedding',     icon: '💍', label: 'Wedding',           minCost: 800000,   maxCost: 2500000,  description: 'Venue, catering, decor, honeymoon, jewellery' },
  { id: 'baby',        icon: '👶', label: 'First Child',       minCost: 150000,   maxCost: 400000,   description: 'Hospital, equipment, first year expenses' },
  { id: 'home',        icon: '🏠', label: 'Buy a Home',        minCost: 500000,   maxCost: 2000000,  description: 'Down payment (20%) + registration + interiors' },
  { id: 'car',         icon: '🚗', label: 'Buy a Car',         minCost: 600000,   maxCost: 1500000,  description: 'On-road price + insurance + accessories' },
  { id: 'education',   icon: '🎓', label: 'Higher Education',  minCost: 400000,   maxCost: 3000000,  description: 'Tuition, hostel, books — domestic or abroad' },
  { id: 'parent_care', icon: '👴', label: 'Parent Care',       minCost: 200000,   maxCost: 800000,   description: 'Medical, assisted living, insurance' },
  { id: 'startup',     icon: '🚀', label: 'Start a Business',  minCost: 300000,   maxCost: 2000000,  description: 'Setup, working capital, marketing, team' },
  { id: 'retirement',  icon: '🌅', label: 'Early Retirement',  minCost: 10000000, maxCost: 30000000, description: 'Corpus for 25+ years at current lifestyle' },
];

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

@Component({
  selector: 'app-lifeevents',
  standalone: true,
  imports: [DecimalPipe, DatePipe, FormsModule, CurrencyFormatPipe, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Life Planning</span>
          <h1 class="ft-page-title">Life Event Planner</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Plan and save for the milestones that matter most — with realistic Indian cost estimates.</p>
        </div>
      </div>

      <!-- ── Summary Banner ── -->
      @if (plannedEvents().length > 0) {
        <div class="ft-card" style="background:linear-gradient(135deg, #FF5C5C11 0%, transparent 100%); border-color:#FF5C5C33;">
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted);">Events Planned</p>
              <p style="font-family:'JetBrains Mono',monospace; font-size:1.5rem; font-weight:800; color:var(--color-text-primary);">
                {{ plannedEvents().length }}
              </p>
            </div>
            <div>
              <p class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted);">Total Target</p>
              <p style="font-family:'JetBrains Mono',monospace; font-size:1.25rem; font-weight:800; color:#FF5C5C;">
                {{ totalTarget() | currencyFormat }}
              </p>
            </div>
            <div>
              <p class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted);">Total Saved</p>
              <p style="font-family:'JetBrains Mono',monospace; font-size:1.25rem; font-weight:800; color:#10B981;">
                {{ totalSaved() | currencyFormat }}
              </p>
            </div>
            <div>
              <p class="text-xs font-bold uppercase tracking-widest" style="color: var(--color-text-muted);">Monthly Committed</p>
              <p style="font-family:'JetBrains Mono',monospace; font-size:1.25rem; font-weight:800; color:#6366F1;">
                {{ totalMonthlyCommitted() | currencyFormat }}
              </p>
            </div>
          </div>
        </div>
      }

      <!-- ── Life Events Gallery ── -->
      <div>
        <h2 style="font-family:'Syne',sans-serif; font-weight:700; font-size:1.125rem; color:var(--color-text-primary); margin-bottom:12px;">
          Choose a Life Event to Plan
        </h2>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
          @for (ev of lifeEvents; track ev.id) {
            <button
              class="ft-card text-left"
              [style]="'cursor:pointer; transition:all 0.2s ease; border:1px solid ' + (selectedEvent()?.id === ev.id && modalOpen() ? '#FF5C5C' : 'var(--color-border)') + '; ' + (selectedEvent()?.id === ev.id && modalOpen() ? 'background:rgba(255,92,92,0.04);' : '')"
              (click)="openModal(ev)"
              (mouseenter)="!modalOpen() && ($any($event.currentTarget).style.borderColor='#FF5C5C') && ($any($event.currentTarget).style.transform='translateY(-2px)')"
              (mouseleave)="!modalOpen() && ($any($event.currentTarget).style.borderColor='var(--color-border)') && ($any($event.currentTarget).style.transform='translateY(0)')"
            >
              <div style="font-size:2rem; margin-bottom:8px;">{{ ev.icon }}</div>
              <p style="font-family:'Syne',sans-serif; font-weight:700; font-size:0.875rem; color:var(--color-text-primary); margin-bottom:4px;">{{ ev.label }}</p>
              <p class="text-xs" style="color: var(--color-text-muted);">{{ ev.description }}</p>
              <div style="margin-top:8px; display:flex; gap:4px; align-items:center;">
                <span class="text-xs" style="color: var(--color-text-muted);">
                  {{ ev.minCost / 100000 | number:'1.0-0' }}L – {{ ev.maxCost / 100000 | number:'1.0-0' }}L
                </span>
              </div>
              @if (isAlreadyPlanned(ev.id)) {
                <div class="badge mt-2" style="background:#10B98122; color:#10B981; font-size:0.65rem;">Planned ✓</div>
              }
            </button>
          }
        </div>
      </div>

      <!-- ── Inline Plan Form ── -->
      @if (modalOpen() && selectedEvent()) {
        <div class="ft-card animate-scale-in">
          <div class="flex items-center justify-between pb-4 mb-4" style="border-bottom:1px solid var(--color-border);">
            <div class="flex items-center gap-3">
              <span style="font-size:2rem;">{{ selectedEvent()!.icon }}</span>
              <div>
                <p style="font-size:0.7rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#FF5C5C;margin-bottom:2px;">Life Planning</p>
                <h2 style="font-family:'Syne',sans-serif; font-weight:800; font-size:1.25rem; color:var(--color-text-primary);letter-spacing:-0.02em;line-height:1.2;">
                  Plan: {{ selectedEvent()!.label }}
                </h2>
                <p class="text-xs" style="color: var(--color-text-muted);">{{ selectedEvent()!.description }}</p>
              </div>
            </div>
            <button (click)="closeModal()"
              class="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors"
              style="background:var(--color-bg-secondary);border:1px solid var(--color-border);color:var(--color-text-muted);"
              onmouseenter="this.style.background='var(--color-surface)'"
              onmouseleave="this.style.background='var(--color-bg-secondary)'">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <!-- Cost range display -->
          <div class="rounded-xl p-4 mb-4" style="background:var(--color-bg-secondary);border:1px solid var(--color-border);">
            <p class="text-xs font-bold uppercase tracking-widest mb-2" style="color: var(--color-text-muted);">Typical Cost Range</p>
            <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--color-text-muted); margin-bottom:4px;">
              <span>{{ selectedEvent()!.minCost | currencyFormat }}</span>
              <span>{{ selectedEvent()!.maxCost | currencyFormat }}</span>
            </div>
            <app-progress-bar [percentage]="getCostSliderPct()" color="#FF5C5C" [showLabel]="false"></app-progress-bar>
            <input type="range"
              [min]="selectedEvent()!.minCost"
              [max]="selectedEvent()!.maxCost"
              [step]="50000"
              [(ngModel)]="form.customCost"
              style="width:100%; margin-top:8px; accent-color:#FF5C5C;"
            />
            <p class="text-center text-sm font-bold mt-1" style="color:#FF5C5C; font-family:'JetBrains Mono',monospace;">
              {{ form.customCost | currencyFormat }}
            </p>
          </div>

          <!-- Form Fields -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div class="ft-field">
              <label class="ft-label">Target Date</label>
              <input class="ft-input" type="month" [(ngModel)]="form.targetDate" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Already Saved (₹)</label>
              <input class="ft-input" type="number" [(ngModel)]="form.currentSaved" placeholder="0" min="0" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Monthly Contribution (₹)</label>
              <input class="ft-input" type="number" [(ngModel)]="form.monthlyContribution" placeholder="5000" min="0" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Notes <span style="color:var(--color-text-muted);font-weight:400;">(optional)</span></label>
              <input class="ft-input" type="text" [(ngModel)]="form.notes" placeholder="E.g. targeting Dec 2026 wedding" />
            </div>
          </div>

          <!-- Projected Readiness -->
          @if (form.monthlyContribution > 0) {
            <div class="rounded-xl p-4 mb-4" style="background:rgba(99,102,241,0.06);border:1px solid rgba(99,102,241,0.2);">
              <p class="text-xs font-bold uppercase tracking-widest mb-2" style="color: var(--color-text-muted);">Projected Readiness</p>
              <p style="font-family:'JetBrains Mono',monospace; font-size:1.25rem; font-weight:800; color:#6366F1;">
                {{ projectedReadiness() }}
              </p>
              <p class="text-xs mt-1" style="color: var(--color-text-muted);">
                Saving {{ form.monthlyContribution | currencyFormat }}/mo from {{ form.currentSaved | currencyFormat }} saved
              </p>
            </div>
          }

          <div class="flex gap-3 pt-4" style="border-top:1px solid var(--color-border);">
            <button class="btn btn-secondary flex-1 justify-center" (click)="closeModal()">Cancel</button>
            <button class="btn btn-primary flex-1 justify-center" (click)="savePlannedEvent()" [disabled]="!canSave()"
              style="background:#FF5C5C;box-shadow:0 4px 16px rgba(255,92,92,0.3);">
              Save Plan
            </button>
          </div>
        </div>
      }

      <!-- ── Planned Events List ── -->
      @if (plannedEvents().length > 0) {
        <div>
          <h2 style="font-family:'Syne',sans-serif; font-weight:700; font-size:1.125rem; color:var(--color-text-primary); margin-bottom:12px;">
            Your Planned Events
          </h2>
          <div style="display:flex; flex-direction:column; gap:12px;">
            @for (pe of sortedPlannedEvents(); track pe.id) {
              <div class="ft-card" style="position:relative;">
                <div [style]="getUrgencyAccentStyle(pe)"></div>
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                  <div style="display:flex; align-items:center; gap:10px;">
                    <div style="font-size:1.75rem;">{{ getEventDef(pe.eventId)?.icon }}</div>
                    <div>
                      <p style="font-family:'Syne',sans-serif; font-weight:700; font-size:1rem; color:var(--color-text-primary);">
                        {{ getEventDef(pe.eventId)?.label }}
                      </p>
                      <p class="text-xs" style="color: var(--color-text-muted);">
                        Target: {{ pe.targetDate | date:'MMM yyyy' }} · Goal: {{ pe.customCost | currencyFormat }}
                      </p>
                    </div>
                  </div>
                  <div style="display:flex; gap:8px; align-items:center;">
                    <span class="badge"
                      [style.background]="getOnTrackColor(pe) + '22'"
                      [style.color]="getOnTrackColor(pe)">
                      {{ getOnTrackLabel(pe) }}
                    </span>
                    @if (isUrgent(pe)) {
                      <span class="badge" style="background:#FF5C5C22; color:#FF5C5C;">Urgent ⚠️</span>
                    }
                    <button class="btn btn-ghost"
                      style="padding:4px 8px; font-size:0.75rem;"
                      (click)="removePlannedEvent(pe.id)">
                      Remove
                    </button>
                  </div>
                </div>

                <!-- Progress -->
                <div style="margin-top:12px;">
                  <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
                    <span class="text-xs" style="color: var(--color-text-muted);">
                      Saved: {{ pe.currentSaved | currencyFormat }}
                    </span>
                    <span class="text-xs font-bold" style="color: var(--color-text-primary);">
                      {{ getSavedPct(pe) | number:'1.0-0' }}%
                    </span>
                  </div>
                  <app-progress-bar [percentage]="getSavedPct(pe)" [color]="getOnTrackColor(pe)" [showLabel]="false"></app-progress-bar>
                  <div style="display:flex; justify-content:space-between; margin-top:6px;">
                    <span class="text-xs" style="color: var(--color-text-muted);">
                      +{{ pe.monthlyContribution | currencyFormat }}/mo committed
                    </span>
                    <span class="text-xs" style="color: var(--color-text-muted);">
                      Readiness: {{ getReadinessDate(pe) }}
                    </span>
                  </div>
                </div>

                @if (pe.notes) {
                  <p class="text-xs mt-2" style="color: var(--color-text-muted); font-style:italic;">
                    {{ pe.notes }}
                  </p>
                }

                <!-- Add to savings CTA -->
                <button class="btn btn-ghost mt-3"
                  style="font-size:0.75rem; padding:6px 12px;"
                  (click)="addToSavingsGoal(pe)">
                  + Add to Savings Goal
                </button>
              </div>
            }
          </div>
        </div>
      } @else {
        <div class="ft-card text-center">
          <div style="font-size:3rem; margin-bottom:12px;">🗓️</div>
          <p style="font-family:'Syne',sans-serif; font-weight:700; font-size:1rem; color:var(--color-text-primary); margin-bottom:4px;">No events planned yet</p>
          <p class="text-sm" style="color: var(--color-text-muted);">Pick a life event from the gallery above to get started.</p>
        </div>
      }

    </div>

  `,
})
export class LifeeventsComponent implements OnInit, OnDestroy {
  private readonly toast = inject(ToastService);
  private readonly lifeEventService = inject(LifeEventService);
  private readonly goalService = inject(GoalService);

  readonly lifeEvents = LIFE_EVENTS;

  // ── State ──
  private _plannedEvents = signal<PlannedEvent[]>([]);
  readonly plannedEvents = computed(() => this._plannedEvents());

  readonly modalOpen = signal(false);
  readonly selectedEvent = signal<LifeEventDef | null>(null);

  form: {
    customCost: number;
    targetDate: string;
    currentSaved: number;
    monthlyContribution: number;
    notes: string;
  } = {
    customCost: 0,
    targetDate: '',
    currentSaved: 0,
    monthlyContribution: 5000,
    notes: '',
  };

  // ── Computed ──
  readonly totalTarget = computed(() =>
    this._plannedEvents().reduce((s, e) => s + e.customCost, 0)
  );
  readonly totalSaved = computed(() =>
    this._plannedEvents().reduce((s, e) => s + e.currentSaved, 0)
  );
  readonly totalMonthlyCommitted = computed(() =>
    this._plannedEvents().reduce((s, e) => s + e.monthlyContribution, 0)
  );
  readonly sortedPlannedEvents = computed(() =>
    [...this._plannedEvents()].sort(
      (a, b) => new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime()
    )
  );

  ngOnInit(): void {
    this.loadFromStorage();
  }

  ngOnDestroy(): void {}

  private loadFromStorage(): void {
    this.lifeEventService.getState().subscribe({
      next: (state) => this._plannedEvents.set(state.plannedEvents ?? []),
      error: () => { /* first run / offline: keep empty */ },
    });
  }

  private persist(): void {
    this.lifeEventService.saveState({ plannedEvents: this._plannedEvents() }).subscribe({
      error: () => this.toast.error('Could not save — please retry.'),
    });
  }

  isAlreadyPlanned(eventId: string): boolean {
    return this._plannedEvents().some(pe => pe.eventId === eventId);
  }

  openModal(ev: LifeEventDef): void {
    this.selectedEvent.set(ev);
    const existing = this._plannedEvents().find(pe => pe.eventId === ev.id);
    if (existing) {
      this.form = {
        customCost: existing.customCost,
        targetDate: existing.targetDate,
        currentSaved: existing.currentSaved,
        monthlyContribution: existing.monthlyContribution,
        notes: existing.notes ?? '',
      };
    } else {
      this.form = {
        customCost: Math.round((ev.minCost + ev.maxCost) / 2),
        targetDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
          .toISOString()
          .slice(0, 7),
        currentSaved: 0,
        monthlyContribution: 5000,
        notes: '',
      };
    }
    this.modalOpen.set(true);
  }

  closeModal(): void {
    this.modalOpen.set(false);
    this.selectedEvent.set(null);
  }

  canSave(): boolean {
    return (
      !!this.form.targetDate &&
      this.form.customCost > 0 &&
      this.form.monthlyContribution >= 0
    );
  }

  savePlannedEvent(): void {
    const ev = this.selectedEvent();
    if (!ev || !this.canSave()) return;

    const existing = this._plannedEvents().find(pe => pe.eventId === ev.id);
    if (existing) {
      this._plannedEvents.update(list =>
        list.map(pe =>
          pe.eventId === ev.id
            ? {
                ...pe,
                customCost: this.form.customCost,
                targetDate: this.form.targetDate,
                currentSaved: this.form.currentSaved,
                monthlyContribution: this.form.monthlyContribution,
                notes: this.form.notes,
              }
            : pe
        )
      );
      this.toast.success(`Updated plan for ${ev.label}`);
    } else {
      const newEvent: PlannedEvent = {
        id: uid(),
        eventId: ev.id,
        targetDate: this.form.targetDate,
        customCost: this.form.customCost,
        currentSaved: this.form.currentSaved,
        monthlyContribution: this.form.monthlyContribution,
        notes: this.form.notes,
      };
      this._plannedEvents.update(list => [...list, newEvent]);
      this.toast.success(`Added ${ev.label} to your plans`);
    }
    this.persist();
    this.closeModal();
  }

  removePlannedEvent(id: string): void {
    this._plannedEvents.update(list => list.filter(pe => pe.id !== id));
    this.persist();
    this.toast.success('Removed from planned events');
  }

  getEventDef(eventId: string): LifeEventDef | undefined {
    return LIFE_EVENTS.find(e => e.id === eventId);
  }

  getSavedPct(pe: PlannedEvent): number {
    if (pe.customCost <= 0) return 0;
    return Math.min((pe.currentSaved / pe.customCost) * 100, 100);
  }

  getMonthsRemaining(pe: PlannedEvent): number {
    const now = new Date();
    const target = new Date(pe.targetDate + '-01');
    return Math.max(
      (target.getFullYear() - now.getFullYear()) * 12 +
        (target.getMonth() - now.getMonth()),
      0
    );
  }

  isUrgent(pe: PlannedEvent): boolean {
    return this.getMonthsRemaining(pe) < 12 && this.getSavedPct(pe) < 50;
  }

  getUrgencyAccentStyle(pe: PlannedEvent): string {
    const color = this.isUrgent(pe) ? '#FF5C5C' : this.getSavedPct(pe) >= 80 ? '#10B981' : '#94a3b8';
    return `position:absolute;top:14px;right:14px;width:7px;height:7px;border-radius:50%;background:${color};box-shadow:0 0 0 3px ${color}2e,0 0 10px ${color}99;pointer-events:none;`;
  }

  getOnTrackLabel(pe: PlannedEvent): string {
    const monthsLeft = this.getMonthsRemaining(pe);
    const needed = pe.customCost - pe.currentSaved;
    if (monthsLeft <= 0) return 'Overdue';
    const required = needed / monthsLeft;
    return pe.monthlyContribution >= required ? 'On Track ✓' : 'Behind ⚠';
  }

  getOnTrackColor(pe: PlannedEvent): string {
    const monthsLeft = this.getMonthsRemaining(pe);
    const needed = pe.customCost - pe.currentSaved;
    if (monthsLeft <= 0) return '#FF5C5C';
    const required = needed / monthsLeft;
    return pe.monthlyContribution >= required ? '#10B981' : '#F59E0B';
  }

  getReadinessDate(pe: PlannedEvent): string {
    if (pe.monthlyContribution <= 0) return 'Unknown';
    const needed = Math.max(pe.customCost - pe.currentSaved, 0);
    const monthsNeeded = Math.ceil(needed / pe.monthlyContribution);
    const d = new Date();
    d.setMonth(d.getMonth() + monthsNeeded);
    return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  }

  getCostSliderPct(): number {
    const ev = this.selectedEvent();
    if (!ev) return 50;
    const range = ev.maxCost - ev.minCost;
    if (range <= 0) return 100;
    return ((this.form.customCost - ev.minCost) / range) * 100;
  }

  projectedReadiness(): string {
    const needed = Math.max(this.form.customCost - this.form.currentSaved, 0);
    if (this.form.monthlyContribution <= 0) return 'N/A';
    const monthsNeeded = Math.ceil(needed / this.form.monthlyContribution);
    const d = new Date();
    d.setMonth(d.getMonth() + monthsNeeded);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  /** Convert a planned event into a real, tracked savings Goal. */
  addToSavingsGoal(pe: PlannedEvent): void {
    const ev = this.getEventDef(pe.eventId);
    const deadline = /^\d{4}-\d{2}$/.test(pe.targetDate)
      ? new Date(`${pe.targetDate}-01T00:00:00`).toISOString()
      : pe.targetDate;
    this.goalService.createGoal({
      title: ev?.label ?? 'Life Event',
      targetAmount: pe.customCost,
      currentAmount: pe.currentSaved,
      deadline,
      icon: ev?.icon ?? '🎯',
    }).subscribe({
      next: () => this.toast.success(`${ev?.label ?? 'Event'} added to your savings goals`),
      error: () => this.toast.error('Could not create goal — please retry.'),
    });
  }
}

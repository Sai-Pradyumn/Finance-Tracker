import { Component, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe, DatePipe, TitleCasePipe } from '@angular/common';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';

interface Milestone {
  id: string;
  type: 'wealth' | 'habit' | 'life' | 'custom';
  icon: string;
  title: string;
  description: string;
  targetValue?: number;
  achievedOn?: string;
  isAchieved: boolean;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  color: string;
}

interface LifeEvent {
  id: string;
  icon: string;
  title: string;
  date: string;
  note: string;
}

const STORAGE_KEY = 'ft_milestones_v2';

const PRESET_MILESTONES: Milestone[] = [
  { id: 'first10k',   type: 'wealth', icon: '💰', title: 'First ₹10,000 Saved',       description: 'Your first savings milestone',     targetValue: 10000,    isAchieved: false, rarity: 'common',    color: '#10B981', achievedOn: undefined },
  { id: 'first1l',    type: 'wealth', icon: '🥇', title: 'First ₹1 Lakh Saved',       description: 'Six-figure savings club',          targetValue: 100000,   isAchieved: false, rarity: 'rare',      color: '#F59E0B', achievedOn: undefined },
  { id: 'first10l',   type: 'wealth', icon: '🏆', title: '₹10 Lakh Net Worth',         description: 'Elite savings milestone',          targetValue: 1000000,  isAchieved: false, rarity: 'epic',      color: '#8B5CF6', achievedOn: undefined },
  { id: 'first1cr',   type: 'wealth', icon: '👑', title: 'Crorepati!',                 description: 'Net worth crosses ₹1 Crore',       targetValue: 10000000, isAchieved: false, rarity: 'legendary', color: '#FF5C5C', achievedOn: undefined },
  { id: 'efund',      type: 'habit',  icon: '🛡️', title: 'Emergency Fund Built',       description: '6 months of expenses saved',       isAchieved: false,     rarity: 'rare',    color: '#06B6D4', achievedOn: undefined },
  { id: 'debtfree',   type: 'habit',  icon: '✂️', title: 'Debt-Free',                  description: 'Closed all loans',                 isAchieved: false,     rarity: 'epic',    color: '#10B981', achievedOn: undefined },
  { id: 'firstinvest',type: 'habit',  icon: '📈', title: 'First Investment Made',      description: 'Started growing money',            isAchieved: false,     rarity: 'common',  color: '#8B5CF6', achievedOn: undefined },
  { id: 'nospenddone',type: 'habit',  icon: '🧘', title: 'No-Spend Month Completed',   description: 'Controlled discretionary spending',isAchieved: false,     rarity: 'rare',    color: '#F59E0B', achievedOn: undefined },
  { id: 'sip1year',   type: 'habit',  icon: '🔄', title: 'SIP for 12 Months',          description: 'Consistent investor',              isAchieved: false,     rarity: 'rare',    color: '#6366F1', achievedOn: undefined },
  { id: 'savingsrate30', type: 'habit', icon: '⚡', title: '30%+ Savings Rate',       description: 'Exceptional savings discipline',    isAchieved: false,     rarity: 'epic',    color: '#EC4899', achievedOn: undefined },
];

@Component({
  selector: 'app-milestones',
  standalone: true,
  imports: [FormsModule, DatePipe, TitleCasePipe],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Financial Journal</span>
          <h1 class="ft-page-title">Financial Milestones</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Every financial win deserves recognition. Track your journey to financial freedom.</p>
        </div>
      </div>

      <!-- ══ PROGRESS SUMMARY ══ -->
      <div class="relative rounded-2xl overflow-hidden p-6 sm:p-8 text-white"
        style="background:linear-gradient(135deg,#8B5CF6 0%,#6D28D9 100%);">
        <div class="absolute pointer-events-none" style="top:-60px;right:-60px;width:300px;height:300px;border:2px solid rgba(255,255,255,0.1);border-radius:9999px;"></div>
        <div class="absolute pointer-events-none" style="bottom:-80px;left:-80px;width:320px;height:320px;border:1.5px solid rgba(255,255,255,0.07);border-radius:9999px;"></div>
        <div class="absolute inset-0 pointer-events-none" style="background-image:radial-gradient(circle,rgba(255,255,255,0.07) 1px,transparent 1px);background-size:28px 28px;"></div>

        <div class="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <p style="font-size:0.75rem;font-weight:600;color:rgba(255,255,255,0.65);letter-spacing:0.08em;text-transform:uppercase;margin-bottom:0.5rem;">Your Journey</p>
            <div style="font-family:'Syne',sans-serif;font-weight:800;font-size:2.5rem;color:#fff;letter-spacing:-0.04em;line-height:1;">
              {{ achieved() }} / {{ milestones().length }}
            </div>
            <p style="color:rgba(255,255,255,0.7);margin-top:4px;font-size:0.875rem;">Milestones achieved</p>
            <div class="mt-3 rounded-full overflow-hidden" style="width:200px;height:8px;background:rgba(255,255,255,0.2);">
              <div class="rounded-full bg-white transition-all duration-700"
                [style.width]="milestones().length > 0 ? ((achieved() / milestones().length) * 100) + '%' : '0%'"
                style="height:8px;"></div>
            </div>
          </div>
          <div class="flex items-center gap-3 flex-shrink-0">
            @for (r of ['legendary','epic','rare','common']; track r) {
              @if (countByRarity(r) > 0) {
                <div class="text-center">
                  <div style="font-family:'JetBrains Mono',monospace;font-size:1.25rem;font-weight:800;color:#fff;">{{ achievedByRarity(r) }}/{{ countByRarity(r) }}</div>
                  <div style="font-size:0.625rem;font-weight:600;color:rgba(255,255,255,0.6);text-transform:uppercase;letter-spacing:0.07em;margin-top:2px;">{{ r }}</div>
                </div>
              }
            }
          </div>
        </div>
      </div>

      <!-- ══ FILTERS ══ -->
      <div class="flex gap-2 flex-wrap">
        @for (f of filters; track f.value) {
          <button (click)="activeFilter.set(f.value)"
            class="px-4 py-2 rounded-xl text-xs font-semibold transition-all"
            [style.background]="activeFilter() === f.value ? '#FF5C5C' : 'var(--color-bg-secondary)'"
            [style.color]="activeFilter() === f.value ? '#fff' : 'var(--color-text-muted)'"
            [style.border]="activeFilter() === f.value ? 'none' : '1px solid var(--color-border)'">
            {{ f.label }}
          </button>
        }
      </div>

      <!-- ══ MILESTONES GRID ══ -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        @for (m of filteredMilestones(); track m.id) {
          <div class="ft-card transition-all duration-200 relative overflow-hidden"
            [style.opacity]="m.isAchieved ? '1' : '0.65'"
            [style.borderColor]="m.isAchieved ? m.color + '44' : ''"
            [style.background]="m.isAchieved ? m.color + '06' : ''">

            <!-- Rarity shine for legendary -->
            @if (m.rarity === 'legendary' && m.isAchieved) {
              <div class="absolute inset-0 pointer-events-none" style="background:linear-gradient(135deg,rgba(255,215,0,0.05),transparent,rgba(255,215,0,0.05));"></div>
            }

            <div class="flex items-start justify-between mb-3">
              <div class="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl flex-shrink-0"
                [style.background]="m.isAchieved ? m.color + '20' : 'var(--color-bg-secondary)'"
                [style.border]="m.isAchieved ? '1.5px solid ' + m.color + '44' : '1px solid var(--color-border)'">
                {{ m.isAchieved ? m.icon : '🔒' }}
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                  [style.background]="rarityColor(m.rarity) + '18'"
                  [style.color]="rarityColor(m.rarity)"
                  [style.border]="'1px solid ' + rarityColor(m.rarity) + '30'">
                  {{ m.rarity }}
                </span>
              </div>
            </div>

            <h3 class="text-sm font-bold mb-1" style="color:var(--color-text-primary);">{{ m.title }}</h3>
            <p class="text-xs leading-relaxed mb-3" style="color:var(--color-text-muted);">{{ m.description }}</p>

            @if (m.isAchieved && m.achievedOn) {
              <div class="text-[11px] font-semibold" [style.color]="m.color">
                ✓ Achieved {{ m.achievedOn | date:'d MMM yyyy' }}
              </div>
            } @else if (!m.isAchieved) {
              <button (click)="markAchieved(m)"
                class="text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                [style.background]="m.color + '12'"
                [style.color]="m.color"
                [style.border]="'1px solid ' + m.color + '30'">
                Mark as Achieved
              </button>
            }
          </div>
        }

        <!-- Add custom milestone card -->
        <div class="ft-card border-dashed flex flex-col items-center justify-center py-8 text-center cursor-pointer transition-all duration-200"
          style="border-color:var(--color-border-strong);"
          (click)="showAddMilestone.set(true)"
          onmouseenter="this.style.borderColor='#FF5C5C'"
          onmouseleave="this.style.borderColor=''">
          <div class="text-3xl mb-2">➕</div>
          <p class="text-sm font-semibold" style="color:var(--color-text-secondary);">Custom Milestone</p>
          <p class="text-xs mt-1" style="color:var(--color-text-muted);">Track your own goals</p>
        </div>
      </div>

      <!-- ══ LIFE EVENTS TIMELINE ══ -->
      <div class="ft-card">
        <div class="flex items-center justify-between mb-5">
          <div>
            <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.9375rem;color:var(--color-text-primary);">Life Events Timeline</h3>
            <p class="text-xs mt-0.5" style="color:var(--color-text-muted);">Log major financial life events and see how they shaped your journey</p>
          </div>
          <button (click)="showAddEvent.set(true)" class="btn btn-secondary btn-sm">+ Add Event</button>
        </div>

        @if (lifeEvents().length === 0) {
          <div class="text-center py-8">
            <div class="text-4xl mb-3">📅</div>
            <p class="text-sm font-semibold" style="color:var(--color-text-secondary);">No life events logged yet</p>
            <p class="text-xs mt-1" style="color:var(--color-text-muted);">Got a promotion? Bought a home? Got married? Log it!</p>
          </div>
        } @else {
          <div class="relative pl-6">
            <!-- Vertical line -->
            <div class="absolute left-2 top-0 bottom-0 w-0.5" style="background:var(--color-border);"></div>
            <div class="space-y-4">
              @for (ev of lifeEvents(); track ev.id) {
                <div class="relative flex gap-3">
                  <div class="absolute -left-6 top-1 w-4 h-4 rounded-full border-2 border-white flex items-center justify-center text-[10px] z-10"
                    style="background:#FF5C5C;border-color:var(--color-surface);">{{ ev.icon }}</div>
                  <div class="flex-1 p-3 rounded-xl" style="background:var(--color-bg);">
                    <div class="flex items-center justify-between">
                      <div class="text-sm font-bold" style="color:var(--color-text-primary);">{{ ev.title }}</div>
                      <button (click)="deleteEvent(ev.id)" class="text-[11px]" style="color:var(--color-text-muted);">✕</button>
                    </div>
                    <div class="text-[11px] mt-0.5" style="color:var(--color-text-muted);">{{ ev.date | date:'d MMMM yyyy' }}</div>
                    @if (ev.note) {
                      <div class="text-xs mt-1.5" style="color:var(--color-text-secondary);">{{ ev.note }}</div>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        }
      </div>

    </div>

    <!-- ══ ADD MILESTONE MODAL ══ -->
    @if (showAddMilestone()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(0,0,0,0.55);backdrop-filter:blur(4px);" (click)="showAddMilestone.set(false)">
        <div class="w-full max-w-md rounded-2xl p-6 animate-scale-in" style="background:var(--color-surface);box-shadow:0 25px 50px rgba(0,0,0,0.3);" (click)="$event.stopPropagation()">
          <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1.125rem;color:var(--color-text-primary);margin-bottom:1.25rem;">Add Custom Milestone</h2>
          <div class="space-y-3">
            <div class="ft-field">
              <label class="ft-label">Icon (emoji)</label>
              <input [(ngModel)]="newMilestone.icon" type="text" maxlength="2" class="ft-input" placeholder="🏆" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Title *</label>
              <input [(ngModel)]="newMilestone.title" type="text" class="ft-input" placeholder="e.g. First ₹50,000 invested" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Description</label>
              <input [(ngModel)]="newMilestone.description" type="text" class="ft-input" placeholder="What does this milestone mean?" />
            </div>
          </div>
          <div class="flex gap-3 mt-5">
            <button (click)="showAddMilestone.set(false)" class="btn btn-secondary flex-1 justify-center">Cancel</button>
            <button (click)="addCustomMilestone()" class="btn btn-primary flex-1 justify-center">Add Milestone</button>
          </div>
        </div>
      </div>
    }

    <!-- ══ ADD LIFE EVENT MODAL ══ -->
    @if (showAddEvent()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4" style="background:rgba(0,0,0,0.55);backdrop-filter:blur(4px);" (click)="showAddEvent.set(false)">
        <div class="w-full max-w-md rounded-2xl p-6 animate-scale-in" style="background:var(--color-surface);box-shadow:0 25px 50px rgba(0,0,0,0.3);" (click)="$event.stopPropagation()">
          <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1.125rem;color:var(--color-text-primary);margin-bottom:1.25rem;">Log Life Event</h2>
          <!-- Quick event types -->
          <div class="grid grid-cols-4 gap-2 mb-4">
            @for (et of eventTypes; track et.icon) {
              <button type="button" (click)="newEvent.icon = et.icon; newEvent.title = et.label"
                class="flex flex-col items-center gap-1 p-2 rounded-xl transition-all text-center"
                [style.background]="newEvent.icon === et.icon ? 'rgba(255,92,92,0.1)' : 'var(--color-bg-secondary)'"
                [style.border]="newEvent.icon === et.icon ? '1.5px solid #FF5C5C' : '1.5px solid transparent'">
                <span class="text-xl">{{ et.icon }}</span>
                <span class="text-[10px]" [style.color]="newEvent.icon === et.icon ? '#FF5C5C' : 'var(--color-text-muted)'">{{ et.label }}</span>
              </button>
            }
          </div>
          <div class="space-y-3">
            <div class="ft-field">
              <label class="ft-label">Title *</label>
              <input [(ngModel)]="newEvent.title" type="text" class="ft-input" placeholder="e.g. Got first job offer" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Date *</label>
              <input [(ngModel)]="newEvent.date" type="date" class="ft-input" />
            </div>
            <div class="ft-field">
              <label class="ft-label">Note <span style="color:var(--color-text-muted);font-weight:400;">(optional)</span></label>
              <input [(ngModel)]="newEvent.note" type="text" class="ft-input" placeholder="Any details…" />
            </div>
          </div>
          <div class="flex gap-3 mt-5">
            <button (click)="showAddEvent.set(false)" class="btn btn-secondary flex-1 justify-center">Cancel</button>
            <button (click)="addLifeEvent()" class="btn btn-primary flex-1 justify-center">Log Event</button>
          </div>
        </div>
      </div>
    }

    <!-- ══ CELEBRATION OVERLAY ══ -->
    @if (celebrationMilestone()) {
      <div class="fixed inset-0 z-[60] flex items-center justify-center p-4" style="background:rgba(0,0,0,0.7);backdrop-filter:blur(8px);" (click)="celebrationMilestone.set(null)">
        <div class="w-full max-w-sm rounded-2xl p-8 animate-scale-in text-center" style="background:var(--color-surface);box-shadow:0 30px 60px rgba(0,0,0,0.4);">
          <div class="text-7xl mb-4 animate-float">{{ celebrationMilestone()!.icon }}</div>
          <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.5rem;color:var(--color-text-primary);letter-spacing:-0.02em;">Milestone Unlocked!</h2>
          <p class="text-sm mt-2 font-semibold" [style.color]="celebrationMilestone()!.color">{{ celebrationMilestone()!.title }}</p>
          <p class="text-xs mt-2" style="color:var(--color-text-muted);">{{ celebrationMilestone()!.description }}</p>
          <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full mt-4 text-xs font-bold"
            [style.background]="rarityColor(celebrationMilestone()!.rarity) + '18'"
            [style.color]="rarityColor(celebrationMilestone()!.rarity)">
            ⭐ {{ celebrationMilestone()!.rarity | titlecase }} Achievement
          </div>
          <button (click)="celebrationMilestone.set(null)" class="btn btn-primary w-full mt-6">Continue Journey</button>
        </div>
      </div>
    }
  `,
})
export class MilestonesComponent implements OnInit {
  readonly milestones          = signal<Milestone[]>([...PRESET_MILESTONES]);
  readonly lifeEvents          = signal<LifeEvent[]>([]);
  readonly activeFilter        = signal('all');
  readonly showAddMilestone    = signal(false);
  readonly showAddEvent        = signal(false);
  readonly celebrationMilestone = signal<Milestone | null>(null);

  newMilestone = { icon: '🏆', title: '', description: '' };
  newEvent     = { icon: '💼', title: '', date: new Date().toISOString().split('T')[0], note: '' };

  readonly filters = [
    { value: 'all',      label: 'All' },
    { value: 'achieved', label: 'Achieved' },
    { value: 'locked',   label: 'Locked' },
    { value: 'wealth',   label: 'Wealth' },
    { value: 'habit',    label: 'Habits' },
    { value: 'custom',   label: 'Custom' },
  ];

  readonly eventTypes = [
    { icon: '💼', label: 'Job' },
    { icon: '🏠', label: 'Home' },
    { icon: '💍', label: 'Marriage' },
    { icon: '👶', label: 'Baby' },
    { icon: '🚗', label: 'Vehicle' },
    { icon: '🎓', label: 'Education' },
    { icon: '✈️', label: 'Travel' },
    { icon: '📈', label: 'Investment' },
  ];

  readonly achieved = computed(() => this.milestones().filter(m => m.isAchieved).length);

  readonly filteredMilestones = computed(() => {
    const f = this.activeFilter();
    return this.milestones().filter(m => {
      if (f === 'achieved') return m.isAchieved;
      if (f === 'locked')   return !m.isAchieved;
      if (f === 'wealth' || f === 'habit' || f === 'custom') return m.type === f;
      return true;
    });
  });

  countByRarity(r: string)    { return this.milestones().filter(m => m.rarity === r).length; }
  achievedByRarity(r: string) { return this.milestones().filter(m => m.rarity === r && m.isAchieved).length; }

  rarityColor(r: string): string {
    const map: Record<string, string> = { legendary: '#F59E0B', epic: '#8B5CF6', rare: '#06B6D4', common: '#10B981' };
    return map[r] ?? '#64748B';
  }

  markAchieved(m: Milestone): void {
    this.milestones.update(list =>
      list.map(item => item.id === m.id
        ? { ...item, isAchieved: true, achievedOn: new Date().toISOString() }
        : item
      )
    );
    this.celebrationMilestone.set({ ...m, isAchieved: true });
    this.persist();
  }

  addCustomMilestone(): void {
    if (!this.newMilestone.title.trim()) return;
    const m: Milestone = {
      id: 'custom_' + Date.now(),
      type: 'custom',
      icon: this.newMilestone.icon || '🎯',
      title: this.newMilestone.title,
      description: this.newMilestone.description || 'Custom milestone',
      isAchieved: false,
      rarity: 'common',
      color: '#FF5C5C',
    };
    this.milestones.update(list => [...list, m]);
    this.newMilestone = { icon: '🏆', title: '', description: '' };
    this.showAddMilestone.set(false);
    this.persist();
  }

  addLifeEvent(): void {
    if (!this.newEvent.title.trim() || !this.newEvent.date) return;
    const ev: LifeEvent = {
      id: 'ev_' + Date.now(),
      icon: this.newEvent.icon,
      title: this.newEvent.title,
      date: this.newEvent.date,
      note: this.newEvent.note,
    };
    this.lifeEvents.update(list => [ev, ...list].sort((a, b) => b.date.localeCompare(a.date)));
    this.newEvent = { icon: '💼', title: '', date: new Date().toISOString().split('T')[0], note: '' };
    this.showAddEvent.set(false);
    this.persist();
  }

  deleteEvent(id: string): void {
    this.lifeEvents.update(list => list.filter(e => e.id !== id));
    this.persist();
  }

  ngOnInit(): void { this.load(); }

  private persist(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      milestones: this.milestones(),
      lifeEvents: this.lifeEvents(),
    }));
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.milestones?.length) {
        // Merge saved state with presets (in case new presets were added)
        const saved = new Map<string, Milestone>(data.milestones.map((m: Milestone) => [m.id, m]));
        this.milestones.set([
          ...PRESET_MILESTONES.map(preset => saved.get(preset.id) ?? preset),
          ...data.milestones.filter((m: Milestone) => m.type === 'custom'),
        ]);
      }
      if (data.lifeEvents?.length) this.lifeEvents.set(data.lifeEvents);
    } catch {}
  }
}

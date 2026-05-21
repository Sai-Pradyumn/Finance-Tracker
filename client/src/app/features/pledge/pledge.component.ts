import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Pledge {
  id: string;
  title: string;
  type: 'avoid' | 'save' | 'habit';
  target?: number;
  category?: string;
  deadline: string;
  createdAt: string;
  kept: boolean | null;
  reflection?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const LS_KEY = 'ft_pledges';

const TYPE_META: Record<Pledge['type'], { label: string; icon: string; color: string; desc: string }> = {
  avoid: { label: 'Avoid',  icon: '🚫', color: '#f97316', desc: 'Stop a bad financial habit' },
  save:  { label: 'Save',   icon: '💰', color: '#10b981', desc: 'Save a target amount' },
  habit: { label: 'Build',  icon: '⚡', color: '#6366f1', desc: 'Build a positive money habit' },
};

const DEADLINE_PRESETS = [
  { label: '7 days',  days: 7 },
  { label: '14 days', days: 14 },
  { label: '30 days', days: 30 },
  { label: '60 days', days: 60 },
  { label: '90 days', days: 90 },
];

const MOTIVATIONAL_MESSAGES: Record<string, string> = {
  perfect:  'You are unstoppable! 100% pledge integrity — true financial discipline.',
  great:    'Outstanding commitment! Your future self is thanking you.',
  good:     'Solid track record. Keep building on this momentum.',
  fair:     'Room to grow — every broken pledge is a lesson. Stay committed.',
  starting: 'Your journey has just begun. Each kept pledge builds character.',
  empty:    '"The secret of getting ahead is getting started." — Mark Twain',
};

const INSPIRING_QUOTES = [
  '"A goal without a plan is just a wish." — Antoine de Saint-Exupéry',
  '"Do not save what is left after spending, but spend what is left after saving." — Warren Buffett',
  '"Wealth is not about having a lot of money; it\'s about having a lot of options." — Chris Rock',
];

// ─── Component ────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-pledge',
  standalone: true,
  imports: [FormsModule, DatePipe, DecimalPipe, CurrencyFormatPipe, ProgressBarComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Commitment Engine</span>
          <h1 class="ft-page-title">Money Pledges</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Make financial commitments and hold yourself accountable.</p>
        </div>
        <button (click)="showForm.set(true)" class="btn-coral flex items-center gap-2">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          New Pledge
        </button>
      </div>

      <!-- ═══ HERO STATS ═══ -->
      <div class="relative rounded-2xl overflow-hidden p-6 sm:p-8 text-white"
        style="background:linear-gradient(135deg,#FF5C5C 0%,#c0392b 100%);">
        <div class="absolute pointer-events-none" style="top:-50px;right:-50px;width:250px;height:250px;border:2px solid rgba(255,255,255,0.1);border-radius:9999px;"></div>
        <div class="absolute inset-0 pointer-events-none" style="background-image:radial-gradient(circle,rgba(255,255,255,0.06) 1px,transparent 1px);background-size:24px 24px;"></div>

        <div class="relative grid grid-cols-2 sm:grid-cols-4 gap-6">
          <div>
            <p style="font-size:0.7rem;font-weight:600;color:rgba(255,255,255,0.6);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.25rem;">Integrity</p>
            <div style="font-family:'JetBrains Mono',monospace;font-size:2.25rem;font-weight:800;color:#fff;line-height:1;">
              {{ integrityPct() | number:'1.0-0' }}%
            </div>
          </div>
          <div>
            <p style="font-size:0.7rem;font-weight:600;color:rgba(255,255,255,0.6);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.25rem;">Current Streak</p>
            <div style="font-family:'JetBrains Mono',monospace;font-size:2.25rem;font-weight:800;color:#fff;line-height:1;">
              {{ currentStreak() }}
            </div>
            <p style="font-size:0.75rem;color:rgba(255,255,255,0.6);">kept in a row</p>
          </div>
          <div>
            <p style="font-size:0.7rem;font-weight:600;color:rgba(255,255,255,0.6);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.25rem;">Total Pledges</p>
            <div style="font-family:'JetBrains Mono',monospace;font-size:2.25rem;font-weight:800;color:#fff;line-height:1;">
              {{ pledges().length }}
            </div>
          </div>
          <div>
            <p style="font-size:0.7rem;font-weight:600;color:rgba(255,255,255,0.6);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:0.25rem;">Savings Pledged</p>
            <div style="font-family:'JetBrains Mono',monospace;font-size:1.5rem;font-weight:800;color:#fff;line-height:1;">
              {{ totalSavingsPledged() | currencyFormat }}
            </div>
          </div>
        </div>

        <!-- Motivational message -->
        <div class="relative mt-5 pt-5" style="border-top:1px solid rgba(255,255,255,0.2);">
          <p style="font-size:0.875rem;color:rgba(255,255,255,0.85);font-style:italic;">
            {{ motivationalMessage() }}
          </p>
        </div>
      </div>

      <!-- ═══ ACTIVE PLEDGES ═══ -->
      @if (activePledges().length > 0) {
        <div>
          <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:0.75rem;">
            Active Pledges
            <span class="badge ml-2">{{ activePledges().length }}</span>
          </h2>
          <div class="space-y-3">
            @for (p of activePledges(); track p.id) {
              <div class="ft-card transition-all duration-200">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3 flex-1 min-w-0">
                    <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                      [style.background]="typeMeta(p.type).color + '15'"
                      [style.border]="'1px solid ' + typeMeta(p.type).color + '30'">
                      {{ typeMeta(p.type).icon }}
                    </div>
                    <div class="min-w-0">
                      <p class="text-sm font-semibold truncate" style="color:var(--color-text-primary);">{{ p.title }}</p>
                      <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider"
                          [style.background]="typeMeta(p.type).color + '15'"
                          [style.color]="typeMeta(p.type).color">
                          {{ typeMeta(p.type).label }}
                        </span>
                        @if (p.target) {
                          <span class="text-xs" style="color:var(--color-text-muted);">{{ p.target | currencyFormat }}</span>
                        }
                        @if (p.category) {
                          <span class="text-xs" style="color:var(--color-text-muted);">{{ p.category }}</span>
                        }
                      </div>
                    </div>
                  </div>
                  <div class="text-right flex-shrink-0">
                    @if (daysRemaining(p.deadline) > 0) {
                      <div style="font-family:'JetBrains Mono',monospace;font-weight:700;font-size:1.125rem;color:var(--color-text-primary);">
                        {{ daysRemaining(p.deadline) }}d
                      </div>
                      <div class="text-xs" style="color:var(--color-text-muted);">remaining</div>
                    } @else {
                      <div class="text-xs font-semibold" style="color:#FF5C5C;">Deadline passed</div>
                      <div class="flex gap-2 mt-2">
                        <button (click)="openReflection(p, true)"
                          class="text-xs font-semibold px-2.5 py-1 rounded-lg"
                          style="background:#10b98115;color:#10b981;border:1px solid #10b98130;">✓ Kept</button>
                        <button (click)="openReflection(p, false)"
                          class="text-xs font-semibold px-2.5 py-1 rounded-lg"
                          style="background:#FF5C5C15;color:#FF5C5C;border:1px solid #FF5C5C30;">✗ Broke</button>
                      </div>
                    }
                  </div>
                </div>

                <!-- Progress bar -->
                <div class="mt-4">
                  <div class="flex justify-between text-xs mb-1" style="color:var(--color-text-muted);">
                    <span>{{ p.createdAt | date:'d MMM' }}</span>
                    <span>{{ p.deadline | date:'d MMM yyyy' }}</span>
                  </div>
                  <app-progress-bar [percentage]="pledgeProgress(p)" [color]="typeMeta(p.type).color" [showLabel]="false"></app-progress-bar>
                  <div class="text-xs mt-1 text-right" style="color:var(--color-text-muted);">
                    {{ pledgeProgress(p) | number:'1.0-0' }}% through
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      }

      <!-- ═══ PAST PLEDGES ═══ -->
      @if (pastPledges().length > 0) {
        <div>
          <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:0.75rem;">
            Past Pledges
            <span class="badge ml-2">{{ pastPledges().length }}</span>
          </h2>
          <div class="space-y-3">
            @for (p of pastPledges(); track p.id) {
              <div class="ft-card"
                [style.borderColor]="p.kept === true ? '#10b98130' : p.kept === false ? '#FF5C5C30' : 'var(--color-border)'"
                [style.background]="p.kept === true ? '#10b98105' : p.kept === false ? '#FF5C5C05' : ''">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3">
                    <div class="w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
                      [style.background]="p.kept === true ? '#10b98115' : p.kept === false ? '#FF5C5C15' : 'var(--color-bg)'"
                      [style.border]="p.kept === true ? '1px solid #10b98130' : p.kept === false ? '1px solid #FF5C5C30' : '1px solid var(--color-border)'">
                      {{ p.kept === true ? '✅' : p.kept === false ? '❌' : typeMeta(p.type).icon }}
                    </div>
                    <div>
                      <p class="text-sm font-semibold" style="color:var(--color-text-primary);">{{ p.title }}</p>
                      <p class="text-xs mt-0.5" style="color:var(--color-text-muted);">
                        Deadline: {{ p.deadline | date:'d MMM yyyy' }}
                      </p>
                    </div>
                  </div>
                  <div class="flex-shrink-0">
                    @if (p.kept === true) {
                      <span class="text-xs font-bold px-2.5 py-1 rounded-full"
                        style="background:#10b98115;color:#10b981;border:1px solid #10b98130;">Kept ✓</span>
                    } @else if (p.kept === false) {
                      <span class="text-xs font-bold px-2.5 py-1 rounded-full"
                        style="background:#FF5C5C15;color:#FF5C5C;border:1px solid #FF5C5C30;">Broken ✗</span>
                    } @else {
                      <div class="flex gap-1">
                        <button (click)="openReflection(p, true)"
                          class="text-xs font-semibold px-2 py-1 rounded-lg"
                          style="background:#10b98115;color:#10b981;border:1px solid #10b98130;">✓ Kept</button>
                        <button (click)="openReflection(p, false)"
                          class="text-xs font-semibold px-2 py-1 rounded-lg"
                          style="background:#FF5C5C15;color:#FF5C5C;border:1px solid #FF5C5C30;">✗ Broke</button>
                      </div>
                    }
                  </div>
                </div>
                @if (p.reflection) {
                  <div class="mt-3 p-3 rounded-xl text-xs italic" style="background:var(--color-bg);color:var(--color-text-secondary);">
                    "{{ p.reflection }}"
                  </div>
                }
              </div>
            }
          </div>
        </div>
      }

      <!-- ═══ EMPTY STATE ═══ -->
      @if (pledges().length === 0) {
        <div class="ft-card text-center py-16">
          <div class="text-5xl mb-4">🤝</div>
          <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1.125rem;color:var(--color-text-primary);margin-bottom:0.5rem;">
            No pledges yet
          </h3>
          <p class="text-sm mb-2" style="color:var(--color-text-muted);">{{ randomQuote }}</p>
          <button (click)="showForm.set(true)" class="btn btn-primary mt-4">Make Your First Pledge</button>
        </div>
      }

    </div>

    <!-- ═══ CREATE PLEDGE MODAL ═══ -->
    @if (showForm()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4"
        style="background:rgba(0,0,0,0.6);backdrop-filter:blur(6px);"
        (click)="closeForm()">
        <div class="w-full max-w-lg rounded-2xl overflow-hidden"
          style="background:var(--color-surface);box-shadow:0 25px 60px rgba(0,0,0,0.35);max-height:90vh;overflow-y:auto;"
          (click)="$event.stopPropagation()">
          <div class="p-6">
            <div class="flex items-center justify-between mb-5">
              <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1.125rem;color:var(--color-text-primary);">
                Create Pledge
              </h2>
              <button (click)="closeForm()"
                class="w-8 h-8 rounded-full flex items-center justify-center text-lg"
                style="background:var(--color-bg);color:var(--color-text-muted);">✕</button>
            </div>

            <!-- Pledge type -->
            <div class="ft-field mb-4">
              <label class="ft-label">Pledge Type</label>
              <div class="grid grid-cols-3 gap-2">
                @for (t of pledgeTypes; track t.value) {
                  <button type="button" (click)="form.type = t.value"
                    class="flex flex-col items-center gap-1.5 p-3 rounded-xl transition-all"
                    [style.background]="form.type === t.value ? t.meta.color + '15' : 'var(--color-bg)'"
                    [style.border]="form.type === t.value ? '1.5px solid ' + t.meta.color : '1.5px solid var(--color-border)'">
                    <span class="text-2xl">{{ t.meta.icon }}</span>
                    <span class="text-xs font-bold" [style.color]="form.type === t.value ? t.meta.color : 'var(--color-text-muted)'">{{ t.meta.label }}</span>
                    <span class="text-[10px] text-center leading-tight" style="color:var(--color-text-muted);">{{ t.meta.desc }}</span>
                  </button>
                }
              </div>
            </div>

            <!-- Title -->
            <div class="ft-field mb-4">
              <label class="ft-label">Pledge Title *</label>
              <input [(ngModel)]="form.title" type="text" class="ft-input"
                placeholder="e.g. No impulse online shopping" />
            </div>

            <!-- Conditional fields -->
            @if (form.type === 'save') {
              <div class="ft-field mb-4">
                <label class="ft-label">Target Amount (₹)</label>
                <input [(ngModel)]="form.target" type="number" min="0" class="ft-input" placeholder="e.g. 10000" />
              </div>
            }
            @if (form.type === 'avoid') {
              <div class="ft-field mb-4">
                <label class="ft-label">Category to Avoid</label>
                <input [(ngModel)]="form.category" type="text" class="ft-input" placeholder="e.g. Eating out, Online shopping" />
              </div>
            }

            <!-- Deadline presets -->
            <div class="ft-field mb-4">
              <label class="ft-label">Deadline</label>
              <div class="flex gap-2 flex-wrap mb-2">
                @for (preset of DEADLINE_PRESETS; track preset.days) {
                  <button type="button" (click)="applyDeadlinePreset(preset.days)"
                    class="text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                    [style.background]="'var(--color-bg)'"
                    [style.border]="'1px solid var(--color-border)'"
                    [style.color]="'var(--color-text-secondary)'"
                    onmouseenter="this.style.borderColor='#FF5C5C';this.style.color='#FF5C5C'"
                    onmouseleave="this.style.borderColor='';this.style.color=''">
                    {{ preset.label }}
                  </button>
                }
              </div>
              <input [(ngModel)]="form.deadline" type="date" class="ft-input" [min]="today" />
            </div>

            <div class="flex gap-3">
              <button (click)="closeForm()" class="btn btn-ghost flex-1 justify-center"
                style="border:1px solid var(--color-border);">Cancel</button>
              <button (click)="savePledge()" class="btn btn-primary flex-1 justify-center">Make Pledge</button>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- ═══ REFLECTION MODAL ═══ -->
    @if (reflectionModal()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4"
        style="background:rgba(0,0,0,0.6);backdrop-filter:blur(6px);"
        (click)="reflectionModal.set(null)">
        <div class="w-full max-w-sm rounded-2xl p-6"
          style="background:var(--color-surface);box-shadow:0 25px 50px rgba(0,0,0,0.3);"
          (click)="$event.stopPropagation()">
          <div class="text-center mb-4">
            <div class="text-4xl mb-2">{{ reflectionModal()!.kept ? '🎉' : '💡' }}</div>
            <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);">
              {{ reflectionModal()!.kept ? 'Great job keeping your pledge!' : 'Marking pledge as broken' }}
            </h2>
            <p class="text-xs mt-1" style="color:var(--color-text-muted);">{{ reflectionModal()!.pledge.title }}</p>
          </div>
          <div class="ft-field mb-5">
            <label class="ft-label">Your Reflection <span style="color:var(--color-text-muted);font-weight:400;">(optional)</span></label>
            <textarea [(ngModel)]="reflectionText" rows="3" class="ft-input" style="resize:none;"
              [placeholder]="reflectionModal()!.kept ? 'What helped you keep it?' : 'What will you do differently?'">
            </textarea>
          </div>
          <div class="flex gap-3">
            <button (click)="reflectionModal.set(null)" class="btn btn-ghost flex-1 justify-center"
              style="border:1px solid var(--color-border);">Cancel</button>
            <button (click)="submitReflection()" class="btn btn-primary flex-1 justify-center">
              {{ reflectionModal()!.kept ? 'Confirm Kept ✓' : 'Confirm Broken ✗' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class PledgeComponent implements OnInit {
  private readonly toast = inject(ToastService);

  readonly DEADLINE_PRESETS = DEADLINE_PRESETS;

  readonly pledges    = signal<Pledge[]>([]);
  readonly showForm   = signal(false);
  readonly reflectionModal = signal<{ pledge: Pledge; kept: boolean } | null>(null);

  reflectionText = '';
  today          = new Date().toISOString().split('T')[0];
  randomQuote    = INSPIRING_QUOTES[Math.floor(Math.random() * INSPIRING_QUOTES.length)];

  form = this.blankForm();

  readonly pledgeTypes = (Object.keys(TYPE_META) as Pledge['type'][]).map(v => ({
    value: v,
    meta: TYPE_META[v],
  }));

  // ── Computed ──────────────────────────────────────────────────────────────────

  readonly activePledges = computed(() =>
    this.pledges().filter(p => p.kept === null).sort((a, b) => a.deadline.localeCompare(b.deadline))
  );

  readonly pastPledges = computed(() =>
    this.pledges().filter(p => p.kept !== null || new Date(p.deadline) < new Date())
      .sort((a, b) => b.deadline.localeCompare(a.deadline))
  );

  readonly keptPledges   = computed(() => this.pledges().filter(p => p.kept === true));
  readonly brokenPledges = computed(() => this.pledges().filter(p => p.kept === false));

  readonly integrityPct = computed(() => {
    const total = this.keptPledges().length + this.brokenPledges().length;
    if (total === 0) return 0;
    return (this.keptPledges().length / total) * 100;
  });

  readonly currentStreak = computed(() => {
    const past = [...this.pledges()]
      .filter(p => p.kept !== null)
      .sort((a, b) => b.deadline.localeCompare(a.deadline));
    let streak = 0;
    for (const p of past) {
      if (p.kept === true) streak++;
      else break;
    }
    return streak;
  });

  readonly totalSavingsPledged = computed(() =>
    this.pledges()
      .filter(p => p.type === 'save' && p.target)
      .reduce((sum, p) => sum + (p.target ?? 0), 0)
  );

  readonly motivationalMessage = computed((): string => {
    if (this.pledges().length === 0) return MOTIVATIONAL_MESSAGES['empty'];
    const pct = this.integrityPct();
    const total = this.keptPledges().length + this.brokenPledges().length;
    if (total === 0) return MOTIVATIONAL_MESSAGES['starting'];
    if (pct === 100)     return MOTIVATIONAL_MESSAGES['perfect'];
    if (pct >= 80)       return MOTIVATIONAL_MESSAGES['great'];
    if (pct >= 60)       return MOTIVATIONAL_MESSAGES['good'];
    return MOTIVATIONAL_MESSAGES['fair'];
  });

  // ── Lifecycle ─────────────────────────────────────────────────────────────────

  ngOnInit(): void { this.load(); }

  // ── Actions ───────────────────────────────────────────────────────────────────

  typeMeta(type: Pledge['type']) { return TYPE_META[type]; }

  daysRemaining(deadline: string): number {
    const diff = new Date(deadline).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / 86400000));
  }

  pledgeProgress(p: Pledge): number {
    const start = new Date(p.createdAt).getTime();
    const end   = new Date(p.deadline).getTime();
    const now   = Date.now();
    if (end <= start) return 100;
    return Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
  }

  applyDeadlinePreset(days: number): void {
    const d = new Date();
    d.setDate(d.getDate() + days);
    this.form.deadline = d.toISOString().split('T')[0];
  }

  savePledge(): void {
    if (!this.form.title.trim()) { this.toast.error('Pledge title is required.'); return; }
    if (!this.form.deadline)     { this.toast.error('Please set a deadline.'); return; }
    const pledge: Pledge = {
      id: 'p_' + Date.now(),
      title: this.form.title.trim(),
      type: this.form.type,
      target: this.form.type === 'save' ? (this.form.target || undefined) : undefined,
      category: this.form.type === 'avoid' ? (this.form.category || undefined) : undefined,
      deadline: this.form.deadline,
      createdAt: new Date().toISOString(),
      kept: null,
    };
    this.pledges.update(list => [pledge, ...list]);
    this.persist();
    this.closeForm();
    this.toast.success('Pledge created! Stay committed.');
  }

  openReflection(pledge: Pledge, kept: boolean): void {
    this.reflectionText = '';
    this.reflectionModal.set({ pledge, kept });
  }

  submitReflection(): void {
    const modal = this.reflectionModal();
    if (!modal) return;
    this.pledges.update(list =>
      list.map(p => p.id === modal.pledge.id
        ? { ...p, kept: modal.kept, reflection: this.reflectionText.trim() || undefined }
        : p
      )
    );
    this.persist();
    this.reflectionModal.set(null);
    this.toast.success(modal.kept ? 'Pledge marked as kept! Well done!' : 'Pledge recorded. Learn and improve.');
  }

  closeForm(): void {
    this.showForm.set(false);
    this.form = this.blankForm();
  }

  // ── Private ───────────────────────────────────────────────────────────────────

  private blankForm() {
    return { title: '', type: 'avoid' as Pledge['type'], target: 0, category: '', deadline: '' };
  }

  private persist(): void {
    localStorage.setItem(LS_KEY, JSON.stringify(this.pledges()));
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) this.pledges.set(JSON.parse(raw));
    } catch {}
  }
}

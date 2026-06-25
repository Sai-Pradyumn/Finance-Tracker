import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe, DatePipe } from '@angular/common';
import { ToastService } from '../../core/services/toast.service';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { CapsuleService, Capsule } from './capsule.service';

type LockDuration = 3 | 6 | 12;

@Component({
  selector: 'app-timecapsule',
  standalone: true,
  imports: [FormsModule, DecimalPipe, DatePipe, CurrencyFormatPipe, ProgressBarComponent],
  styles: [`
    @keyframes capsuleReveal {
      0%   { transform: scale(0.85) rotateX(8deg); opacity: 0; filter: blur(8px); }
      60%  { transform: scale(1.04) rotateX(-2deg); opacity: 0.9; filter: blur(0); }
      100% { transform: scale(1) rotateX(0); opacity: 1; filter: blur(0); }
    }
    .capsule-reveal {
      animation: capsuleReveal 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
    }
    .capsule-locked-blur {
      filter: blur(5px);
      user-select: none;
      pointer-events: none;
    }
    @keyframes float {
      0%, 100% { transform: translateY(0); }
      50%       { transform: translateY(-6px); }
    }
    .float-anim { animation: float 3s ease-in-out infinite; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Time Travel</span>
          <h1 class="ft-page-title">Money Time Capsule</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">Write letters to your future self with financial predictions</p>
        </div>
        <button class="btn-coral flex items-center gap-2" (click)="showCreate = !showCreate">
          <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Create Capsule
        </button>
      </div>

      <!-- ── Stats row ── -->
      <div class="grid grid-cols-3 gap-4">
        <div class="ft-card" style="text-align: center;">
          <p style="font-size: 2rem; margin-bottom: 4px;">⏳</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.375rem; font-weight: 700; color: var(--color-text-primary);">{{ lockedCount() }}</p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 2px;">Locked</p>
        </div>
        <div class="ft-card" style="text-align: center;">
          <p style="font-size: 2rem; margin-bottom: 4px;">🔓</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.375rem; font-weight: 700; color: #22c55e;">{{ unlockedCount() }}</p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 2px;">Unlocked</p>
        </div>
        <div class="ft-card" style="text-align: center;">
          <p style="font-size: 2rem; margin-bottom: 4px;">✉️</p>
          <p style="font-family: 'JetBrains Mono', monospace; font-size: 1.375rem; font-weight: 700; color: var(--color-text-primary);">{{ capsules().length }}</p>
          <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 2px;">Total</p>
        </div>
      </div>

      <!-- ── Create Capsule Form ── -->
      @if (showCreate) {
        <div class="ft-card" style="border: 1px solid rgba(255,92,92,0.3);">
          <h2 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1.0625rem; color: var(--color-text-primary); margin-bottom: 1.25rem;">
            ✉️ Write a Letter to Future You
          </h2>

          <div style="display: flex; flex-direction: column; gap: 1rem;">

            <div class="ft-field">
              <label class="ft-label">Capsule Title</label>
              <input class="ft-input" placeholder="e.g. My 2026 Financial Predictions" [(ngModel)]="form.title" />
            </div>

            <div class="ft-field">
              <label class="ft-label">Letter to Future Self</label>
              <textarea class="ft-input" rows="5"
                style="resize: vertical; font-family: 'Inter', sans-serif; line-height: 1.6;"
                placeholder="Dear future me, right now it's {{ todayDisplay() }}. Here's what I hope for you financially..."
                [(ngModel)]="form.message"></textarea>
            </div>

            <div style="padding: 1rem; background: var(--color-bg); border-radius: 12px; border: 1px solid var(--color-border);">
              <p style="font-size: 0.8rem; font-weight: 600; color: var(--color-text-secondary); margin-bottom: 0.875rem; letter-spacing: 0.02em;">📊 Financial Predictions</p>

              <div style="display: grid; gap: 0.875rem;">
                <div class="ft-field" style="margin: 0;">
                  <label class="ft-label">Savings Target by unlock date (₹)</label>
                  <input class="ft-input" type="number" placeholder="500000" [(ngModel)]="form.predictions.savingsTarget" min="0" />
                </div>

                <div class="ft-field" style="margin: 0;">
                  <label class="ft-label">Top Financial Goal</label>
                  <input class="ft-input" placeholder="e.g. Buy a car, Emergency fund of ₹3L" [(ngModel)]="form.predictions.topGoal" />
                </div>

                <div class="ft-field" style="margin: 0;">
                  <label class="ft-label">One Habit I Wish to Stop</label>
                  <input class="ft-input" placeholder="e.g. Impulsive online shopping" [(ngModel)]="form.predictions.wishToStop" />
                </div>
              </div>
            </div>

            <div class="ft-field">
              <label class="ft-label">Lock Duration</label>
              <div style="display: flex; gap: 0.625rem;">
                @for (opt of lockOptions; track opt.months) {
                  <button (click)="form.lockMonths = opt.months"
                    style="flex: 1; padding: 0.75rem; border-radius: 10px; border: 2px solid; cursor: pointer; transition: all 0.15s; text-align: center;"
                    [style.border-color]="form.lockMonths === opt.months ? '#FF5C5C' : 'var(--color-border)'"
                    [style.background]="form.lockMonths === opt.months ? 'rgba(255,92,92,0.08)' : 'transparent'"
                    [style.color]="form.lockMonths === opt.months ? '#FF5C5C' : 'var(--color-text-secondary)'">
                    <p style="font-family: 'JetBrains Mono', monospace; font-weight: 700; font-size: 1.125rem;">{{ opt.months }}</p>
                    <p style="font-size: 0.7rem; margin-top: 2px;">months</p>
                  </button>
                }
              </div>
              <p style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 0.5rem;">
                Unlocks on: <strong style="color: var(--color-text-secondary); font-family: 'JetBrains Mono', monospace;">{{ unlockPreview() }}</strong>
              </p>
            </div>
          </div>

          <div class="flex gap-3 mt-5">
            <button class="btn btn-primary" [disabled]="isSaving()" (click)="createCapsule()">
              @if (isSaving()) { Sealing… } @else { 🔒 Seal Capsule }
            </button>
            <button class="btn btn-ghost" (click)="cancelCreate()">Cancel</button>
          </div>
        </div>
      }

      <!-- ── Capsule List ── -->
      @if (capsules().length === 0 && !showCreate) {
        <div class="ft-card" style="text-align: center; padding: 3rem 2rem;">
          <p class="float-anim" style="font-size: 4rem; margin-bottom: 1rem;">⏳</p>
          <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; color: var(--color-text-primary); margin-bottom: 0.5rem;">No capsules yet</h3>
          <p style="color: var(--color-text-muted); font-size: 0.875rem; max-width: 320px; margin: 0 auto;">
            Create your first time capsule and write a letter to your future self with financial predictions.
          </p>
        </div>
      }

      @for (capsule of sortedCapsules(); track capsule._id) {
        <div class="ft-card"
             [class.capsule-reveal]="shouldAnimate(capsule._id)"
             [style.border]="isUnlocked(capsule) ? '1px solid rgba(34,197,94,0.35)' : '1px solid var(--color-border)'"
             [style.background]="isUnlocked(capsule) ? 'linear-gradient(135deg, rgba(34,197,94,0.04) 0%, transparent 100%)' : 'var(--color-surface)'">

          <!-- Capsule header -->
          <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1rem;">
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <div style="font-size: 2rem;">{{ isUnlocked(capsule) ? '🔓' : '🔒' }}</div>
              <div>
                <h3 style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: var(--color-text-primary);">{{ capsule.title }}</h3>
                <p style="font-size: 0.75rem; color: var(--color-text-muted);">
                  Created {{ capsule.createdAt | date:'dd MMM yyyy' }}
                </p>
              </div>
            </div>

            <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.375rem; flex-shrink: 0;">
              @if (isUnlocked(capsule)) {
                <span class="badge" style="background: rgba(34,197,94,0.15); color: #22c55e; border-color: rgba(34,197,94,0.3);">Unlocked</span>
              } @else {
                <span class="badge" style="background: rgba(255,92,92,0.1); color: #FF5C5C; border-color: rgba(255,92,92,0.25);">Locked</span>
              }
              <span style="font-size: 0.7rem; color: var(--color-text-muted);">
                Unlocks {{ capsule.unlockAt | date:'dd MMM yyyy' }}
              </span>
            </div>
          </div>

          <!-- LOCKED state -->
          @if (!isUnlocked(capsule)) {
            <div style="background: var(--color-bg); border-radius: 12px; padding: 1.25rem; border: 1px dashed var(--color-border); text-align: center;">
              <div style="font-size: 2.5rem; margin-bottom: 0.75rem;">⏳</div>
              <p style="font-family: 'JetBrains Mono', monospace; font-size: 2rem; font-weight: 700; color: var(--color-text-primary); letter-spacing: -0.02em;">
                {{ daysUntil(capsule.unlockAt) }}
              </p>
              <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">days until unlocked</p>

              <app-progress-bar [percentage]="lockProgress(capsule)" color="#FF5C5C" [showLabel]="false" style="max-width: 280px; margin: 1rem auto; display: block;"></app-progress-bar>
              <p style="font-size: 0.7rem; color: var(--color-text-muted);">{{ lockProgress(capsule) | number:'1.0-0' }}% of lock time elapsed</p>

              <div class="capsule-locked-blur" style="margin-top: 1rem; font-size: 0.875rem; color: var(--color-text-muted);">
                Your letter is hidden here... sealed with predictions and hopes for the future.
              </div>
            </div>
          }

          <!-- UNLOCKED state -->
          @if (isUnlocked(capsule)) {
            <div style="display: flex; flex-direction: column; gap: 1rem;">

              <!-- Celebration banner -->
              <div style="background: linear-gradient(135deg, rgba(34,197,94,0.12), rgba(34,197,94,0.05)); border: 1px solid rgba(34,197,94,0.25); border-radius: 10px; padding: 0.875rem 1rem; text-align: center;">
                <p style="font-size: 1.5rem; margin-bottom: 0.25rem;">🎉</p>
                <p style="font-size: 0.875rem; font-weight: 600; color: #22c55e;">Your capsule is now unlocked! See how past-you was thinking.</p>
              </div>

              <!-- Letter -->
              <div style="background: var(--color-bg); border-radius: 10px; padding: 1.25rem; border: 1px solid var(--color-border);">
                <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-muted); margin-bottom: 0.625rem;">Letter from Past You</p>
                <p style="font-size: 0.9rem; line-height: 1.7; color: var(--color-text-primary); white-space: pre-wrap; font-style: italic;">{{ capsule.message }}</p>
              </div>

              <!-- Now vs Then predictions -->
              <div style="background: var(--color-bg); border-radius: 10px; padding: 1.25rem; border: 1px solid var(--color-border);">
                <p style="font-size: 0.7rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--color-text-muted); margin-bottom: 0.875rem;">📊 Now vs Then — Predictions</p>
                <div style="display: flex; flex-direction: column; gap: 0.75rem;">

                  <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.625rem 0; border-bottom: 1px solid var(--color-border);">
                    <div>
                      <p style="font-size: 0.8rem; font-weight: 600; color: var(--color-text-secondary);">Savings Target</p>
                      <p style="font-size: 0.7rem; color: var(--color-text-muted);">Past prediction</p>
                    </div>
                    <div style="text-align: right;">
                      <p style="font-family: 'JetBrains Mono', monospace; font-size: 0.95rem; font-weight: 700; color: var(--color-text-primary);">{{ capsule.predictions.savingsTarget | currencyFormat }}</p>
                      <p style="font-size: 0.7rem; color: var(--color-text-muted);">Actual: Track in Net Worth →</p>
                    </div>
                  </div>

                  <div style="padding: 0.625rem 0; border-bottom: 1px solid var(--color-border);">
                    <p style="font-size: 0.8rem; font-weight: 600; color: var(--color-text-secondary); margin-bottom: 2px;">Top Goal</p>
                    <p style="font-size: 0.875rem; color: var(--color-text-primary);">{{ capsule.predictions.topGoal }}</p>
                  </div>

                  <div style="padding-top: 0.375rem;">
                    <p style="font-size: 0.8rem; font-weight: 600; color: var(--color-text-secondary); margin-bottom: 2px;">Habit I Wanted to Stop</p>
                    <p style="font-size: 0.875rem; color: var(--color-text-primary);">{{ capsule.predictions.wishToStop }}</p>
                  </div>
                </div>
              </div>
            </div>
          }

          <!-- Delete button -->
          <div style="margin-top: 0.875rem; display: flex; justify-content: flex-end;">
            <button (click)="deleteCapsule(capsule._id)"
              style="background: none; border: 1px solid var(--color-border); color: var(--color-text-muted); border-radius: 6px; padding: 0.25rem 0.625rem; cursor: pointer; font-size: 0.75rem;">
              Delete
            </button>
          </div>
        </div>
      }

    </div>
  `,
})
export class TimecapsuleComponent implements OnInit {
  private readonly toast = inject(ToastService);
  private readonly capsuleService = inject(CapsuleService);

  capsules = signal<Capsule[]>([]);
  showCreate = false;
  isSaving = signal(false);
  animateCapsuleIds = signal<Set<string>>(new Set());

  lockOptions: { months: LockDuration }[] = [{ months: 3 }, { months: 6 }, { months: 12 }];

  form: {
    title: string;
    message: string;
    predictions: { savingsTarget: number; topGoal: string; wishToStop: string };
    lockMonths: LockDuration;
  } = {
    title: '',
    message: '',
    predictions: { savingsTarget: 0, topGoal: '', wishToStop: '' },
    lockMonths: 6,
  };

  lockedCount = computed(() => this.capsules().filter(c => !this.isUnlocked(c)).length);
  unlockedCount = computed(() => this.capsules().filter(c => this.isUnlocked(c)).length);
  sortedCapsules = computed(() => [...this.capsules()].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));

  ngOnInit(): void {
    this.load();
  }

  private load(): void {
    this.capsuleService.getCapsules().subscribe({
      next: caps => { this.capsules.set(caps); this.checkUnlocks(); },
      error: () => this.toast.error('Failed to load your capsules'),
    });
  }

  /** Mark any capsules that have crossed their unlock date — animate, toast, persist. */
  private checkUnlocks(): void {
    const now = new Date().toISOString().slice(0, 10);
    const newlyUnlocked = this.capsules().filter(c => !c.unlocked && c.unlockAt <= now);
    if (!newlyUnlocked.length) return;

    this.capsules.update(caps => caps.map(c =>
      newlyUnlocked.some(n => n._id === c._id) ? { ...c, unlocked: true } : c
    ));
    this.animateCapsuleIds.update(s => new Set([...s, ...newlyUnlocked.map(n => n._id)]));
    this.toast.success('A time capsule has unlocked! 🎉');
    for (const c of newlyUnlocked) {
      this.capsuleService.markUnlocked(c._id).subscribe({ error: () => { /* will retry next load */ } });
    }
  }

  isUnlocked(c: Capsule): boolean {
    return c.unlocked || c.unlockAt <= new Date().toISOString().slice(0, 10);
  }

  shouldAnimate(id: string): boolean {
    return this.animateCapsuleIds().has(id);
  }

  todayDisplay(): string {
    return new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  unlockPreview(): string {
    const d = new Date();
    d.setMonth(d.getMonth() + this.form.lockMonths);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  daysUntil(isoDate: string): number {
    const diff = new Date(isoDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / 86400000));
  }

  lockProgress(c: Capsule): number {
    const total = new Date(c.unlockAt).getTime() - new Date(c.createdAt).getTime();
    const elapsed = Date.now() - new Date(c.createdAt).getTime();
    return Math.min(100, Math.max(0, (elapsed / total) * 100));
  }

  createCapsule(): void {
    if (!this.form.title.trim()) { this.toast.error('Enter a title'); return; }
    if (!this.form.message.trim()) { this.toast.error('Write your letter'); return; }
    if (!this.form.predictions.topGoal.trim()) { this.toast.error('Enter your top financial goal'); return; }
    if (this.isSaving()) return;

    this.isSaving.set(true);
    this.capsuleService.create({
      title: this.form.title.trim(),
      message: this.form.message.trim(),
      predictions: {
        savingsTarget: this.form.predictions.savingsTarget,
        topGoal: this.form.predictions.topGoal.trim(),
        wishToStop: this.form.predictions.wishToStop.trim(),
      },
      lockMonths: this.form.lockMonths,
    }).subscribe({
      next: capsule => {
        this.capsules.update(cs => [capsule, ...cs]);
        this.isSaving.set(false);
        this.cancelCreate();
        this.toast.success('Time capsule sealed! 🔒');
      },
      error: () => { this.isSaving.set(false); this.toast.error('Could not seal the capsule. Please try again.'); },
    });
  }

  cancelCreate(): void {
    this.showCreate = false;
    this.form = {
      title: '',
      message: '',
      predictions: { savingsTarget: 0, topGoal: '', wishToStop: '' },
      lockMonths: 6,
    };
  }

  deleteCapsule(id: string): void {
    const prev = this.capsules();
    this.capsules.update(cs => cs.filter(c => c._id !== id));   // optimistic
    this.animateCapsuleIds.update(s => { const n = new Set(s); n.delete(id); return n; });
    this.capsuleService.remove(id).subscribe({
      next: () => this.toast.success('Capsule deleted'),
      error: () => { this.capsules.set(prev); this.toast.error('Could not delete that capsule'); },
    });
  }
}

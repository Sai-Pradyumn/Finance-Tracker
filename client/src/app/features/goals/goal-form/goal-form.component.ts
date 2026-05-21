import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgStyle } from '@angular/common';
import { GoalService } from '../services/goal.service';
import { ToastService } from '../../../core/services/toast.service';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { FormSectionComponent } from '../../../shared/components/form-section/form-section.component';

const GOAL_ICONS = ['🏠', '🚗', '✈️', '💍', '📚', '💻', '🏋️', '🌴', '🎓', '💰', '🏖️', '🎯'];
const GOAL_COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];
const QUICK_AMOUNTS = [10000, 25000, 50000, 100000, 250000, 500000];

@Component({
  selector: 'app-goal-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NgStyle, SkeletonComponent, DatePickerComponent, PageHeaderComponent, FormSectionComponent],
  template: `
    <div class="ft-page stagger">

      <app-page-header
        backRoute="/goals"
        eyebrow="Goals"
        eyebrowColor="#00D4AA"
        [title]="isEditMode() ? 'Edit Goal' : 'New Goal'" />

      @if (isLoadingData()) {
        <div class="ft-card"><app-skeleton variant="text" [lines]="6" /></div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">

          <!-- Amount hero card -->
          <div class="gf-amount-card">
            <div class="gf-amount-card__texture"></div>
            <p class="gf-amount-label">Target Amount</p>
            <div class="gf-amount-row">
              <span class="gf-rupee">₹</span>
              <input
                type="number"
                formControlName="targetAmount"
                class="gf-amount-input"
                placeholder="0"
                min="1"
                step="1"
              />
            </div>
            @if (form.controls.targetAmount.touched && form.controls.targetAmount.invalid) {
              <span class="gf-hero-error">Enter a valid amount</span>
            }
            <div class="gf-chips">
              @for (q of quickAmounts; track q) {
                <button type="button" class="gf-chip" (click)="form.controls.targetAmount.setValue(q)">
                  ₹{{ q >= 100000 ? (q / 100000) + 'L' : q >= 1000 ? (q / 1000) + 'K' : q }}
                </button>
              }
            </div>
          </div>

          <!-- Title section -->
          <app-form-section label="Goal Title">
            <input
              type="text"
              formControlName="title"
              class="ft-input"
              placeholder="e.g. Emergency Fund, Dream Vacation"
            />
            @if (form.controls.title.touched && form.controls.title.invalid) {
              <span class="gf-field-error">Title is required</span>
            }
          </app-form-section>

          <!-- Deadline section -->
          <app-form-section label="Target Deadline" color="#00D4AA">
            <app-date-picker
              formControlName="deadline"
              [invalid]="form.controls.deadline.touched && form.controls.deadline.invalid"
            />
            @if (form.controls.deadline.touched && form.controls.deadline.invalid) {
              <span class="gf-field-error">Deadline is required</span>
            }
          </app-form-section>

          <!-- Personalization section -->
          <app-form-section label="Personalization" color="#8B5CF6">
            <div>
              <p class="gf-sub-label">Icon</p>
              <div class="gf-icon-grid">
                @for (icon of goalIcons; track icon) {
                  <button type="button" class="gf-icon-btn"
                    [class.gf-icon-btn--active]="form.controls.icon.value === icon"
                    [style.borderColor]="form.controls.icon.value === icon ? (form.controls.color.value || '#00D4AA') : ''"
                    [style.background]="form.controls.icon.value === icon ? (form.controls.color.value || '#00D4AA') + '20' : ''"
                    (click)="form.controls.icon.setValue(icon)">
                    {{ icon }}
                  </button>
                }
              </div>
            </div>
            <div>
              <p class="gf-sub-label">Color</p>
              <div class="gf-color-row">
                @for (color of goalColors; track color) {
                  <button type="button" class="gf-color-swatch"
                    [ngStyle]="{ background: color }"
                    [style.outline]="form.controls.color.value === color ? '2.5px solid ' + color : 'none'"
                    [style.outlineOffset]="form.controls.color.value === color ? '3px' : '0'"
                    [style.transform]="form.controls.color.value === color ? 'scale(1.25)' : 'scale(1)'"
                    (click)="form.controls.color.setValue(color)">
                  </button>
                }
              </div>
            </div>
          </app-form-section>

          <!-- Actions -->
          <div class="gf-actions">
            <a routerLink="/goals" class="gf-btn-cancel">Cancel</a>
            <button type="submit" class="gf-btn-submit" [disabled]="isLoading()">
              @if (isLoading()) {
                <span class="gf-spinner"></span>
              } @else {
                {{ isEditMode() ? 'Update Goal' : 'Create Goal' }}
              }
            </button>
          </div>

        </form>
      }

      <style>
        .gf-amount-card {
          position: relative; overflow: hidden;
          background: linear-gradient(135deg, #00D4AA 0%, #0D9488 55%, #0F766E 100%);
          border-radius: 1.5rem; padding: 2rem;
          display: flex; flex-direction: column; align-items: center; gap: 0.5rem;
        }
        .gf-amount-card__texture {
          position: absolute; inset: 0;
          background-image: radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px);
          background-size: 24px 24px; pointer-events: none;
        }
        .gf-amount-label { position: relative; font-size: 0.6875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: rgba(255,255,255,0.65); }
        .gf-amount-row { position: relative; display: flex; align-items: center; justify-content: center; gap: 0.375rem; }
        .gf-rupee { font-family: 'JetBrains Mono', monospace; font-size: 2rem; font-weight: 700; color: rgba(255,255,255,0.6); line-height: 1; }
        .gf-amount-input {
          position: relative; background: transparent; border: none; outline: none;
          font-family: 'JetBrains Mono', monospace; font-size: 3rem; font-weight: 900;
          color: #fff; text-align: center; width: 100%; min-width: 0; max-width: 16rem; letter-spacing: -0.04em;
        }
        .gf-amount-input::placeholder { color: rgba(255,255,255,0.3); }
        .gf-amount-input::-webkit-inner-spin-button, .gf-amount-input::-webkit-outer-spin-button { appearance: none; }
        .gf-hero-error { position: relative; font-size: 0.6875rem; color: #fca5a5; font-weight: 500; }

        .gf-chips { position: relative; display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 0.5rem; }
        .gf-chip {
          padding: 0.375rem 0.875rem; background: rgba(255,255,255,0.15);
          border: 1px solid rgba(255,255,255,0.25); border-radius: 999px;
          font-size: 0.8125rem; font-weight: 600; color: rgba(255,255,255,0.9); cursor: pointer;
          transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), background 0.15s, box-shadow 0.15s;
        }
        .gf-chip:hover { transform: translateY(-2px) scale(1.05); background: rgba(255,255,255,0.25); box-shadow: 0 4px 12px rgba(0,0,0,0.15); }

        .gf-field-error { font-size: 0.6875rem; color: #EF4444; font-weight: 500; }
        .gf-sub-label { font-size: 0.6875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--color-text-muted); margin-bottom: 0.5rem; }

        .gf-icon-grid { display: flex; flex-wrap: wrap; gap: 8px; }
        .gf-icon-btn {
          width: 40px; height: 40px; font-size: 1.25rem;
          border-radius: 0.75rem; border: 1.5px solid var(--color-border); background: var(--color-bg);
          display: flex; align-items: center; justify-content: center; cursor: pointer;
          transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), border-color 0.15s, background 0.15s;
        }
        .gf-icon-btn:hover { transform: scale(1.12); border-color: rgba(0,212,170,0.4); }
        .gf-icon-btn--active { transform: scale(1.15); }

        .gf-color-row { display: flex; gap: 10px; flex-wrap: wrap; }
        .gf-color-swatch {
          width: 34px; height: 34px; border-radius: 50%; border: none; cursor: pointer; flex-shrink: 0;
          transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1);
        }

        .gf-actions { display: flex; gap: 0.75rem; justify-content: flex-end; }
        .gf-btn-cancel {
          display: inline-flex; align-items: center; justify-content: center;
          padding: 0.75rem 1.5rem; border-radius: 0.875rem;
          border: 1.5px solid var(--color-border); background: transparent;
          font-size: 0.9375rem; font-weight: 600; color: var(--color-text-secondary); text-decoration: none;
          transition: border-color 0.2s, background 0.2s;
        }
        .gf-btn-cancel:hover { border-color: var(--color-border-strong); background: var(--color-surface-raised); }
        .gf-btn-submit {
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          padding: 0.75rem 2rem; border-radius: 0.875rem; border: none;
          background: linear-gradient(135deg, #00D4AA, #0D9488);
          font-size: 0.9375rem; font-weight: 700; color: #fff; cursor: pointer;
          transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s;
          box-shadow: 0 4px 16px rgba(0,212,170,0.35);
        }
        .gf-btn-submit:hover:not([disabled]) { transform: translateY(-2px); box-shadow: 0 8px 28px rgba(0,212,170,0.45); }
        .gf-btn-submit[disabled] { opacity: 0.6; cursor: not-allowed; }
        .gf-spinner { width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: gfSpin 0.7s linear infinite; }
        @keyframes gfSpin { to { transform: rotate(360deg); } }
      </style>
    </div>
  `,
})
export class GoalFormComponent implements OnInit {
  private readonly goalService = inject(GoalService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly isLoading = signal(false);
  readonly isLoadingData = signal(false);
  readonly isEditMode = signal(false);
  private goalId: string | null = null;

  readonly quickAmounts = QUICK_AMOUNTS;
  readonly goalIcons = GOAL_ICONS;
  readonly goalColors = GOAL_COLORS;

  readonly form = this.fb.group({
    title:        ['', Validators.required],
    targetAmount: [null as number | null, [Validators.required, Validators.min(1)]],
    deadline:     ['', Validators.required],
    icon:         ['🎯'],
    color:        ['#0ea5e9'],
  });

  ngOnInit(): void {
    this.goalId = this.route.snapshot.paramMap.get('id');
    if (this.goalId) {
      this.isEditMode.set(true);
      this.loadGoal(this.goalId);
    }
  }

  private loadGoal(id: string): void {
    this.isLoadingData.set(true);
    this.goalService.getGoalById(id).subscribe({
      next: goal => {
        this.form.patchValue({
          title:        goal.title,
          targetAmount: goal.targetAmount,
          deadline:     goal.deadline.split('T')[0],
          icon:         goal.icon ?? '🎯',
          color:        goal.color ?? '#0ea5e9',
        });
        this.isLoadingData.set(false);
      },
      error: () => {
        this.isLoadingData.set(false);
        this.toast.error('Failed to load goal');
        void this.router.navigate(['/goals']);
      },
    });
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.isLoading.set(true);
    const raw = this.form.getRawValue();

    const request = this.isEditMode() && this.goalId
      ? this.goalService.updateGoal(this.goalId, raw as Parameters<typeof this.goalService.updateGoal>[1])
      : this.goalService.createGoal(raw as Parameters<typeof this.goalService.createGoal>[0]);

    request.subscribe({
      next: () => {
        this.toast.success(this.isEditMode() ? 'Goal updated!' : 'Goal created!');
        void this.router.navigate(['/goals']);
      },
      error: () => {
        this.toast.error('Failed to save goal');
        this.isLoading.set(false);
      },
    });
  }
}

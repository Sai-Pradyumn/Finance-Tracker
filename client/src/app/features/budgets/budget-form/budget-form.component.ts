import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BudgetService } from '../services/budget.service';
import { ToastService } from '../../../core/services/toast.service';
import { CategoryPickerComponent } from '../../../shared/components/category-picker/category-picker.component';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { PageHeaderComponent } from '../../../shared/components/page-header/page-header.component';
import { FormSectionComponent } from '../../../shared/components/form-section/form-section.component';
import { OptionPickerComponent, PickerOption } from '../../../shared/components/option-picker/option-picker.component';

const PERIOD_OPTIONS: PickerOption[] = [
  { value: 'monthly', label: 'Monthly', description: 'Resets every month' },
  { value: 'yearly',  label: 'Yearly',  description: 'Resets every year'  },
];

@Component({
  selector: 'app-budget-form',
  standalone: true,
  imports: [
    ReactiveFormsModule, RouterLink,
    SkeletonComponent, CategoryPickerComponent,
    PageHeaderComponent, FormSectionComponent, OptionPickerComponent,
  ],
  template: `
    <div class="ft-page stagger">

      <app-page-header
        backRoute="/budgets"
        eyebrow="Budgets"
        eyebrowColor="#10B981"
        [title]="isEditMode() ? 'Edit Budget' : 'Set a Budget'" />

      @if (isLoadingData()) {
        <div class="ft-card"><app-skeleton variant="text" [lines]="6" /></div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">

          <!-- Amount hero card -->
          <div class="bf-amount-card">
            <div class="bf-amount-card__texture"></div>
            <p class="bf-amount-label">Budget Limit</p>
            <div class="bf-amount-row">
              <span class="bf-rupee">₹</span>
              <input
                type="number"
                formControlName="amount"
                class="bf-amount-input"
                placeholder="0"
                min="1"
                step="1"
              />
            </div>
            @if (form.controls.amount.touched && form.controls.amount.invalid) {
              <span class="bf-hero-error">Enter a valid amount</span>
            }
            <div class="bf-chips">
              @for (q of quickAmounts; track q) {
                <button type="button" class="bf-chip" (click)="form.controls.amount.setValue(q)">
                  ₹{{ q >= 1000 ? (q / 1000) + 'K' : q }}
                </button>
              }
            </div>
          </div>

          <!-- Category section -->
          <app-form-section label="Category">
            <app-category-picker formControlName="categoryId" label="" [required]="true" />
            @if (form.controls.categoryId.touched && form.controls.categoryId.invalid) {
              <span class="bf-field-error">Please select a category</span>
            }
          </app-form-section>

          <!-- Period section -->
          <app-form-section label="Budget Period" color="#10B981">
            <app-option-picker
              [options]="periodOptions"
              [selected]="form.controls.period.value || ''"
              color="#10B981"
              [columns]="2"
              variant="card"
              (optionSelect)="form.controls.period.setValue($event)" />
          </app-form-section>

          <!-- Alert threshold section -->
          <app-form-section label="Alert Threshold" color="#F59E0B">
            <span sectionBadge class="bf-optional">(optional)</span>
            <div style="position:relative;">
              <input
                type="number"
                formControlName="alertThreshold"
                class="ft-input"
                placeholder="80"
                min="1"
                max="100"
              />
              <span style="position:absolute;right:1rem;top:50%;transform:translateY(-50%);font-size:0.875rem;font-weight:700;color:var(--color-text-muted);pointer-events:none;">%</span>
            </div>
            <p class="bf-hint">Get a warning when spending reaches this % of your budget</p>
          </app-form-section>

          <!-- Actions -->
          <div class="bf-actions">
            <a routerLink="/budgets" class="bf-btn-cancel">Cancel</a>
            <button type="submit" class="bf-btn-submit" [disabled]="isLoading()">
              @if (isLoading()) {
                <span class="bf-spinner"></span>
              } @else {
                {{ isEditMode() ? 'Update Budget' : 'Save Budget' }}
              }
            </button>
          </div>

        </form>
      }

      <style>
        .bf-amount-card {
          position: relative; overflow: hidden;
          background: linear-gradient(135deg, #10B981 0%, #047857 60%, #065F46 100%);
          border-radius: 1.5rem; padding: 2rem;
          display: flex; flex-direction: column; align-items: center; gap: 0.5rem;
        }
        .bf-amount-card__texture {
          position: absolute; inset: 0;
          background-image: radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px);
          background-size: 24px 24px; pointer-events: none;
        }
        .bf-amount-label { position: relative; font-size: 0.6875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: rgba(255,255,255,0.65); }
        .bf-amount-row { position: relative; display: flex; align-items: center; justify-content: center; gap: 0.375rem; }
        .bf-rupee { font-family: 'JetBrains Mono', monospace; font-size: 2rem; font-weight: 700; color: rgba(255,255,255,0.6); line-height: 1; }
        .bf-amount-input {
          position: relative; background: transparent; border: none; outline: none;
          font-family: 'JetBrains Mono', monospace; font-size: 3rem; font-weight: 900;
          color: #fff; text-align: center; width: 100%; min-width: 0; max-width: 16rem; letter-spacing: -0.04em;
        }
        .bf-amount-input::placeholder { color: rgba(255,255,255,0.3); }
        .bf-amount-input::-webkit-inner-spin-button, .bf-amount-input::-webkit-outer-spin-button { appearance: none; }
        .bf-hero-error { position: relative; font-size: 0.6875rem; color: #fca5a5; font-weight: 500; }

        .bf-chips { position: relative; display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 0.5rem; }
        .bf-chip {
          padding: 0.375rem 0.875rem; background: rgba(255,255,255,0.15);
          border: 1px solid rgba(255,255,255,0.25); border-radius: 999px;
          font-size: 0.8125rem; font-weight: 600; color: rgba(255,255,255,0.9); cursor: pointer;
          transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), background 0.15s, box-shadow 0.15s;
        }
        .bf-chip:hover { transform: translateY(-2px) scale(1.05); background: rgba(255,255,255,0.25); box-shadow: 0 4px 12px rgba(0,0,0,0.15); }

        .bf-optional { font-weight: 400; color: var(--color-text-muted); font-size: 0.75rem; margin-left: 0.25rem; }
        .bf-field-error { font-size: 0.6875rem; color: #EF4444; font-weight: 500; }
        .bf-hint { font-size: 0.6875rem; color: var(--color-text-muted); margin-top: -0.25rem; }

        .bf-actions { display: flex; gap: 0.75rem; justify-content: flex-end; }
        .bf-btn-cancel {
          display: inline-flex; align-items: center; justify-content: center;
          padding: 0.75rem 1.5rem; border-radius: 0.875rem;
          border: 1.5px solid var(--color-border); background: transparent;
          font-size: 0.9375rem; font-weight: 600; color: var(--color-text-secondary); text-decoration: none;
          transition: border-color 0.2s, background 0.2s;
        }
        .bf-btn-cancel:hover { border-color: var(--color-border-strong); background: var(--color-surface-raised); }
        .bf-btn-submit {
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          padding: 0.75rem 2rem; border-radius: 0.875rem; border: none;
          background: linear-gradient(135deg, #10B981, #047857);
          font-size: 0.9375rem; font-weight: 700; color: #fff; cursor: pointer;
          transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.2s;
          box-shadow: 0 4px 16px rgba(16,185,129,0.35);
        }
        .bf-btn-submit:hover:not([disabled]) { transform: translateY(-2px); box-shadow: 0 8px 28px rgba(16,185,129,0.45); }
        .bf-btn-submit[disabled] { opacity: 0.6; cursor: not-allowed; }
        .bf-spinner { width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: #fff; border-radius: 50%; animation: bfSpin 0.7s linear infinite; }
        @keyframes bfSpin { to { transform: rotate(360deg); } }
      </style>
    </div>
  `,
})
export class BudgetFormComponent implements OnInit {
  private readonly budgetService = inject(BudgetService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly isLoading = signal(false);
  readonly isLoadingData = signal(false);
  readonly isEditMode = signal(false);
  private budgetId: string | null = null;

  readonly quickAmounts = [1000, 2000, 5000, 10000, 25000, 50000];
  readonly periodOptions = PERIOD_OPTIONS;

  readonly form = this.fb.group({
    categoryId:     ['', Validators.required],
    amount:         [null as number | null, [Validators.required, Validators.min(1)]],
    period:         ['monthly'],
    alertThreshold: [80],
  });

  ngOnInit(): void {
    this.budgetId = this.route.snapshot.paramMap.get('id');
    if (this.budgetId) {
      this.isEditMode.set(true);
      this.loadBudget(this.budgetId);
    }
  }

  private loadBudget(id: string): void {
    this.isLoadingData.set(true);
    this.budgetService.getBudgetById(id).subscribe({
      next: budget => {
        this.form.patchValue({
          categoryId:     budget.categoryId,
          amount:         budget.amount,
          period:         budget.period,
          alertThreshold: budget.alertThreshold,
        });
        this.isLoadingData.set(false);
      },
      error: () => {
        this.isLoadingData.set(false);
        this.toast.error('Failed to load budget');
        void this.router.navigate(['/budgets']);
      },
    });
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.isLoading.set(true);
    const raw = this.form.getRawValue();
    const now = new Date();
    const payload = {
      categoryId:     raw.categoryId!,
      amount:         raw.amount!,
      period:         raw.period as 'monthly' | 'yearly',
      alertThreshold: raw.alertThreshold ?? 80,
      month:          now.getMonth() + 1,
      year:           now.getFullYear(),
    };

    const request = this.isEditMode() && this.budgetId
      ? this.budgetService.updateBudget(this.budgetId, payload)
      : this.budgetService.createBudget(payload);

    request.subscribe({
      next: () => {
        this.toast.success(this.isEditMode() ? 'Budget updated!' : 'Budget created!');
        void this.router.navigate(['/budgets']);
      },
      error: () => {
        this.toast.error('Failed to save budget');
        this.isLoading.set(false);
      },
    });
  }
}

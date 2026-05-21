import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgStyle } from '@angular/common';
import { SubscriptionService } from '../services/subscription.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { localIsoDate } from '../../../shared/utils/date.utils';
import { CategoryPickerComponent } from '../../../shared/components/category-picker/category-picker.component';
import { Subscription } from '../../../shared/types/index';

const BILLING_CYCLES: { value: string; label: string; description: string; icon: string; color: string }[] = [
  { value: 'monthly',   label: 'Monthly',   description: 'Every month',    icon: '🔄', color: '#FF5C5C' },
  { value: 'quarterly', label: 'Quarterly', description: 'Every 3 months', icon: '📆', color: '#8B5CF6' },
  { value: 'yearly',    label: 'Yearly',    description: 'Once a year',    icon: '🗓️', color: '#10B981' },
];

const POPULAR_ICONS = ['📺', '🎵', '🎮', '☁️', '📧', '📱', '🔒', '📚', '🏋️', '💼', '🛒', '🎨'];

@Component({
  selector: 'app-subscription-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NgStyle, SkeletonComponent, DatePickerComponent, CategoryPickerComponent],
  styles: [`
    /* ── Cards ───────────────────────────────────────────────── */
    .sf-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.5rem;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .sf-card:focus-within {
      border-color: rgba(255,92,92,0.22);
      box-shadow: 0 0 0 3px rgba(255,92,92,0.05);
    }
    .sf-section-header {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-bottom: 1.25rem;
    }
    .sf-section-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #FF5C5C;
      box-shadow: 0 0 6px rgba(255,92,92,0.5);
      flex-shrink: 0;
    }
    .sf-section-label {
      font-size: 0.625rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }

    /* ── Fields ──────────────────────────────────────────────── */
    .sf-field { display: flex; flex-direction: column; gap: 0.375rem; }
    .sf-label { font-size: 0.75rem; font-weight: 600; color: var(--color-text-secondary); }
    .sf-input {
      width: 100%;
      padding: 0.625rem 0.875rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: var(--color-bg-secondary);
      font-size: 0.875rem;
      color: var(--color-text-primary);
      outline: none;
      transition: border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .sf-input:focus {
      border-color: rgba(255,92,92,0.4);
      box-shadow: 0 0 0 3px rgba(255,92,92,0.08);
    }
    .sf-input-amount-wrap { position: relative; }
    .sf-input-rupee {
      position: absolute;
      left: 1rem;
      top: 50%;
      transform: translateY(-50%);
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: rgba(255,92,92,0.5);
      pointer-events: none;
    }
    .sf-input-amount { padding-left: 2.25rem !important; }
    .sf-error { font-size: 0.7rem; color: #DC2626; margin-top: 0.125rem; }

    /* ── Quick amount chips ───────────────────────────────────── */
    .sf-quick-chips { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.625rem; }
    .sf-chip {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      border: 1.5px solid var(--color-border);
      background: var(--color-bg-secondary);
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sf-chip:hover {
      border-color: rgba(255,92,92,0.4);
      color: #FF5C5C;
      transform: translateY(-1px);
    }

    /* ── Billing cycle selector ──────────────────────────────── */
    .sf-cycle-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 0.625rem; }
    .sf-cycle-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.375rem;
      padding: 0.875rem 0.5rem;
      border-radius: 0.875rem;
      border: 2px solid transparent;
      background: var(--color-bg-secondary);
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1);
      outline: none;
    }
    .sf-cycle-btn:hover { transform: translateY(-2px); }
    .sf-cycle-icon { font-size: 1.375rem; line-height: 1; }
    .sf-cycle-name { font-size: 0.72rem; font-weight: 700; }
    .sf-cycle-desc { font-size: 0.6rem; color: var(--color-text-muted); margin-top: 1px; }

    /* ── Icon picker ─────────────────────────────────────────── */
    .sf-icon-input {
      width: 3.5rem;
      text-align: center;
      font-size: 1.375rem;
      padding: 0.5rem;
      flex-shrink: 0;
    }
    .sf-emoji-btn {
      width: 2.25rem;
      height: 2.25rem;
      border-radius: 0.625rem;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.125rem;
      border: 2px solid transparent;
      background: var(--color-bg-secondary);
      cursor: pointer;
      transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }
    .sf-emoji-btn:hover { transform: scale(1.1); }
    .sf-emoji-btn.selected { border-color: #FF5C5C; background: rgba(255,92,92,0.1); }

    /* ── Actions ──────────────────────────────────────────────── */
    .sf-actions { display: flex; gap: 0.75rem; justify-content: flex-end; margin-top: 0.25rem; }
    .sf-btn-cancel {
      padding: 0.625rem 1.25rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: transparent;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      transition: all 0.18s ease;
    }
    .sf-btn-cancel:hover { background: var(--color-bg-secondary); }
    .sf-btn-submit {
      position: relative;
      overflow: hidden;
      padding: 0.7rem 1.75rem;
      border-radius: 2rem;
      border: none;
      background: linear-gradient(135deg, #FF5C5C 0%, #C0392B 100%);
      font-size: 0.875rem;
      font-weight: 700;
      color: #fff;
      cursor: pointer;
      letter-spacing: 0.02em;
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
      box-shadow: 0 4px 18px rgba(255,92,92,0.38);
    }
    .sf-btn-submit::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, rgba(255,255,255,0.12), transparent);
      pointer-events: none;
    }
    .sf-btn-submit:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 28px rgba(255,92,92,0.45); }
    .sf-btn-submit:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div class="flex items-center gap-3">
          <a routerLink="/subscriptions" class="ft-back-btn flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </a>
          <div>
            <p class="ft-page-eyebrow" style="color: #FF5C5C;">Spending</p>
            <h1 class="ft-page-title">{{ isEditMode() ? 'Edit Subscription' : 'New Subscription' }}</h1>
          </div>
        </div>
      </div>

      @if (isLoadingData()) {
        <div class="ft-card"><app-skeleton variant="text" [lines]="6" /></div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">

          <!-- Main details card -->
          <div class="sf-card">
            <div class="sf-section-header">
              <span class="sf-section-dot"></span>
              <span class="sf-section-label">Subscription Details</span>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="sf-field">
                <label class="sf-label">Service Name *</label>
                <input
                  type="text"
                  formControlName="name"
                  class="sf-input"
                  placeholder="Netflix, Spotify, AWS…"
                />
                @if (form.controls.name.touched && form.controls.name.invalid) {
                  <span class="sf-error">Name is required</span>
                }
              </div>

              <div class="sf-field">
                <label class="sf-label">Amount *</label>
                <div class="sf-input-amount-wrap">
                  <span class="sf-input-rupee">₹</span>
                  <input
                    type="number"
                    formControlName="amount"
                    class="sf-input sf-input-amount"
                    placeholder="0"
                    min="0"
                    step="1"
                  />
                </div>
                @if (form.controls.amount.touched && form.controls.amount.invalid) {
                  <span class="sf-error">Enter a valid amount</span>
                }
              </div>
            </div>

            <div class="sf-quick-chips">
              @for (q of quickAmounts; track q) {
                <button type="button" class="sf-chip" (click)="setAmount(q)">
                  ₹{{ q >= 1000 ? (q/1000) + 'K' : q }}
                </button>
              }
            </div>

            <!-- Billing Cycle -->
            <div class="sf-field" style="margin-top: 1.25rem;">
              <label class="sf-label">Billing Cycle *</label>
              <div class="sf-cycle-grid">
                @for (cycle of billingCycles; track cycle.value) {
                  <button type="button"
                    class="sf-cycle-btn"
                    [ngStyle]="{
                      background: selectedCycle === cycle.value ? cycle.color + '15' : 'var(--color-bg-secondary)',
                      border: selectedCycle === cycle.value ? '2px solid ' + cycle.color : '2px solid transparent',
                      boxShadow: selectedCycle === cycle.value ? '0 3px 12px ' + cycle.color + '28' : 'none'
                    }"
                    (click)="selectCycle(cycle.value)">
                    <span class="sf-cycle-icon">{{ cycle.icon }}</span>
                    <span class="sf-cycle-name" [ngStyle]="{ color: selectedCycle === cycle.value ? cycle.color : 'var(--color-text-primary)' }">{{ cycle.label }}</span>
                    <span class="sf-cycle-desc">{{ cycle.description }}</span>
                  </button>
                }
              </div>
            </div>

            <!-- Next Billing Date -->
            <div class="sf-field" style="margin-top: 1rem;">
              <label class="sf-label">Next Billing Date *</label>
              <app-date-picker
                formControlName="nextBillingDate"
                [invalid]="form.controls.nextBillingDate.touched && form.controls.nextBillingDate.invalid"
              />
              @if (form.controls.nextBillingDate.touched && form.controls.nextBillingDate.invalid) {
                <span class="sf-error">Date is required</span>
              }
            </div>
          </div>

          <!-- Additional info card -->
          <div class="sf-card">
            <div class="sf-section-header">
              <span class="sf-section-dot"></span>
              <span class="sf-section-label">Additional Info</span>
            </div>

            <div class="sf-field">
              <app-category-picker formControlName="categoryId" label="Category" />
            </div>

            <!-- Icon picker -->
            <div class="sf-field" style="margin-top: 1.125rem;">
              <label class="sf-label">Icon</label>
              <div class="flex items-center gap-0.75 flex-wrap gap-2">
                <input
                  type="text"
                  formControlName="icon"
                  class="sf-input sf-icon-input"
                  maxlength="2"
                  placeholder="📦"
                />
                <div class="flex flex-wrap gap-1.5">
                  @for (emoji of popularIcons; track emoji) {
                    <button type="button"
                      class="sf-emoji-btn"
                      [class.selected]="form.controls.icon.value === emoji"
                      (click)="form.controls.icon.setValue(emoji)">
                      {{ emoji }}
                    </button>
                  }
                </div>
              </div>
            </div>

            <!-- Website -->
            <div class="sf-field" style="margin-top: 1rem;">
              <label class="sf-label">Website <span style="font-weight: 400; opacity: 0.6;">(optional)</span></label>
              <input type="url" formControlName="website" class="sf-input" placeholder="https://netflix.com" />
            </div>
          </div>

          <!-- Actions -->
          <div class="sf-actions">
            <a routerLink="/subscriptions" class="sf-btn-cancel">Cancel</a>
            <button type="submit" class="sf-btn-submit" [disabled]="isLoading()">
              @if (isLoading()) { Saving… } @else { {{ isEditMode() ? 'Update Subscription' : 'Add Subscription' }} }
            </button>
          </div>

        </form>
      }
    </div>
  `,
})
export class SubscriptionFormComponent implements OnInit {
  private readonly subscriptionService = inject(SubscriptionService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly isLoading = signal(false);
  readonly isLoadingData = signal(false);
  readonly isEditMode = signal(false);
  private subscriptionId: string | null = null;

  readonly quickAmounts = [99, 199, 499, 999, 1999, 4999];
  readonly billingCycles = BILLING_CYCLES;
  readonly popularIcons = POPULAR_ICONS;

  selectedCycle = 'monthly';

  readonly form = this.fb.group({
    name:            ['', [Validators.required, Validators.minLength(1)]],
    amount:          [null as number | null, [Validators.required, Validators.min(0.01)]],
    billingCycle:    ['monthly', Validators.required],
    nextBillingDate: [localIsoDate(), Validators.required],
    categoryId:      ['subscriptions'],
    icon:            ['📦'],
    website:         [''],
  });

  ngOnInit(): void {
    this.subscriptionId = this.route.snapshot.paramMap.get('id');
    if (this.subscriptionId) {
      this.isEditMode.set(true);
      this.loadSubscription(this.subscriptionId);
    }
  }

  private loadSubscription(id: string): void {
    this.isLoadingData.set(true);
    this.subscriptionService.getById(id).subscribe({
      next: sub => {
        this.selectedCycle = sub.billingCycle;
        this.form.patchValue({
          name:            sub.name,
          amount:          sub.amount,
          billingCycle:    sub.billingCycle,
          nextBillingDate: sub.nextBillingDate.split('T')[0],
          categoryId:      sub.categoryId,
          icon:            sub.icon ?? '📦',
          website:         sub.website ?? '',
        });
        this.isLoadingData.set(false);
      },
      error: () => {
        this.isLoadingData.set(false);
        this.toast.error('Failed to load subscription');
        void this.router.navigate(['/subscriptions']);
      },
    });
  }

  selectCycle(cycle: string): void {
    this.selectedCycle = cycle;
    this.form.controls.billingCycle.setValue(cycle);
  }

  setAmount(val: number): void {
    this.form.controls.amount.setValue(val);
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.isLoading.set(true);
    const raw = this.form.getRawValue();
    const payload: Partial<Subscription> = {
      name:            raw.name!,
      amount:          raw.amount!,
      billingCycle:    raw.billingCycle as Subscription['billingCycle'],
      nextBillingDate: raw.nextBillingDate!,
      categoryId:      raw.categoryId ?? 'subscriptions',
      icon:            raw.icon || undefined,
      website:         raw.website || undefined,
    };

    const request = this.isEditMode() && this.subscriptionId
      ? this.subscriptionService.update(this.subscriptionId, payload)
      : this.subscriptionService.create(payload);

    request.subscribe({
      next: () => {
        this.toast.success(this.isEditMode() ? 'Subscription updated!' : 'Subscription added!');
        void this.router.navigate(['/subscriptions']);
      },
      error: () => {
        this.toast.error('Failed to save subscription');
        this.isLoading.set(false);
      },
    });
  }
}

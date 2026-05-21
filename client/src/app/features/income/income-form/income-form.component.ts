import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgStyle } from '@angular/common';
import { IncomeService } from '../services/income.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { ToggleComponent } from '../../../shared/components/toggle/toggle.component';
import { AttachmentUploaderComponent } from '../../../shared/components/attachment-uploader/attachment-uploader.component';
import { localIsoDate } from '../../../shared/utils/date.utils';
import { INCOME_SOURCES, IncomeSource, Income } from '../../../shared/types/index';

@Component({
  selector: 'app-income-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NgStyle, SkeletonComponent, DatePickerComponent, ToggleComponent, AttachmentUploaderComponent],
  styles: [`
    /* ── Amount Hero ─────────────────────────────────────────── */
    .if-amount-card {
      position: relative;
      overflow: hidden;
      border-radius: 1.25rem;
      background: linear-gradient(135deg, rgba(16,185,129,0.09) 0%, rgba(0,212,170,0.04) 100%);
      border: 1.5px solid rgba(16,185,129,0.2);
    }
    .if-amount-hero {
      position: relative;
      padding: 2rem 2rem 1rem;
      text-align: center;
    }
    .if-amount-hero::before {
      content: '';
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(16,185,129,0.05) 1px, transparent 1px);
      background-size: 20px 20px;
      pointer-events: none;
    }
    .if-amount-label {
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #10B981;
      margin-bottom: 0.75rem;
      display: block;
    }
    .if-amount-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.375rem;
    }
    .if-rupee {
      font-family: 'JetBrains Mono', monospace;
      font-size: 2rem;
      font-weight: 700;
      color: rgba(16,185,129,0.45);
      line-height: 1;
      margin-top: 0.125rem;
    }
    .if-amount-input {
      font-family: 'JetBrains Mono', monospace;
      font-size: 3rem;
      font-weight: 800;
      color: var(--color-text-primary);
      background: transparent;
      border: none;
      outline: none;
      width: 100%;
      max-width: 280px;
      text-align: center;
      letter-spacing: -0.02em;
      line-height: 1;
    }
    .if-amount-input::placeholder { color: rgba(16,185,129,0.2); }
    .if-amount-input:focus { filter: drop-shadow(0 0 16px rgba(16,185,129,0.28)); }
    .if-quick-chips {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0 1.5rem 1.25rem;
      justify-content: center;
      flex-wrap: wrap;
    }
    .if-chip {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      border: 1.5px solid rgba(16,185,129,0.25);
      background: rgba(16,185,129,0.06);
      color: #10B981;
      cursor: pointer;
      transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }
    .if-chip:hover {
      background: rgba(16,185,129,0.14);
      border-color: rgba(16,185,129,0.45);
      transform: translateY(-2px) scale(1.05);
      box-shadow: 0 4px 12px rgba(16,185,129,0.2);
    }
    .if-chip-clear {
      border-color: rgba(148,163,184,0.3);
      background: rgba(148,163,184,0.06);
      color: var(--color-text-muted);
    }
    .if-chip-clear:hover {
      background: rgba(148,163,184,0.14);
      border-color: rgba(148,163,184,0.5);
      transform: none;
      box-shadow: none;
    }

    /* ── Section Cards ────────────────────────────────────────── */
    .if-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.5rem;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .if-card:focus-within {
      border-color: rgba(16,185,129,0.25);
      box-shadow: 0 0 0 3px rgba(16,185,129,0.05);
    }
    .if-section-header {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-bottom: 1.125rem;
    }
    .if-section-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #10B981;
      flex-shrink: 0;
      box-shadow: 0 0 6px rgba(16,185,129,0.5);
    }
    .if-section-label {
      font-size: 0.625rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }

    /* ── Source Picker ───────────────────────────────────────── */
    .if-source-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.5rem; }
    @media (min-width: 640px) { .if-source-grid { grid-template-columns: repeat(5, 1fr); } }
    .if-src-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.375rem;
      padding: 0.875rem 0.5rem;
      border-radius: 0.875rem;
      border: 1.5px solid transparent;
      background: var(--color-bg-secondary);
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1);
      outline: none;
    }
    .if-src-btn:hover {
      transform: translateY(-2px) scale(1.03);
      box-shadow: 0 4px 14px rgba(0,0,0,0.08);
    }
    .if-src-icon { font-size: 1.375rem; line-height: 1; }
    .if-src-label {
      font-size: 0.6rem;
      font-weight: 600;
      text-align: center;
      line-height: 1.3;
      color: var(--color-text-secondary);
    }
    .if-selected-badge {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      padding: 0.25rem 0.625rem;
      border-radius: 0.5rem;
      font-size: 0.72rem;
      font-weight: 700;
    }

    /* ── Interval Selector ────────────────────────────────────── */
    .if-interval-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 0.5rem; margin-top: 0.875rem; }
    .if-interval-btn {
      padding: 0.5rem 0.25rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: var(--color-bg-secondary);
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }
    .if-interval-btn:hover { border-color: rgba(16,185,129,0.35); color: #10B981; transform: translateY(-1px); }
    .if-interval-btn.active { background: #10B981; border-color: #10B981; color: #fff; box-shadow: 0 3px 10px rgba(16,185,129,0.35); }

    /* ── Inputs ───────────────────────────────────────────────── */
    .if-field { display: flex; flex-direction: column; gap: 0.375rem; }
    .if-label { font-size: 0.75rem; font-weight: 600; color: var(--color-text-secondary); }
    .if-input {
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
    .if-input:focus {
      border-color: rgba(16,185,129,0.4);
      box-shadow: 0 0 0 3px rgba(16,185,129,0.08);
    }
    .if-textarea { resize: vertical; min-height: 4.5rem; }
    .if-error { font-size: 0.7rem; color: #DC2626; margin-top: 0.125rem; }

    /* ── Action Row ───────────────────────────────────────────── */
    .if-actions { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; margin-top: 0.25rem; }
    .if-btn-cancel {
      padding: 0.625rem 1.25rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: transparent;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      text-decoration: none;
      transition: all 0.18s ease;
      display: inline-flex;
      align-items: center;
    }
    .if-btn-cancel:hover { background: var(--color-bg-secondary); border-color: rgba(16,185,129,0.2); }
    .if-btn-secondary {
      padding: 0.625rem 1.125rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: transparent;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.18s ease;
    }
    .if-btn-secondary:hover:not(:disabled) { background: var(--color-bg-secondary); border-color: rgba(16,185,129,0.2); }
    .if-btn-secondary:disabled { opacity: 0.45; cursor: not-allowed; }
    .if-btn-submit {
      position: relative;
      overflow: hidden;
      padding: 0.7rem 2rem;
      border-radius: 2rem;
      border: none;
      background: linear-gradient(135deg, #10B981 0%, #00D4AA 100%);
      font-size: 0.875rem;
      font-weight: 700;
      color: #fff;
      cursor: pointer;
      letter-spacing: 0.02em;
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
      box-shadow: 0 4px 18px rgba(16,185,129,0.38);
    }
    .if-btn-submit::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, rgba(255,255,255,0.12), transparent);
      pointer-events: none;
    }
    .if-btn-submit:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 8px 28px rgba(16,185,129,0.45);
    }
    .if-btn-submit:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div class="flex items-center gap-3">
          <a routerLink="/income" class="ft-back-btn flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </a>
          <div>
            <p class="ft-page-eyebrow" style="color: #10B981;">Transactions</p>
            <h1 class="ft-page-title">{{ isEditMode() ? 'Edit Income' : 'Add Income' }}</h1>
          </div>
        </div>
      </div>

      @if (isLoadingData()) {
        <div class="ft-card"><app-skeleton variant="text" [lines]="7" /></div>
      } @else {

        <!-- Amount hero card -->
        <div class="if-amount-card">
          <div class="if-amount-hero">
            <span class="if-amount-label">Amount Received</span>
            <div class="if-amount-row">
              <span class="if-rupee">₹</span>
              <input
                type="number"
                [formControl]="form.controls.amount"
                min="0"
                step="1"
                placeholder="0"
                class="if-amount-input"
              />
            </div>
            @if (form.controls.amount.touched && form.controls.amount.invalid) {
              <p class="if-error" style="margin-top: 0.375rem;">Enter a valid amount</p>
            }
          </div>
          <div class="if-quick-chips">
            @for (q of quickAmounts; track q) {
              <button type="button" class="if-chip" (click)="addAmount(q)">
                +{{ q >= 1000 ? (q/1000) + 'K' : q }}
              </button>
            }
            <button type="button" class="if-chip if-chip-clear" (click)="clearAmount()">Clear</button>
          </div>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">

          <!-- Source picker card -->
          <div class="if-card">
            <div class="if-section-header">
              <span class="if-section-dot"></span>
              <span class="if-section-label">Income Source</span>
              @if (selectedSource()) {
                <span class="if-selected-badge" [ngStyle]="{ background: selectedSource()!.color + '18', color: selectedSource()!.color }">
                  {{ selectedSource()!.icon }} {{ selectedSource()!.label }}
                </span>
              }
            </div>
            <div class="if-source-grid">
              @for (src of incomeSources; track src.value) {
                <button type="button"
                  class="if-src-btn"
                  [ngStyle]="{
                    background: selectedSourceValue() === src.value ? src.color + '18' : 'var(--color-bg-secondary)',
                    border: selectedSourceValue() === src.value ? '1.5px solid ' + src.color : '1.5px solid transparent',
                    boxShadow: selectedSourceValue() === src.value ? '0 2px 8px ' + src.color + '30' : 'none'
                  }"
                  (click)="selectSource(src)">
                  <span class="if-src-icon">{{ src.icon }}</span>
                  <span class="if-src-label" [ngStyle]="{ color: selectedSourceValue() === src.value ? src.color : 'var(--color-text-secondary)' }">
                    {{ src.label }}
                  </span>
                </button>
              }
            </div>
            @if (form.controls.source.touched && form.controls.source.invalid) {
              <p class="if-error mt-2">Please select an income source</p>
            }
          </div>

          <!-- Details card -->
          <div class="if-card">
            <div class="if-section-header">
              <span class="if-section-dot"></span>
              <span class="if-section-label">Details</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="if-field">
                <label class="if-label" for="if-title">Description *</label>
                <input
                  id="if-title"
                  type="text"
                  formControlName="title"
                  class="if-input"
                  placeholder="e.g., Monthly salary, Client payment"
                />
                @if (form.controls.title.touched && form.controls.title.invalid) {
                  <span class="if-error">Title is required</span>
                }
              </div>
              <div class="if-field">
                <label class="if-label">Date *</label>
                <app-date-picker
                  formControlName="transactionDate"
                  [invalid]="form.controls.transactionDate.touched && form.controls.transactionDate.invalid"
                />
              </div>
            </div>
            <div class="mt-4">
              <div class="if-field">
                <label class="if-label">Note <span style="font-weight: 400; opacity: 0.6;">(optional)</span></label>
                <textarea
                  formControlName="notes"
                  class="if-input if-textarea"
                  rows="2"
                  placeholder="Any extra details about this income…"
                ></textarea>
              </div>
            </div>
          </div>

          <!-- Options card -->
          <div class="if-card">
            <div class="if-section-header">
              <span class="if-section-dot"></span>
              <span class="if-section-label">Options</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <app-toggle formControlName="isRecurring" label="Recurring" description="Repeats on a schedule" color="#16A34A" />
              <app-toggle formControlName="countInTotals" label="Count in Income" description="Include in totals & reports" color="#16A34A" />
            </div>
            @if (form.controls.isRecurring.value) {
              <div class="if-field mt-4">
                <label class="if-label">Recurring Interval</label>
                <div class="if-interval-grid">
                  @for (interval of recurringIntervals; track interval.value) {
                    <button
                      type="button"
                      class="if-interval-btn"
                      [class.active]="form.controls.recurringInterval.value === interval.value"
                      (click)="form.controls.recurringInterval.setValue(interval.value)">
                      {{ interval.label }}
                    </button>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Attachments card (edit mode) -->
          @if (isEditMode() && incomeId) {
            <div class="if-card">
              <div class="if-section-header">
                <span class="if-section-dot"></span>
                <span class="if-section-label">Attachments</span>
              </div>
              <app-attachment-uploader entityType="income" [entityId]="incomeId!" />
            </div>
          }

          <!-- Action buttons -->
          <div class="if-actions">
            <a routerLink="/income" class="if-btn-cancel">Cancel</a>
            <button
              type="button"
              class="if-btn-secondary"
              [disabled]="isLoading() || form.invalid"
              (click)="onSubmit(true)">
              Save & Add Another
            </button>
            <button type="submit" class="if-btn-submit" [disabled]="isLoading()">
              @if (isLoading()) { Saving… } @else { {{ isEditMode() ? 'Update Income' : 'Add Income' }} }
            </button>
          </div>

        </form>
      }

    </div>
  `,
})
export class IncomeFormComponent implements OnInit {
  private readonly incomeService = inject(IncomeService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly isLoading = signal(false);
  readonly isLoadingData = signal(false);
  readonly isEditMode = signal(false);
  protected incomeId: string | null = null;

  readonly incomeSources = INCOME_SOURCES;
  readonly quickAmounts = [1000, 5000, 10000, 25000, 50000, 100000];
  readonly recurringIntervals = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' },
  ];

  readonly selectedSourceValue = signal('');

  readonly selectedSource = computed((): IncomeSource | undefined =>
    this.incomeSources.find(s => s.value === this.selectedSourceValue())
  );

  readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(1)]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    source: ['', Validators.required],
    transactionDate: [localIsoDate(), Validators.required],
    notes: [''],
    isRecurring: [false],
    recurringInterval: ['monthly'],
    countInTotals: [true],
  });

  ngOnInit(): void {
    this.incomeId = this.route.snapshot.paramMap.get('id');
    if (this.incomeId) {
      this.isEditMode.set(true);
      this.loadIncome(this.incomeId);
    }
  }

  private loadIncome(id: string): void {
    this.isLoadingData.set(true);
    this.incomeService.getIncomeById(id).subscribe({
      next: income => {
        this.selectedSourceValue.set(income.source);
        this.form.patchValue({
          title: income.title,
          amount: income.amount,
          source: income.source,
          transactionDate: income.transactionDate.split('T')[0],
          notes: income.notes ?? '',
          isRecurring: income.isRecurring,
          recurringInterval: income.recurringInterval ?? 'monthly',
          countInTotals: income.countInTotals ?? true,
        });
        this.isLoadingData.set(false);
      },
      error: () => {
        this.isLoadingData.set(false);
        this.toast.error('Failed to load income');
        void this.router.navigate(['/income']);
      },
    });
  }

  selectSource(src: IncomeSource): void {
    this.selectedSourceValue.set(src.value);
    this.form.controls.source.setValue(src.value);
    this.form.controls.source.markAsTouched();
  }

  addAmount(val: number): void {
    const current = this.form.controls.amount.value ?? 0;
    this.form.controls.amount.setValue(current + val);
  }

  clearAmount(): void {
    this.form.controls.amount.setValue(null);
  }

  onSubmit(addAnother = false): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.isLoading.set(true);
    const raw = this.form.getRawValue();
    const payload: Partial<Income> = {
      title: raw.title!,
      amount: raw.amount!,
      source: raw.source!,
      transactionDate: raw.transactionDate!,
      notes: raw.notes || undefined,
      isRecurring: raw.isRecurring ?? false,
      recurringInterval: raw.isRecurring ? (raw.recurringInterval as Income['recurringInterval']) : undefined,
      countInTotals: raw.countInTotals ?? true,
    };

    const request = this.isEditMode() && this.incomeId
      ? this.incomeService.updateIncome(this.incomeId, payload)
      : this.incomeService.createIncome(payload);

    request.subscribe({
      next: () => {
        this.toast.success(this.isEditMode() ? 'Income updated!' : 'Income added!');
        if (addAnother && !this.isEditMode()) {
          this.form.reset({
            transactionDate: localIsoDate(),
            isRecurring: false,
            recurringInterval: 'monthly',
            countInTotals: true,
          });
          this.selectedSourceValue.set('');
          this.isLoading.set(false);
        } else {
          void this.router.navigate(['/income']);
        }
      },
      error: (err: { error?: { message?: string; error?: { message?: string; details?: { message: string }[] } } }) => {
        const serverMsg = err?.error?.error?.details?.[0]?.message || err?.error?.error?.message || err?.error?.message;
        this.toast.error(serverMsg ? `Save failed: ${serverMsg}` : 'Failed to save income. Check all required fields.');
        this.isLoading.set(false);
      },
    });
  }
}

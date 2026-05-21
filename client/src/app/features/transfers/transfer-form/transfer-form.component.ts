import { Component, inject, signal, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgStyle } from '@angular/common';
import { TransferService } from '../services/transfer.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { AttachmentUploaderComponent } from '../../../shared/components/attachment-uploader/attachment-uploader.component';
import { localIsoDate } from '../../../shared/utils/date.utils';
import { Transfer, TransferType, ACCOUNT_SUGGESTIONS } from '../../../shared/types/index';

interface TransferTypeOption {
  value: TransferType;
  label: string;
  description: string;
  icon: string;
  color: string;
}

@Component({
  selector: 'app-transfer-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NgStyle, SkeletonComponent, DatePickerComponent, AttachmentUploaderComponent],
  styles: [`
    /* ── Amount Hero ─────────────────────────────────────────── */
    .tf-amount-card {
      position: relative;
      overflow: hidden;
      border-radius: 1.25rem;
      background: linear-gradient(135deg, rgba(139,92,246,0.09) 0%, rgba(168,85,247,0.04) 100%);
      border: 1.5px solid rgba(139,92,246,0.2);
    }
    .tf-amount-hero {
      position: relative;
      padding: 2rem 2rem 1rem;
      text-align: center;
    }
    .tf-amount-hero::before {
      content: '';
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(139,92,246,0.05) 1px, transparent 1px);
      background-size: 20px 20px;
      pointer-events: none;
    }
    .tf-amount-label {
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #8B5CF6;
      margin-bottom: 0.75rem;
      display: block;
    }
    .tf-amount-row { display: flex; align-items: center; justify-content: center; gap: 0.375rem; }
    .tf-rupee {
      font-family: 'JetBrains Mono', monospace;
      font-size: 2rem;
      font-weight: 700;
      color: rgba(139,92,246,0.45);
      line-height: 1;
      margin-top: 0.125rem;
    }
    .tf-amount-input {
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
    .tf-amount-input::placeholder { color: rgba(139,92,246,0.2); }
    .tf-amount-input:focus { filter: drop-shadow(0 0 16px rgba(139,92,246,0.28)); }
    .tf-quick-chips {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0 1.5rem 1.25rem;
      justify-content: center;
      flex-wrap: wrap;
    }
    .tf-chip {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      border: 1.5px solid rgba(139,92,246,0.25);
      background: rgba(139,92,246,0.06);
      color: #8B5CF6;
      cursor: pointer;
      transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }
    .tf-chip:hover {
      background: rgba(139,92,246,0.14);
      border-color: rgba(139,92,246,0.45);
      transform: translateY(-2px) scale(1.05);
      box-shadow: 0 4px 12px rgba(139,92,246,0.2);
    }

    /* ── Section Cards ────────────────────────────────────────── */
    .tf-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.5rem;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .tf-card:focus-within {
      border-color: rgba(139,92,246,0.25);
      box-shadow: 0 0 0 3px rgba(139,92,246,0.05);
    }
    .tf-section-header {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-bottom: 1.125rem;
    }
    .tf-section-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #8B5CF6;
      flex-shrink: 0;
      box-shadow: 0 0 6px rgba(139,92,246,0.5);
    }
    .tf-section-label {
      font-size: 0.625rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }

    /* ── Transfer Type Selector ──────────────────────────────── */
    .tf-type-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 0.75rem; }
    .tf-type-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      padding: 1.125rem 0.5rem;
      border-radius: 1rem;
      border: 2px solid transparent;
      background: var(--color-bg-secondary);
      cursor: pointer;
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
      outline: none;
    }
    .tf-type-btn:hover { transform: translateY(-2px); }
    .tf-type-icon { font-size: 1.75rem; line-height: 1; transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1); }
    .tf-type-btn:hover .tf-type-icon { transform: scale(1.1); }
    .tf-type-name { font-size: 0.75rem; font-weight: 700; line-height: 1.2; color: var(--color-text-primary); }
    .tf-type-desc { font-size: 0.6rem; color: var(--color-text-muted); margin-top: 1px; }

    /* ── Direction indicator ─────────────────────────────────── */
    .tf-direction {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin: 0.875rem 0;
    }
    .tf-dir-line { flex: 1; height: 1px; background: var(--color-border); }
    .tf-dir-icon {
      width: 2rem;
      height: 2rem;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    /* ── Inputs ───────────────────────────────────────────────── */
    .tf-field { display: flex; flex-direction: column; gap: 0.375rem; }
    .tf-label { font-size: 0.75rem; font-weight: 600; color: var(--color-text-secondary); }
    .tf-input {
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
    .tf-input:focus {
      border-color: rgba(139,92,246,0.4);
      box-shadow: 0 0 0 3px rgba(139,92,246,0.08);
    }
    .tf-error { font-size: 0.7rem; color: #DC2626; margin-top: 0.125rem; }

    /* ── Actions ──────────────────────────────────────────────── */
    .tf-actions { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; margin-top: 0.25rem; }
    .tf-btn-cancel {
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
    .tf-btn-cancel:hover { background: var(--color-bg-secondary); border-color: rgba(139,92,246,0.2); }
    .tf-btn-submit {
      position: relative;
      overflow: hidden;
      padding: 0.7rem 2rem;
      border-radius: 2rem;
      border: none;
      background: linear-gradient(135deg, #8B5CF6 0%, #A855F7 100%);
      font-size: 0.875rem;
      font-weight: 700;
      color: #fff;
      cursor: pointer;
      letter-spacing: 0.02em;
      transition: all 0.22s cubic-bezier(0.34,1.56,0.64,1);
      box-shadow: 0 4px 18px rgba(139,92,246,0.38);
    }
    .tf-btn-submit::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, rgba(255,255,255,0.12), transparent);
      pointer-events: none;
    }
    .tf-btn-submit:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 28px rgba(139,92,246,0.48); }
    .tf-btn-submit:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div class="flex items-center gap-3">
          <a routerLink="/transfers" class="ft-back-btn flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </a>
          <div>
            <p class="ft-page-eyebrow" style="color: #8B5CF6;">Transactions</p>
            <h1 class="ft-page-title">{{ isEditMode() ? 'Edit Transfer' : 'Record Transfer' }}</h1>
          </div>
        </div>
      </div>

      @if (isLoadingData()) {
        <div class="ft-card"><app-skeleton variant="text" [lines]="6" /></div>
      } @else {

        <!-- Amount hero card -->
        <div class="tf-amount-card">
          <div class="tf-amount-hero">
            <span class="tf-amount-label">Transfer Amount</span>
            <div class="tf-amount-row">
              <span class="tf-rupee">₹</span>
              <input
                type="number"
                [formControl]="form.controls.amount"
                min="0"
                step="1"
                placeholder="0"
                class="tf-amount-input"
              />
            </div>
            @if (form.controls.amount.touched && form.controls.amount.invalid) {
              <p class="tf-error" style="margin-top: 0.375rem;">Enter a valid amount</p>
            }
          </div>
          <div class="tf-quick-chips">
            @for (q of quickAmounts; track q) {
              <button type="button" class="tf-chip" (click)="addAmount(q)">
                +{{ q >= 1000 ? (q/1000) + 'K' : q }}
              </button>
            }
          </div>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">

          <!-- Transfer type card -->
          <div class="tf-card">
            <div class="tf-section-header">
              <span class="tf-section-dot"></span>
              <span class="tf-section-label">Transfer Type</span>
            </div>
            <div class="tf-type-grid">
              @for (t of transferTypes; track t.value) {
                <button type="button"
                  class="tf-type-btn"
                  [ngStyle]="{
                    background: selectedType === t.value ? t.color + '18' : 'var(--color-bg-secondary)',
                    border: selectedType === t.value ? '2px solid ' + t.color : '2px solid transparent',
                    boxShadow: selectedType === t.value ? '0 4px 16px ' + t.color + '28' : 'none'
                  }"
                  (click)="selectType(t.value)">
                  <span class="tf-type-icon">{{ t.icon }}</span>
                  <div style="text-align: center;">
                    <p class="tf-type-name" [ngStyle]="{ color: selectedType === t.value ? t.color : 'var(--color-text-primary)' }">
                      {{ t.label }}
                    </p>
                    <p class="tf-type-desc">{{ t.description }}</p>
                  </div>
                </button>
              }
            </div>
          </div>

          <!-- Details card -->
          <div class="tf-card">
            <div class="tf-section-header">
              <span class="tf-section-dot"></span>
              <span class="tf-section-label">Details</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="tf-field">
                <label class="tf-label">From (Account / Person) *</label>
                <input
                  type="text"
                  formControlName="fromAccount"
                  class="tf-input"
                  [placeholder]="fromPlaceholder"
                  list="tf-from-suggestions"
                />
                <datalist id="tf-from-suggestions">
                  @for (acc of accountSuggestions; track acc) {
                    <option [value]="acc">{{ acc }}</option>
                  }
                </datalist>
                @if (form.controls.fromAccount.touched && form.controls.fromAccount.invalid) {
                  <span class="tf-error">From account is required</span>
                }
              </div>
              <div class="tf-field">
                <label class="tf-label">To (Account / Person) *</label>
                <input
                  type="text"
                  formControlName="toAccount"
                  class="tf-input"
                  [placeholder]="toPlaceholder"
                  list="tf-to-suggestions"
                />
                <datalist id="tf-to-suggestions">
                  @for (acc of accountSuggestions; track acc) {
                    <option [value]="acc">{{ acc }}</option>
                  }
                </datalist>
                @if (form.controls.toAccount.touched && form.controls.toAccount.invalid) {
                  <span class="tf-error">To account is required</span>
                }
              </div>
            </div>

            <div class="tf-direction">
              <div class="tf-dir-line"></div>
              <div class="tf-dir-icon" [ngStyle]="{ background: currentTypeColor + '18', color: currentTypeColor }">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/>
                </svg>
              </div>
              <div class="tf-dir-line"></div>
            </div>

            <div class="tf-field">
              <label class="tf-label">Date *</label>
              <app-date-picker
                formControlName="transactionDate"
                [invalid]="form.controls.transactionDate.touched && form.controls.transactionDate.invalid"
              />
            </div>
          </div>

          <!-- Memo card -->
          <div class="tf-card">
            <div class="tf-section-header">
              <span class="tf-section-dot"></span>
              <span class="tf-section-label">Memo</span>
            </div>
            <div class="tf-field">
              <label class="tf-label">Note <span style="font-weight: 400; opacity: 0.6;">(optional)</span></label>
              <input type="text" formControlName="notes" class="tf-input" placeholder="Add a memo…" />
            </div>
          </div>

          <!-- Attachments card (edit mode) -->
          @if (isEditMode() && transferId) {
            <div class="tf-card">
              <div class="tf-section-header">
                <span class="tf-section-dot"></span>
                <span class="tf-section-label">Attachments</span>
              </div>
              <app-attachment-uploader entityType="transfer" [entityId]="transferId!" />
            </div>
          }

          <!-- Action buttons -->
          <div class="tf-actions">
            <a routerLink="/transfers" class="tf-btn-cancel">Cancel</a>
            <button type="submit" class="tf-btn-submit" [disabled]="isLoading()">
              @if (isLoading()) { Saving… } @else { {{ isEditMode() ? 'Update Transfer' : 'Save Transfer' }} }
            </button>
          </div>

        </form>
      }

    </div>
  `,
})
export class TransferFormComponent implements OnInit {
  private readonly transferService = inject(TransferService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly isLoading = signal(false);
  readonly isLoadingData = signal(false);
  readonly isEditMode = signal(false);
  protected transferId: string | null = null;

  readonly accountSuggestions = ACCOUNT_SUGGESTIONS;
  readonly quickAmounts = [500, 1000, 5000, 10000, 25000, 50000];

  selectedType: TransferType = 'own_account';

  readonly transferTypes: TransferTypeOption[] = [
    {
      value: 'own_account',
      label: 'Own Account',
      description: 'Bank to bank',
      icon: '🏦',
      color: '#8B5CF6',
    },
    {
      value: 'to_person',
      label: 'Sent to Person',
      description: 'Money sent out',
      icon: '↗️',
      color: '#F97316',
    },
    {
      value: 'from_person',
      label: 'Received From',
      description: 'Money received',
      icon: '↙️',
      color: '#10B981',
    },
  ];

  get currentTypeColor(): string {
    return this.transferTypes.find(t => t.value === this.selectedType)?.color ?? '#8B5CF6';
  }

  get fromPlaceholder(): string {
    return this.selectedType === 'from_person' ? 'Person name…' : 'HDFC Bank, PayTM…';
  }

  get toPlaceholder(): string {
    return this.selectedType === 'to_person' ? 'Person name…' : 'SBI, Google Pay…';
  }

  readonly form = this.fb.group({
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    fromAccount: ['', [Validators.required, Validators.minLength(1)]],
    toAccount: ['', [Validators.required, Validators.minLength(1)]],
    transferType: ['own_account' as TransferType, Validators.required],
    transactionDate: [localIsoDate(), Validators.required],
    notes: [''],
  });

  ngOnInit(): void {
    this.transferId = this.route.snapshot.paramMap.get('id');
    if (this.transferId) {
      this.isEditMode.set(true);
      this.loadTransfer(this.transferId);
    }
  }

  private loadTransfer(id: string): void {
    this.isLoadingData.set(true);
    this.transferService.getTransferById(id).subscribe({
      next: transfer => {
        this.selectedType = transfer.transferType;
        this.form.patchValue({
          amount: transfer.amount,
          fromAccount: transfer.fromAccount,
          toAccount: transfer.toAccount,
          transferType: transfer.transferType,
          transactionDate: transfer.transactionDate.split('T')[0],
          notes: transfer.notes ?? '',
        });
        this.isLoadingData.set(false);
      },
      error: () => {
        this.isLoadingData.set(false);
        this.toast.error('Failed to load transfer');
        void this.router.navigate(['/transfers']);
      },
    });
  }

  selectType(type: TransferType): void {
    this.selectedType = type;
    this.form.controls.transferType.setValue(type);
  }

  addAmount(val: number): void {
    const current = this.form.controls.amount.value ?? 0;
    this.form.controls.amount.setValue(current + val);
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.isLoading.set(true);
    const raw = this.form.getRawValue();
    const payload: Partial<Transfer> = {
      amount: raw.amount!,
      fromAccount: raw.fromAccount!,
      toAccount: raw.toAccount!,
      transferType: raw.transferType as TransferType,
      transactionDate: raw.transactionDate!,
      notes: raw.notes || undefined,
    };

    const request = this.isEditMode() && this.transferId
      ? this.transferService.updateTransfer(this.transferId, payload)
      : this.transferService.createTransfer(payload);

    request.subscribe({
      next: () => {
        this.toast.success(this.isEditMode() ? 'Transfer updated!' : 'Transfer recorded!');
        void this.router.navigate(['/transfers']);
      },
      error: (err: { error?: { message?: string; error?: { message?: string; details?: { message: string }[] } } }) => {
        const serverMsg = err?.error?.error?.details?.[0]?.message || err?.error?.error?.message || err?.error?.message;
        this.toast.error(serverMsg ? `Save failed: ${serverMsg}` : 'Failed to save transfer. Check all required fields.');
        this.isLoading.set(false);
      },
    });
  }
}

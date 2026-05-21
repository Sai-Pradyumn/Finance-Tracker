import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgStyle } from '@angular/common';
import { ExpenseService } from '../services/expense.service';
import { GoalService } from '../../goals/services/goal.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonComponent } from '../../../shared/components/skeleton/skeleton.component';
import { DatePickerComponent } from '../../../shared/components/date-picker/date-picker.component';
import { ToggleComponent } from '../../../shared/components/toggle/toggle.component';
import { CategoryPickerComponent } from '../../../shared/components/category-picker/category-picker.component';
import { localIsoDate } from '../../../shared/utils/date.utils';
import { PAYMENT_METHODS, Expense, Goal } from '../../../shared/types/index';
import { CurrencyFormatPipe } from '../../../shared/pipes/currency-format.pipe';
import { AttachmentUploaderComponent } from '../../../shared/components/attachment-uploader/attachment-uploader.component';
import { SpendingRulesService, SpendingRule } from '../../spending-rules/spending-rules.service';

@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, NgStyle, SkeletonComponent, DatePickerComponent, ToggleComponent, CategoryPickerComponent, CurrencyFormatPipe, AttachmentUploaderComponent],
  styles: [`
    /* ── Amount Hero ─────────────────────────────────────────── */
    .ef-amount-card {
      position: relative;
      overflow: hidden;
      border-radius: 1.25rem;
      background: linear-gradient(135deg, rgba(255,92,92,0.10) 0%, rgba(192,57,43,0.04) 100%);
      border: 1.5px solid rgba(255,92,92,0.18);
      padding: 0;
    }
    .ef-amount-hero {
      position: relative;
      padding: 2rem 2rem 1rem;
      text-align: center;
    }
    .ef-amount-hero::before {
      content: '';
      position: absolute;
      inset: 0;
      background-image: radial-gradient(circle, rgba(255,92,92,0.05) 1px, transparent 1px);
      background-size: 20px 20px;
      pointer-events: none;
    }
    .ef-amount-label {
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #FF5C5C;
      margin-bottom: 0.75rem;
      display: block;
    }
    .ef-amount-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.375rem;
    }
    .ef-rupee {
      font-family: 'JetBrains Mono', monospace;
      font-size: 2rem;
      font-weight: 700;
      color: rgba(255,92,92,0.55);
      line-height: 1;
      margin-top: 0.125rem;
    }
    .ef-amount-input {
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
    .ef-amount-input::placeholder { color: rgba(255,92,92,0.25); }
    .ef-amount-input:focus { filter: drop-shadow(0 0 16px rgba(255,92,92,0.3)); }
    .ef-quick-chips {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0 1.5rem 1.25rem;
      justify-content: center;
      flex-wrap: wrap;
    }
    .ef-chip {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.3rem 0.75rem;
      border-radius: 99px;
      border: 1.5px solid rgba(255,92,92,0.25);
      background: rgba(255,92,92,0.06);
      color: #FF5C5C;
      cursor: pointer;
      transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1);
      letter-spacing: 0.02em;
    }
    .ef-chip:hover {
      background: rgba(255,92,92,0.14);
      border-color: rgba(255,92,92,0.45);
      transform: translateY(-2px) scale(1.05);
      box-shadow: 0 4px 12px rgba(255,92,92,0.2);
    }
    .ef-chip-clear {
      border-color: rgba(148,163,184,0.3);
      background: rgba(148,163,184,0.06);
      color: var(--color-text-muted);
    }
    .ef-chip-clear:hover {
      background: rgba(148,163,184,0.14);
      border-color: rgba(148,163,184,0.5);
      box-shadow: none;
    }

    /* ── Section Cards ────────────────────────────────────────── */
    .ef-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.5rem;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .ef-card:focus-within {
      border-color: rgba(255,92,92,0.25);
      box-shadow: 0 0 0 3px rgba(255,92,92,0.05);
    }
    .ef-section-header {
      display: flex;
      align-items: center;
      gap: 0.625rem;
      margin-bottom: 1.125rem;
    }
    .ef-section-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #FF5C5C;
      flex-shrink: 0;
      box-shadow: 0 0 6px rgba(255,92,92,0.5);
    }
    .ef-section-label {
      font-size: 0.625rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: var(--color-text-muted);
    }

    /* ── Rule Suggestion Banner ───────────────────────────────── */
    .ef-rule-banner {
      margin-top: 0.75rem;
      display: flex;
      align-items: center;
      gap: 0.625rem;
      padding: 0.625rem 0.875rem;
      border-radius: 0.75rem;
      background: rgba(99,102,241,0.07);
      border: 1px solid rgba(99,102,241,0.2);
      animation: efFadeIn 0.2s ease;
    }
    @keyframes efFadeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
    .ef-rule-text { font-size: 0.72rem; font-weight: 600; color: #6366f1; }
    .ef-rule-apply {
      margin-left: auto;
      font-size: 0.68rem;
      font-weight: 700;
      color: #6366f1;
      background: rgba(99,102,241,0.15);
      border: none;
      border-radius: 6px;
      padding: 0.2rem 0.625rem;
      cursor: pointer;
      transition: background 0.15s;
    }
    .ef-rule-apply:hover { background: rgba(99,102,241,0.28); }
    .ef-rule-dismiss {
      font-size: 0.72rem;
      color: var(--color-text-muted);
      background: none;
      border: none;
      cursor: pointer;
      padding: 0.125rem 0.25rem;
      border-radius: 4px;
      transition: color 0.15s;
    }
    .ef-rule-dismiss:hover { color: var(--color-text-primary); }

    /* ── Payment Method Grid ─────────────────────────────────── */
    .ef-pm-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.375rem;
      padding: 0.75rem 0.5rem;
      border-radius: 0.875rem;
      border: 1.5px solid transparent;
      background: var(--color-bg-secondary);
      cursor: pointer;
      transition: all 0.2s cubic-bezier(0.34,1.56,0.64,1);
      outline: none;
    }
    .ef-pm-btn:hover {
      transform: translateY(-2px) scale(1.03);
      background: rgba(255,92,92,0.06);
      border-color: rgba(255,92,92,0.2);
      box-shadow: 0 4px 14px rgba(255,92,92,0.1);
    }
    .ef-pm-btn.active {
      background: rgba(255,92,92,0.10);
      border-color: #FF5C5C;
      box-shadow: 0 4px 16px rgba(255,92,92,0.22);
    }
    .ef-pm-icon { font-size: 1.25rem; line-height: 1; }
    .ef-pm-label {
      font-size: 0.58rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      color: var(--color-text-secondary);
    }
    .ef-pm-btn.active .ef-pm-label { color: #FF5C5C; }

    /* ── Interval Selector ────────────────────────────────────── */
    .ef-interval-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 0.5rem; margin-top: 0.875rem; }
    .ef-interval-btn {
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
    .ef-interval-btn:hover { border-color: rgba(255,92,92,0.35); color: #FF5C5C; transform: translateY(-1px); }
    .ef-interval-btn.active { background: #FF5C5C; border-color: #FF5C5C; color: #fff; box-shadow: 0 3px 10px rgba(255,92,92,0.35); }

    /* ── Action Row ───────────────────────────────────────────── */
    .ef-actions { display: flex; align-items: center; justify-content: flex-end; gap: 0.75rem; margin-top: 0.25rem; }
    .ef-btn-cancel {
      padding: 0.625rem 1.25rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: transparent;
      font-size: 0.8125rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      text-decoration: none;
      transition: all 0.18s ease;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
    }
    .ef-btn-cancel:hover { background: var(--color-bg-secondary); border-color: rgba(255,92,92,0.2); }
    .ef-btn-secondary {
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
    .ef-btn-secondary:hover:not(:disabled) { background: var(--color-bg-secondary); border-color: rgba(255,92,92,0.2); }
    .ef-btn-secondary:disabled { opacity: 0.45; cursor: not-allowed; }
    .ef-btn-submit {
      position: relative;
      overflow: hidden;
      padding: 0.7rem 2rem;
      border-radius: 0.875rem;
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
    .ef-btn-submit::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(135deg, rgba(255,255,255,0.12), transparent);
      pointer-events: none;
    }
    .ef-btn-submit:hover:not(:disabled) {
      transform: translateY(-2px);
      box-shadow: 0 8px 28px rgba(255,92,92,0.45);
    }
    .ef-btn-submit:active:not(:disabled) { transform: translateY(0); }
    .ef-btn-submit:disabled { opacity: 0.55; cursor: not-allowed; transform: none; }

    /* ── Inputs ───────────────────────────────────────────────── */
    .ef-field { display: flex; flex-direction: column; gap: 0.375rem; }
    .ef-label { font-size: 0.75rem; font-weight: 600; color: var(--color-text-secondary); }
    .ef-input {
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
    .ef-input:focus {
      border-color: rgba(255,92,92,0.4);
      box-shadow: 0 0 0 3px rgba(255,92,92,0.08);
    }
    .ef-textarea { resize: vertical; min-height: 4.5rem; }
    .ef-error { font-size: 0.7rem; color: #DC2626; margin-top: 0.125rem; }

    /* ── Impulse Modal ─────────────────────────────────────────── */
    .ef-modal-overlay {
      position: fixed;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 1rem;
      background: rgba(0,0,0,0.6);
      backdrop-filter: blur(6px);
    }
    .ef-modal {
      width: 100%;
      max-width: 22rem;
      border-radius: 1.5rem;
      padding: 1.75rem;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      box-shadow: 0 24px 64px rgba(0,0,0,0.4);
      animation: efModalIn 0.22s cubic-bezier(0.34,1.56,0.64,1);
    }
    @keyframes efModalIn { from { opacity: 0; transform: scale(0.88) translateY(12px); } to { opacity: 1; transform: none; } }
    .ef-impulse-emoji { font-size: 3rem; margin-bottom: 0.75rem; display: block; animation: efFloat 3s ease-in-out infinite; }
    @keyframes efFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
    .ef-impulse-title {
      font-family: 'Syne', sans-serif;
      font-weight: 800;
      font-size: 1.25rem;
      color: var(--color-text-primary);
      letter-spacing: -0.02em;
      margin-bottom: 0.375rem;
    }
    .ef-impulse-sub { font-size: 0.8125rem; color: var(--color-text-secondary); line-height: 1.55; }
    .ef-impulse-checks { display: flex; flex-direction: column; gap: 0.5rem; margin: 1.125rem 0; }
    .ef-check-item {
      padding: 0.625rem 0.875rem;
      border-radius: 0.75rem;
      font-size: 0.8rem;
      font-weight: 600;
    }
    .ef-modal-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; margin-top: 1rem; }
    .ef-modal-cancel {
      padding: 0.625rem;
      border-radius: 0.75rem;
      border: 1.5px solid var(--color-border);
      background: transparent;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--color-text-secondary);
      cursor: pointer;
      transition: background 0.15s;
    }
    .ef-modal-cancel:hover { background: var(--color-bg-secondary); }
    .ef-modal-confirm {
      padding: 0.625rem;
      border-radius: 0.75rem;
      border: none;
      background: linear-gradient(135deg, #FF5C5C, #C0392B);
      font-size: 0.8rem;
      font-weight: 700;
      color: #fff;
      cursor: pointer;
      transition: all 0.18s cubic-bezier(0.34,1.56,0.64,1);
      box-shadow: 0 3px 12px rgba(255,92,92,0.35);
    }
    .ef-modal-confirm:hover { transform: translateY(-1px); box-shadow: 0 6px 20px rgba(255,92,92,0.45); }
  `],
  template: `
    <div class="ft-page stagger">

      <!-- Page header -->
      <div class="ft-page-header">
        <div class="flex items-center gap-3">
          <a routerLink="/expenses" class="ft-back-btn flex items-center justify-center flex-shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
          </a>
          <div>
            <p class="ft-page-eyebrow" style="color: #FF5C5C;">Transactions</p>
            <h1 class="ft-page-title">{{ isEditMode() ? 'Edit Expense' : 'Add Expense' }}</h1>
          </div>
        </div>
      </div>

      @if (isLoadingExpense()) {
        <div class="ft-card"><app-skeleton variant="text" [lines]="8" /></div>
      } @else {

        <!-- Amount hero card -->
        <div class="ef-amount-card">
          <div class="ef-amount-hero">
            <span class="ef-amount-label">Amount</span>
            <div class="ef-amount-row">
              <span class="ef-rupee">₹</span>
              <input
                type="number"
                [formControl]="form.controls.amount"
                min="0"
                step="1"
                placeholder="0"
                class="ef-amount-input"
              />
            </div>
            @if (form.controls.amount.touched && form.controls.amount.invalid) {
              <p class="ef-error" style="margin-top: 0.375rem;">Enter a valid amount</p>
            }
          </div>
          <div class="ef-quick-chips">
            @for (q of quickAmounts; track q) {
              <button type="button" class="ef-chip" (click)="addAmount(q)">
                +{{ q >= 1000 ? (q/1000) + 'K' : q }}
              </button>
            }
            <button type="button" class="ef-chip ef-chip-clear" (click)="clearAmount()">Clear</button>
          </div>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4">

          <!-- Category card -->
          <div class="ef-card">
            <div class="ef-section-header">
              <span class="ef-section-dot"></span>
              <span class="ef-section-label">Category</span>
            </div>
            <app-category-picker formControlName="categoryId" label="" [required]="true" />
            @if (form.controls.categoryId.touched && form.controls.categoryId.invalid) {
              <span class="ef-error mt-2 block">Please select a category</span>
            }
            @if (ruleSuggestion()) {
              <div class="ef-rule-banner">
                <span style="font-size: 0.9rem;">⚡</span>
                <span class="ef-rule-text">Rule match: <strong>{{ ruleSuggestion()!.name }}</strong></span>
                <button type="button" class="ef-rule-apply" (click)="applyRuleSuggestion()">Apply</button>
                <button type="button" class="ef-rule-dismiss" (click)="ruleSuggestion.set(null)">✕</button>
              </div>
            }
          </div>

          <!-- Details card -->
          <div class="ef-card">
            <div class="ef-section-header">
              <span class="ef-section-dot"></span>
              <span class="ef-section-label">Details</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="ef-field">
                <label class="ef-label" for="ef-title">Description *</label>
                <input
                  id="ef-title"
                  type="text"
                  formControlName="title"
                  class="ef-input"
                  placeholder="e.g., Grocery shopping, Netflix"
                />
                @if (form.controls.title.touched && form.controls.title.invalid) {
                  <span class="ef-error">Title is required</span>
                }
              </div>
              <div class="ef-field">
                <label class="ef-label">Date *</label>
                <app-date-picker
                  formControlName="transactionDate"
                  [invalid]="form.controls.transactionDate.touched && form.controls.transactionDate.invalid"
                />
              </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div class="ef-field">
                <label class="ef-label">Note <span style="font-weight: 400; opacity: 0.6;">(optional)</span></label>
                <textarea
                  formControlName="notes"
                  class="ef-input ef-textarea"
                  rows="2"
                  placeholder="Any extra details about this expense…"
                ></textarea>
              </div>
              <div class="ef-field">
                <label class="ef-label">Tags <span style="font-weight: 400; opacity: 0.6;">(optional)</span></label>
                <input
                  type="text"
                  formControlName="tagsInput"
                  class="ef-input"
                  placeholder="food, monthly, work"
                />
                <span style="font-size: 0.68rem; color: var(--color-text-muted); margin-top: 0.125rem;">Separate with commas</span>
              </div>
            </div>
          </div>

          <!-- Payment method card -->
          <div class="ef-card">
            <div class="ef-section-header">
              <span class="ef-section-dot"></span>
              <span class="ef-section-label">Payment Method</span>
            </div>
            <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">
              @for (method of paymentMethods; track method.value) {
                <button
                  type="button"
                  class="ef-pm-btn"
                  [class.active]="selectedPaymentMethod === method.value"
                  (click)="selectPaymentMethod(method.value)">
                  <span class="ef-pm-icon">{{ method.icon }}</span>
                  <span class="ef-pm-label">{{ method.label }}</span>
                </button>
              }
            </div>
            @if (form.controls.paymentMethod.touched && form.controls.paymentMethod.invalid) {
              <span class="ef-error mt-2 block">Select a payment method</span>
            }
          </div>

          <!-- Options card -->
          <div class="ef-card">
            <div class="ef-section-header">
              <span class="ef-section-dot"></span>
              <span class="ef-section-label">Options</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <app-toggle formControlName="isRecurring" label="Recurring" description="Repeats on a schedule" color="#FF5C5C" />
              <app-toggle formControlName="countInTotals" label="Count in Expenses" description="Include in totals & reports" color="#FF5C5C" />
            </div>
            @if (form.controls.isRecurring.value) {
              <div class="ef-field mt-4">
                <label class="ef-label">Recurring Interval</label>
                <div class="ef-interval-grid">
                  @for (interval of recurringIntervals; track interval.value) {
                    <button
                      type="button"
                      class="ef-interval-btn"
                      [class.active]="form.controls.recurringInterval.value === interval.value"
                      (click)="form.controls.recurringInterval.setValue(interval.value)">
                      {{ interval.label }}
                    </button>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Attachments card (edit mode only) -->
          @if (isEditMode() && expenseId) {
            <div class="ef-card">
              <div class="ef-section-header">
                <span class="ef-section-dot"></span>
                <span class="ef-section-label">Attachments</span>
              </div>
              <app-attachment-uploader entityType="expense" [entityId]="expenseId!" />
            </div>
          }

          <!-- Action buttons -->
          <div class="ef-actions">
            <a routerLink="/expenses" class="ef-btn-cancel">Cancel</a>
            <button
              type="button"
              class="ef-btn-secondary"
              [disabled]="isLoading() || form.invalid"
              (click)="onSubmit(true)">
              Save & Add Another
            </button>
            <button
              type="submit"
              class="ef-btn-submit"
              [disabled]="isLoading()">
              @if (isLoading()) { Saving… } @else { {{ isEditMode() ? 'Update Expense' : 'Add Expense' }} }
            </button>
          </div>

        </form>
      }

      <!-- Anti-Impulse Delay Modal -->
      @if (showImpulseCheck()) {
        <div class="ef-modal-overlay">
          <div class="ef-modal">
            <div style="text-align: center; margin-bottom: 1rem;">
              <span class="ef-impulse-emoji">🤔</span>
              <h3 class="ef-impulse-title">Wait 24 Hours?</h3>
              <p class="ef-impulse-sub">
                You're about to log <strong>{{ impulseAmount() | currencyFormat }}</strong> — a high-value expense.
                Research shows a 24-hour pause on large purchases significantly reduces regret.
              </p>
            </div>

            <div class="ef-impulse-checks">
              <div class="ef-check-item" style="background: rgba(245,158,11,0.08); border: 1px solid rgba(245,158,11,0.2); color: #F59E0B;">
                Will this matter next month?
              </div>
              <div class="ef-check-item" style="background: rgba(59,130,246,0.08); border: 1px solid rgba(59,130,246,0.2); color: #3B82F6;">
                Is there a cheaper alternative?
              </div>
              <div class="ef-check-item" style="background: rgba(139,92,246,0.08); border: 1px solid rgba(139,92,246,0.2); color: #8B5CF6;">
                Does this align with your goals?
              </div>
              @if (goalConsequence()) {
                <div class="ef-check-item" style="background: rgba(255,92,92,0.08); border: 1px solid rgba(255,92,92,0.2);">
                  <div style="display: flex; align-items: center; gap: 0.5rem; color: #FF5C5C;">
                    <span>{{ goalConsequence()!.icon }}</span>
                    <span>Delays "{{ goalConsequence()!.title }}" by ~{{ goalConsequence()!.daysDelay }} days</span>
                  </div>
                </div>
              }
            </div>

            <div class="ef-modal-btns">
              <button type="button" class="ef-modal-cancel" (click)="dismissImpulseCheck()">
                I'll reconsider
              </button>
              <button type="button" class="ef-modal-confirm" (click)="confirmImpulseAndSave()">
                Yes, save it
              </button>
            </div>
          </div>
        </div>
      }

    </div>
  `,
})
export class ExpenseFormComponent implements OnInit {
  private readonly expenseService = inject(ExpenseService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly rulesSvc = inject(SpendingRulesService);

  private readonly goalService = inject(GoalService);

  private allRules: SpendingRule[] = [];
  readonly ruleSuggestion = signal<SpendingRule | null>(null);

  readonly isLoading = signal(false);
  readonly isLoadingExpense = signal(false);
  readonly isEditMode = signal(false);
  readonly showImpulseCheck = signal(false);
  readonly impulseAmount = signal(0);
  private pendingAddAnother = false;
  protected expenseId: string | null = null;
  private readonly _goals = signal<Goal[]>([]);

  readonly goalConsequence = computed(() => {
    const goals = this._goals().filter(g => !g.isCompleted);
    const amt = this.impulseAmount();
    if (!goals.length || !amt) return null;

    const nearest = goals.reduce((best, g) => {
      const remA = g.targetAmount - g.currentAmount;
      const remB = best.targetAmount - best.currentAmount;
      return remA < remB ? g : best;
    }, goals[0]);

    const remaining = nearest.targetAmount - nearest.currentAmount;
    if (remaining <= 0) return null;

    const monthlySavings = 5000;
    const daysDelay = Math.max(1, Math.round((amt / monthlySavings) * 30));
    return { title: nearest.title, icon: nearest.icon ?? '⭐', daysDelay };
  });

  readonly paymentMethods = PAYMENT_METHODS;
  readonly quickAmounts = [100, 200, 500, 1000, 2000, 5000];
  readonly recurringIntervals = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
    { value: 'yearly', label: 'Yearly' },
  ];

  selectedPaymentMethod = '';

  readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.minLength(1), Validators.maxLength(200)]],
    amount: [null as number | null, [Validators.required, Validators.min(0.01)]],
    categoryId: ['', Validators.required],
    paymentMethod: ['', Validators.required],
    transactionDate: [this.todayStr(), Validators.required],
    notes: [''],
    tagsInput: [''],
    isRecurring: [false],
    recurringInterval: ['monthly'],
    countInTotals: [true],
  });

  ngOnInit(): void {
    this.expenseId = this.route.snapshot.paramMap.get('id');
    if (this.expenseId) {
      this.isEditMode.set(true);
      this.loadExpense(this.expenseId);
    }
    this.goalService.getGoals().subscribe({
      next: goals => this._goals.set(goals),
      error: () => {},
    });
    this.rulesSvc.getAll().subscribe({ next: r => { this.allRules = r; } });
    this.form.controls['title'].valueChanges.subscribe(val => {
      const match = this.rulesSvc.applyRules(val ?? '', this.form.controls['notes'].value ?? '', this.allRules);
      this.ruleSuggestion.set(match);
    });
  }

  applyRuleSuggestion(): void {
    const rule = this.ruleSuggestion();
    if (!rule) return;
    if (rule.action.categoryId) this.form.patchValue({ categoryId: rule.action.categoryId });
    if (rule.action.tags?.length) {
      const existing = this.form.controls['tagsInput'].value ?? '';
      const newTags = rule.action.tags.join(', ');
      this.form.patchValue({ tagsInput: existing ? `${existing}, ${newTags}` : newTags });
    }
    this.ruleSuggestion.set(null);
  }

  private loadExpense(id: string): void {
    this.isLoadingExpense.set(true);
    this.expenseService.getExpenseById(id).subscribe({
      next: expense => {
        this.selectedPaymentMethod = expense.paymentMethod;
        this.form.patchValue({
          title: expense.title,
          amount: expense.amount,
          categoryId: expense.categoryId,
          paymentMethod: expense.paymentMethod,
          transactionDate: expense.transactionDate.split('T')[0],
          notes: expense.notes ?? '',
          tagsInput: expense.tags?.join(', ') ?? '',
          isRecurring: expense.isRecurring,
          recurringInterval: expense.recurringInterval ?? 'monthly',
          countInTotals: expense.countInTotals ?? true,
        });
        this.isLoadingExpense.set(false);
      },
      error: () => {
        this.isLoadingExpense.set(false);
        this.toast.error('Failed to load expense');
        void this.router.navigate(['/expenses']);
      },
    });
  }

  selectPaymentMethod(value: string): void {
    this.selectedPaymentMethod = value;
    this.form.controls.paymentMethod.setValue(value);
    this.form.controls.paymentMethod.markAsTouched();
  }

  addAmount(val: number): void {
    const current = this.form.controls.amount.value ?? 0;
    this.form.controls.amount.setValue(current + val);
  }

  clearAmount(): void {
    this.form.controls.amount.setValue(null);
  }

  private todayStr(): string {
    return localIsoDate();
  }

  dismissImpulseCheck(): void {
    this.showImpulseCheck.set(false);
  }

  confirmImpulseAndSave(): void {
    this.showImpulseCheck.set(false);
    this.doSave(this.pendingAddAnother);
  }

  onSubmit(addAnother = false): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const amount = this.form.controls.amount.value ?? 0;
    if (!this.isEditMode() && amount >= 2000) {
      this.impulseAmount.set(amount);
      this.pendingAddAnother = addAnother;
      this.showImpulseCheck.set(true);
      return;
    }

    this.doSave(addAnother);
  }

  private doSave(addAnother = false): void {
    this.isLoading.set(true);
    const raw = this.form.getRawValue();
    const tags = (raw.tagsInput ?? '').split(',').map((t: string) => t.trim()).filter(Boolean);
    const payload: Partial<Expense> = {
      title: raw.title!,
      amount: raw.amount!,
      categoryId: raw.categoryId!,
      paymentMethod: raw.paymentMethod as Expense['paymentMethod'],
      transactionDate: raw.transactionDate!,
      notes: raw.notes || undefined,
      tags,
      isRecurring: raw.isRecurring ?? false,
      recurringInterval: raw.isRecurring ? (raw.recurringInterval as Expense['recurringInterval']) : undefined,
      countInTotals: raw.countInTotals ?? true,
    };

    const request = this.isEditMode() && this.expenseId
      ? this.expenseService.updateExpense(this.expenseId, payload)
      : this.expenseService.createExpense(payload);

    request.subscribe({
      next: () => {
        this.toast.success(this.isEditMode() ? 'Expense updated!' : 'Expense added!');
        if (addAnother && !this.isEditMode()) {
          this.form.reset({
            transactionDate: this.todayStr(),
            isRecurring: false,
            recurringInterval: 'monthly',
            countInTotals: true,
          });
          this.selectedPaymentMethod = '';
          this.isLoading.set(false);
        } else {
          void this.router.navigate(['/expenses']);
        }
      },
      error: (err: { error?: { message?: string; error?: { message?: string; details?: { message: string }[] } } }) => {
        const serverMsg =
          err?.error?.error?.details?.[0]?.message ||
          err?.error?.error?.message ||
          err?.error?.message;
        this.toast.error(serverMsg ? `Save failed: ${serverMsg}` : 'Failed to save expense. Check all required fields.');
        this.isLoading.set(false);
      },
    });
  }
}

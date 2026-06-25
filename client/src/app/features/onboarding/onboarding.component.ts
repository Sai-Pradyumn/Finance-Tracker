import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgStyle } from '@angular/common';
import { OnboardingService } from './onboarding.service';

interface OnboardingData {
  income: number;
  categories: string[];
  budget: number;
  goalTitle: string;
  goalAmount: number;
  goalDeadline: string;
}

const STORAGE_KEY = 'ft_onboarding';
const DONE_KEY    = 'ft_onboarding_done';

const TOTAL_STEPS = 6;

const QUICK_INCOME_OPTIONS = [
  { label: '₹20k',  value: 20000 },
  { label: '₹30k',  value: 30000 },
  { label: '₹50k',  value: 50000 },
  { label: '₹75k',  value: 75000 },
  { label: '₹1L',   value: 100000 },
];

const CATEGORY_OPTIONS = [
  { id: 'food',           label: 'Food',           emoji: '🍔' },
  { id: 'transport',      label: 'Transport',       emoji: '🚗' },
  { id: 'housing',        label: 'Housing',         emoji: '🏠' },
  { id: 'health',         label: 'Health',          emoji: '💊' },
  { id: 'shopping',       label: 'Shopping',        emoji: '🛍️' },
  { id: 'entertainment',  label: 'Entertainment',   emoji: '🎬' },
  { id: 'education',      label: 'Education',       emoji: '📚' },
  { id: 'subscriptions',  label: 'Subscriptions',   emoji: '📱' },
  { id: 'savings',        label: 'Savings',         emoji: '💰' },
  { id: 'investments',    label: 'Investments',     emoji: '📈' },
];

@Component({
  selector: 'app-onboarding',
  standalone: true,
  imports: [FormsModule, NgStyle],
  template: `
    <div class="min-h-screen flex items-center justify-center p-4"
      style="background: var(--color-bg);">

      <!-- Decorative background circles -->
      <div class="fixed inset-0 pointer-events-none overflow-hidden">
        <div class="absolute" style="top:-120px;right:-120px;width:480px;height:480px;border:2px solid rgba(255,92,92,0.07);border-radius:9999px;"></div>
        <div class="absolute" style="top:60px;right:60px;width:240px;height:240px;border:1.5px solid rgba(255,92,92,0.05);border-radius:9999px;"></div>
        <div class="absolute" style="bottom:-150px;left:-150px;width:520px;height:520px;border:2px solid rgba(255,92,92,0.05);border-radius:9999px;"></div>
        <div class="absolute" style="bottom:60px;left:60px;width:180px;height:180px;border:1.5px solid rgba(139,92,246,0.06);border-radius:9999px;"></div>
        <div class="absolute inset-0" style="background-image:radial-gradient(circle,rgba(255,92,92,0.04) 1px,transparent 1px);background-size:32px 32px;"></div>
      </div>

      <!-- Wizard Card -->
      <div class="relative w-full max-w-md animate-fade-in"
        style="background:var(--color-surface);border-radius:1.5rem;box-shadow:0 24px 64px rgba(0,0,0,0.12);border:1px solid var(--color-border);overflow:hidden;">

        <!-- Top accent bar -->
        <div style="height:4px;background:linear-gradient(90deg,#FF5C5C,#8b5cf6);"></div>

        <div class="p-7 sm:p-8">

          <!-- Step indicator -->
          @if (currentStep() > 1 && currentStep() < TOTAL_STEPS) {
            <div class="flex items-center justify-center gap-2 mb-5">
              @for (s of stepNumbers; track s) {
                <div class="flex items-center">
                  <div class="relative flex items-center justify-center transition-all duration-300"
                    [ngStyle]="stepDotStyle(s)">
                    @if (s < currentStep()) {
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12"/>
                      </svg>
                    } @else if (s === currentStep()) {
                      <span style="font-size:0.6rem;font-weight:800;color:#fff;">{{ s }}</span>
                    } @else {
                      <span style="font-size:0.6rem;font-weight:700;color:var(--color-text-muted);">{{ s }}</span>
                    }
                  </div>
                  @if (s < TOTAL_STEPS - 1) {
                    <div class="mx-1 transition-all duration-500"
                      style="width:20px;height:2px;border-radius:1px;"
                      [ngStyle]="{ background: s < currentStep() ? '#FF5C5C' : 'var(--color-border)' }">
                    </div>
                  }
                </div>
              }
            </div>
          }

          <!-- Progress bar -->
          @if (currentStep() > 1 && currentStep() < TOTAL_STEPS) {
            <div class="mb-6" style="height:4px;background:var(--color-border);border-radius:2px;overflow:hidden;">
              <div class="h-full transition-all duration-500"
                style="background:linear-gradient(90deg,#FF5C5C,#8b5cf6);border-radius:2px;"
                [ngStyle]="{ width: progressWidth() }">
              </div>
            </div>
          }

          <!-- ── Step 1: Welcome ── -->
          @if (currentStep() === 1) {
            <div class="text-center animate-fade-in">
              <!-- FT Logo animation -->
              <div class="flex items-center justify-center mb-6">
                <div class="w-20 h-20 rounded-2xl flex items-center justify-center animate-scale-in"
                  style="background:linear-gradient(135deg,#FF5C5C,#FF3B30);box-shadow:0 12px 40px rgba(255,92,92,0.35);">
                  <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.875rem;color:#fff;letter-spacing:-0.03em;">FT</span>
                </div>
              </div>
              <h1 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.75rem;color:var(--color-text-primary);letter-spacing:-0.035em;line-height:1.1;margin-bottom:0.75rem;">
                Welcome to<br>FinanceTracker
              </h1>
              <p style="font-size:0.9375rem;color:var(--color-text-secondary);line-height:1.6;margin-bottom:2rem;">
                Your AI-powered personal finance companion. Let's set things up in under 2 minutes.
              </p>
              <button class="btn btn-primary w-full" style="font-size:1rem;padding:0.875rem 1.5rem;" (click)="nextStep()">
                Get Started
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                </svg>
              </button>
              <p class="mt-4" style="font-size:0.75rem;color:var(--color-text-muted);">
                Takes about 90 seconds · You can change these later
              </p>
            </div>
          }

          <!-- ── Step 2: Set Income ── -->
          @if (currentStep() === 2) {
            <div class="animate-fade-in">
              <div class="text-center mb-6">
                <div class="text-5xl mb-4 animate-float inline-block">💰</div>
                <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.375rem;color:var(--color-text-primary);letter-spacing:-0.03em;margin-bottom:0.375rem;">
                  What's your monthly income?
                </h2>
                <p style="font-size:0.875rem;color:var(--color-text-muted);">
                  We'll use this to calculate your savings rate
                </p>
              </div>

              <!-- Quick-select chips -->
              <div class="flex flex-wrap gap-2 justify-center mb-5">
                @for (opt of QUICK_INCOME_OPTIONS; track opt.value) {
                  <button
                    class="transition-all duration-200"
                    style="padding:0.4375rem 1rem;border-radius:999px;font-size:0.875rem;font-weight:600;border:1.5px solid;cursor:pointer;"
                    [ngStyle]="incomeChipStyle(opt.value)"
                    (click)="selectIncome(opt.value)">
                    {{ opt.label }}
                  </button>
                }
              </div>

              <!-- Custom amount input -->
              <div style="position:relative;">
                <span style="position:absolute;left:1rem;top:50%;transform:translateY(-50%);font-family:'JetBrains Mono',monospace;font-size:1.125rem;font-weight:700;color:var(--color-text-muted);">₹</span>
                <input
                  type="number"
                  [(ngModel)]="data.income"
                  placeholder="Enter custom amount"
                  min="0"
                  style="width:100%;padding:0.875rem 1rem 0.875rem 2.25rem;border-radius:0.875rem;border:1.5px solid var(--color-border);background:var(--color-bg);color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;font-size:1.125rem;font-weight:700;outline:none;transition:border-color 0.2s;box-sizing:border-box;"
                  (focus)="onInputFocus($event)"
                  (blur)="onInputBlur($event)"
                />
              </div>

              @if (data.income > 0) {
                <p class="mt-3 text-center" style="font-size:0.8125rem;color:var(--color-text-secondary);">
                  Monthly income: <strong style="color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;">{{ formatINR(data.income) }}</strong>
                </p>
              }
            </div>
          }

          <!-- ── Step 3: Key Categories ── -->
          @if (currentStep() === 3) {
            <div class="animate-fade-in">
              <div class="text-center mb-6">
                <div class="text-5xl mb-4 animate-float inline-block">🛒</div>
                <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.375rem;color:var(--color-text-primary);letter-spacing:-0.03em;margin-bottom:0.375rem;">
                  What do you spend most on?
                </h2>
                <p style="font-size:0.875rem;color:var(--color-text-muted);">
                  Select at least 2 categories to track
                </p>
              </div>

              <div class="flex flex-wrap gap-2 justify-center">
                @for (cat of CATEGORY_OPTIONS; track cat.id) {
                  <button
                    class="transition-all duration-200"
                    style="padding:0.5rem 1rem;border-radius:999px;font-size:0.875rem;font-weight:600;border:1.5px solid;cursor:pointer;display:flex;align-items:center;gap:0.375rem;"
                    [ngStyle]="categoryChipStyle(cat.id)"
                    (click)="toggleCategory(cat.id)">
                    <span>{{ cat.emoji }}</span>
                    <span>{{ cat.label }}</span>
                  </button>
                }
              </div>

              @if (data.categories.length > 0) {
                <p class="mt-4 text-center" style="font-size:0.8125rem;color:var(--color-text-muted);">
                  {{ data.categories.length }} selected
                  @if (data.categories.length < 2) {
                    · <span style="color:#f59e0b;">Select at least 1 more</span>
                  }
                </p>
              }
            </div>
          }

          <!-- ── Step 4: Set Budget ── -->
          @if (currentStep() === 4) {
            <div class="animate-fade-in">
              <div class="text-center mb-6">
                <div class="text-5xl mb-4 animate-float inline-block">🎯</div>
                <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.375rem;color:var(--color-text-primary);letter-spacing:-0.03em;margin-bottom:0.375rem;">
                  Set your monthly budget
                </h2>
                <p style="font-size:0.875rem;color:var(--color-text-muted);">
                  How much do you want to spend per month?
                </p>
              </div>

              <!-- Slider -->
              <div class="mb-4">
                <div class="flex items-center justify-between mb-3">
                  <span style="font-size:0.75rem;font-weight:600;color:var(--color-text-muted);">₹0</span>
                  <div style="text-align:center;">
                    <div style="font-family:'JetBrains Mono',monospace;font-size:1.5rem;font-weight:800;color:var(--color-text-primary);letter-spacing:-0.03em;">
                      {{ formatINR(data.budget) }}
                    </div>
                    <div style="font-size:0.75rem;color:var(--color-text-muted);">monthly budget</div>
                  </div>
                  <span style="font-size:0.75rem;font-weight:600;color:var(--color-text-muted);">{{ formatINR(sliderMax()) }}</span>
                </div>
                <input
                  type="range"
                  [(ngModel)]="data.budget"
                  [min]="0"
                  [max]="sliderMax()"
                  [step]="500"
                  style="width:100%;accent-color:#FF5C5C;cursor:pointer;"
                />
              </div>

              <!-- Budget presets -->
              <div class="flex gap-2 justify-center mb-4">
                @for (pct of [60, 70, 80, 90]; track pct) {
                  <button
                    class="transition-all duration-150"
                    style="padding:0.3125rem 0.75rem;border-radius:999px;font-size:0.8125rem;font-weight:600;border:1.5px solid;cursor:pointer;"
                    [ngStyle]="budgetPresetStyle(pct)"
                    (click)="setBudgetPercent(pct)">
                    {{ pct }}%
                  </button>
                }
              </div>

              <!-- Custom input -->
              <div style="position:relative;">
                <span style="position:absolute;left:1rem;top:50%;transform:translateY(-50%);font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:700;color:var(--color-text-muted);">₹</span>
                <input
                  type="number"
                  [(ngModel)]="data.budget"
                  placeholder="Custom budget"
                  min="0"
                  style="width:100%;padding:0.75rem 1rem 0.75rem 2.25rem;border-radius:0.875rem;border:1.5px solid var(--color-border);background:var(--color-bg);color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:700;outline:none;transition:border-color 0.2s;box-sizing:border-box;"
                  (focus)="onInputFocus($event)"
                  (blur)="onInputBlur($event)"
                />
              </div>

              @if (data.income > 0) {
                <div class="mt-4 p-3 rounded-xl" style="background:rgba(16,185,129,0.07);border:1px solid rgba(16,185,129,0.15);">
                  <p style="font-size:0.8125rem;color:#059669;font-weight:600;text-align:center;">
                    💚 {{ formatINR(data.income - data.budget) }} remaining after budget
                    ({{ remainingPct() }}% savings)
                  </p>
                </div>
              }
            </div>
          }

          <!-- ── Step 5: First Goal ── -->
          @if (currentStep() === 5) {
            <div class="animate-fade-in">
              <div class="text-center mb-6">
                <div class="text-5xl mb-4 animate-float inline-block">🏆</div>
                <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.375rem;color:var(--color-text-primary);letter-spacing:-0.03em;margin-bottom:0.375rem;">
                  Set your first savings goal
                </h2>
                <p style="font-size:0.875rem;color:var(--color-text-muted);">
                  What are you saving towards? (Optional)
                </p>
              </div>

              <div class="space-y-4">
                <!-- Goal title -->
                <div>
                  <label style="display:block;font-size:0.8125rem;font-weight:600;color:var(--color-text-secondary);margin-bottom:0.375rem;">
                    Goal Name
                  </label>
                  <input
                    type="text"
                    [(ngModel)]="data.goalTitle"
                    placeholder="e.g. Emergency Fund, New Laptop…"
                    maxlength="60"
                    style="width:100%;padding:0.75rem 1rem;border-radius:0.875rem;border:1.5px solid var(--color-border);background:var(--color-bg);color:var(--color-text-primary);font-size:0.9375rem;outline:none;transition:border-color 0.2s;box-sizing:border-box;"
                    (focus)="onInputFocus($event)"
                    (blur)="onInputBlur($event)"
                  />
                </div>

                <!-- Target amount -->
                <div>
                  <label style="display:block;font-size:0.8125rem;font-weight:600;color:var(--color-text-secondary);margin-bottom:0.375rem;">
                    Target Amount
                  </label>
                  <div style="position:relative;">
                    <span style="position:absolute;left:1rem;top:50%;transform:translateY(-50%);font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:700;color:var(--color-text-muted);">₹</span>
                    <input
                      type="number"
                      [(ngModel)]="data.goalAmount"
                      placeholder="50000"
                      min="0"
                      style="width:100%;padding:0.75rem 1rem 0.75rem 2.25rem;border-radius:0.875rem;border:1.5px solid var(--color-border);background:var(--color-bg);color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;font-size:1rem;font-weight:700;outline:none;transition:border-color 0.2s;box-sizing:border-box;"
                      (focus)="onInputFocus($event)"
                      (blur)="onInputBlur($event)"
                    />
                  </div>
                </div>

                <!-- Deadline -->
                <div>
                  <label style="display:block;font-size:0.8125rem;font-weight:600;color:var(--color-text-secondary);margin-bottom:0.375rem;">
                    Target Date <span style="font-weight:400;color:var(--color-text-muted);">(optional)</span>
                  </label>
                  <input
                    type="date"
                    [(ngModel)]="data.goalDeadline"
                    [min]="todayStr"
                    style="width:100%;padding:0.75rem 1rem;border-radius:0.875rem;border:1.5px solid var(--color-border);background:var(--color-bg);color:var(--color-text-primary);font-size:0.9375rem;outline:none;transition:border-color 0.2s;box-sizing:border-box;"
                    (focus)="onInputFocus($event)"
                    (blur)="onInputBlur($event)"
                  />
                </div>
              </div>
            </div>
          }

          <!-- ── Step 6: All Set! ── -->
          @if (currentStep() === TOTAL_STEPS) {
            <div class="text-center animate-fade-in">

              <!-- Confetti emojis -->
              <div class="relative flex items-center justify-center mb-2" style="height:80px;">
                <div class="absolute animate-float" style="font-size:1.75rem;top:0;left:30%;">🎉</div>
                <div class="absolute animate-float" style="font-size:1.25rem;top:8px;right:28%;animation-delay:0.15s;">✨</div>
                <div class="absolute animate-float" style="font-size:1.5rem;top:20px;left:18%;animation-delay:0.3s;">🥳</div>
                <div class="absolute animate-float" style="font-size:1.125rem;top:4px;right:16%;animation-delay:0.45s;">🎊</div>
                <div class="w-20 h-20 rounded-2xl flex items-center justify-center animate-scale-in"
                  style="background:linear-gradient(135deg,#FF5C5C,#FF3B30);box-shadow:0 12px 40px rgba(255,92,92,0.35);position:relative;z-index:1;">
                  <span style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.875rem;color:#fff;letter-spacing:-0.03em;">FT</span>
                </div>
                <div class="absolute animate-float" style="font-size:1.25rem;top:0;right:30%;animation-delay:0.6s;">💪</div>
                <div class="absolute animate-float" style="font-size:1.5rem;top:16px;left:28%;animation-delay:0.75s;">⭐</div>
              </div>

              <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.5rem;color:var(--color-text-primary);letter-spacing:-0.035em;margin-bottom:0.75rem;margin-top:1rem;">
                You're all set!
              </h2>
              <p style="font-size:0.9375rem;color:var(--color-text-secondary);line-height:1.6;margin-bottom:1.5rem;">
                You're ready to take control of your finances. We've saved your preferences.
              </p>

              <!-- XP Badge -->
              <div class="inline-flex items-center gap-2.5 mx-auto mb-6 px-5 py-3 rounded-2xl animate-scale-in"
                style="background:linear-gradient(135deg,rgba(255,92,92,0.1),rgba(139,92,246,0.1));border:1.5px solid rgba(255,92,92,0.25);">
                <span style="font-size:1.5rem;">🏅</span>
                <div style="text-align:left;">
                  <p style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.9375rem;color:var(--color-text-primary);">
                    You earned <strong style="color:#FF5C5C;">100 XP</strong>
                  </p>
                  <p style="font-size:0.75rem;color:var(--color-text-muted);">for completing your profile setup</p>
                </div>
              </div>

              <!-- Summary pills -->
              <div class="flex flex-wrap gap-2 justify-center mb-6">
                @if (data.income > 0) {
                  <span class="badge" style="background:rgba(16,185,129,0.1);color:#059669;border:1px solid rgba(16,185,129,0.2);">
                    Income: {{ formatINR(data.income) }}
                  </span>
                }
                @if (data.budget > 0) {
                  <span class="badge" style="background:rgba(99,102,241,0.1);color:#6366f1;border:1px solid rgba(99,102,241,0.2);">
                    Budget: {{ formatINR(data.budget) }}
                  </span>
                }
                @if (data.categories.length > 0) {
                  <span class="badge" style="background:rgba(255,92,92,0.1);color:#FF5C5C;border:1px solid rgba(255,92,92,0.2);">
                    {{ data.categories.length }} categories
                  </span>
                }
                @if (data.goalTitle) {
                  <span class="badge" style="background:rgba(245,158,11,0.1);color:#d97706;border:1px solid rgba(245,158,11,0.2);">
                    🏆 {{ data.goalTitle }}
                  </span>
                }
              </div>

              <button class="btn btn-primary w-full" style="font-size:1rem;padding:0.875rem 1.5rem;"
                [disabled]="isSaving()" [style.opacity]="isSaving() ? '0.6' : '1'" (click)="complete()">
                @if (isSaving()) {
                  <span class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full inline-block" style="animation:spin 0.7s linear infinite;"></span>
                  Setting up…
                } @else {
                  Go to Dashboard
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                  </svg>
                }
              </button>
            </div>
          }

          <!-- ── Navigation buttons ── -->
          @if (currentStep() > 1 && currentStep() < TOTAL_STEPS) {
            <div class="flex items-center justify-between mt-6 pt-5" style="border-top:1px solid var(--color-border);">
              <button class="btn btn-ghost" (click)="prevStep()">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
                </svg>
                Back
              </button>

              <div class="flex items-center gap-2">
                @if (isSkippable()) {
                  <button class="btn btn-ghost" style="font-size:0.875rem;" (click)="skipStep()">
                    Skip
                  </button>
                }
                <button
                  class="btn btn-primary"
                  [disabled]="!canProceed()"
                  [style.opacity]="canProceed() ? '1' : '0.45'"
                  [style.cursor]="canProceed() ? 'pointer' : 'not-allowed'"
                  (click)="nextStep()">
                  @if (currentStep() === TOTAL_STEPS - 1) {
                    Finish
                  } @else {
                    Next
                  }
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                  </svg>
                </button>
              </div>
            </div>
          }

        </div>
      </div>
    </div>
  `,
})
export class OnboardingComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly onboardingService = inject(OnboardingService);

  readonly isSaving = signal(false);

  readonly TOTAL_STEPS = TOTAL_STEPS;
  readonly QUICK_INCOME_OPTIONS = QUICK_INCOME_OPTIONS;
  readonly CATEGORY_OPTIONS = CATEGORY_OPTIONS;
  readonly stepNumbers = Array.from({ length: TOTAL_STEPS - 1 }, (_, i) => i + 2);
  readonly todayStr = new Date().toISOString().split('T')[0];

  readonly currentStep = signal<number>(1);

  data: OnboardingData = {
    income:      0,
    categories:  [],
    budget:      0,
    goalTitle:   '',
    goalAmount:  0,
    goalDeadline: '',
  };

  ngOnInit(): void {
    if (localStorage.getItem(DONE_KEY) === 'true') {
      this.router.navigate(['/dashboard']);
      return;
    }
    // Restore partial progress
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        this.data = { ...this.data, ...JSON.parse(saved) };
      } catch { /* ignore */ }
    }
  }

  // ── Computed helpers ──────────────────────────────────────────────

  readonly progressWidth = computed(() =>
    ((this.currentStep() - 1) / (TOTAL_STEPS - 1) * 100) + '%'
  );

  sliderMax(): number {
    return this.data.income > 0 ? this.data.income : 200000;
  }

  remainingPct(): string {
    if (!this.data.income) return '0';
    const pct = ((this.data.income - this.data.budget) / this.data.income) * 100;
    return pct.toFixed(0);
  }

  canProceed(): boolean {
    switch (this.currentStep()) {
      case 2: return this.data.income > 0;
      case 3: return this.data.categories.length >= 2;
      case 4: return this.data.budget > 0 && this.data.budget <= this.data.income * 1.5;
      case 5: return true; // step 5 is skippable
      default: return true;
    }
  }

  isSkippable(): boolean {
    return this.currentStep() === 5;
  }

  // ── Navigation ────────────────────────────────────────────────────

  nextStep(): void {
    if (!this.canProceed()) return;
    this.saveProgress();
    const next = this.currentStep() + 1;
    this.currentStep.set(next);
  }

  prevStep(): void {
    if (this.currentStep() > 1) {
      this.currentStep.set(this.currentStep() - 1);
    }
  }

  skipStep(): void {
    this.saveProgress();
    this.currentStep.set(this.currentStep() + 1);
  }

  complete(): void {
    if (this.isSaving()) return;
    this.saveProgress();
    this.isSaving.set(true);
    // Persist the wizard results to the backend as real starter data, then mark
    // done locally (the route guard reads this) and head to the dashboard.
    this.onboardingService.persist(this.data).subscribe({
      next: () => this.finishLocal(),
      error: () => this.finishLocal(),
    });
  }

  private finishLocal(): void {
    localStorage.setItem(DONE_KEY, 'true');
    localStorage.removeItem(STORAGE_KEY);
    this.isSaving.set(false);
    this.router.navigate(['/dashboard']);
  }

  // ── Actions ───────────────────────────────────────────────────────

  selectIncome(value: number): void {
    this.data.income = value;
    // Auto-set budget to 80% if not customised
    if (!this.data.budget || this.data.budget === 0) {
      this.data.budget = Math.round(value * 0.8);
    }
  }

  toggleCategory(id: string): void {
    const idx = this.data.categories.indexOf(id);
    if (idx >= 0) {
      this.data.categories = this.data.categories.filter(c => c !== id);
    } else {
      this.data.categories = [...this.data.categories, id];
    }
  }

  setBudgetPercent(pct: number): void {
    this.data.budget = Math.round(this.data.income * pct / 100);
  }

  // ── Styling helpers ───────────────────────────────────────────────

  stepDotStyle(s: number): Record<string, string> {
    const cur = this.currentStep();
    const size = '28px';
    if (s < cur) {
      return { width: size, height: size, borderRadius: '50%', background: '#FF5C5C', flexShrink: '0' };
    } else if (s === cur) {
      return { width: size, height: size, borderRadius: '50%', background: '#FF5C5C', boxShadow: '0 0 0 3px rgba(255,92,92,0.2)', flexShrink: '0' };
    } else {
      return { width: size, height: size, borderRadius: '50%', background: 'transparent', border: '2px solid var(--color-border)', flexShrink: '0' };
    }
  }

  incomeChipStyle(value: number): Record<string, string> {
    const selected = this.data.income === value;
    return selected
      ? { background: '#FF5C5C', color: '#fff', borderColor: '#FF5C5C' }
      : { background: 'transparent', color: 'var(--color-text-secondary)', borderColor: 'var(--color-border)' };
  }

  categoryChipStyle(id: string): Record<string, string> {
    const selected = this.data.categories.includes(id);
    return selected
      ? { background: 'rgba(255,92,92,0.1)', color: '#FF5C5C', borderColor: '#FF5C5C' }
      : { background: 'transparent', color: 'var(--color-text-secondary)', borderColor: 'var(--color-border)' };
  }

  budgetPresetStyle(pct: number): Record<string, string> {
    const current = this.data.income > 0
      ? Math.round(this.data.budget / this.data.income * 100)
      : 0;
    const selected = current === pct;
    return selected
      ? { background: '#FF5C5C', color: '#fff', borderColor: '#FF5C5C' }
      : { background: 'transparent', color: 'var(--color-text-secondary)', borderColor: 'var(--color-border)' };
  }

  onInputFocus(e: FocusEvent): void {
    (e.target as HTMLElement).style.borderColor = '#FF5C5C';
  }

  onInputBlur(e: FocusEvent): void {
    (e.target as HTMLElement).style.borderColor = 'var(--color-border)';
  }

  // ── Utilities ─────────────────────────────────────────────────────

  formatINR(value: number): string {
    if (!value) return '₹0';
    if (value >= 100000) {
      return '₹' + (value / 100000).toFixed(value % 100000 === 0 ? 0 : 1) + 'L';
    }
    if (value >= 1000) {
      return '₹' + (value / 1000).toFixed(value % 1000 === 0 ? 0 : 1) + 'k';
    }
    return '₹' + value.toLocaleString('en-IN');
  }

  private saveProgress(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
  }
}

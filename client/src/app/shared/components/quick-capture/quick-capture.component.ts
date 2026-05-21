import {
  Component, inject, signal, computed, ElementRef, ViewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { QuickCaptureService, ParsedExpense } from '../../../core/services/quick-capture.service';
import { ExpenseService } from '../../../features/expenses/services/expense.service';
import { ToastService } from '../../../core/services/toast.service';
import { EXPENSE_CATEGORIES } from '../../types/index';
import { CurrencyFormatPipe } from '../../pipes/currency-format.pipe';

@Component({
  selector: 'app-quick-capture',
  standalone: true,
  imports: [FormsModule, CurrencyFormatPipe],
  template: `
    <!-- Modal Overlay -->
    @if (qc.isOpen()) {
      <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:px-4"
        style="background: rgba(0,0,0,0.55); backdrop-filter: blur(4px);"
        (click)="closeIfBackdrop($event)">

        <div class="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl overflow-hidden"
          style="background: var(--color-surface); border: 1px solid var(--color-border); box-shadow: 0 32px 80px rgba(0,0,0,0.5);"
          (click)="$event.stopPropagation()">

          <!-- Header -->
          <div class="flex items-center justify-between px-5 pt-5 pb-4"
            style="border-bottom: 1px solid var(--color-border);">
            <div>
              <h3 style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.1rem; color: var(--color-text-primary); letter-spacing: -0.02em;">
                Quick Capture
              </h3>
              <p style="font-size: 0.75rem; color: var(--color-text-muted);">Type naturally: "250 swiggy" or "1200 petrol"</p>
            </div>
            <button class="w-8 h-8 rounded-xl flex items-center justify-center transition-colors duration-150"
              style="background: var(--color-bg-secondary); color: var(--color-text-muted);"
              (click)="qc.close()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <!-- Natural Language Input -->
          <div class="px-5 py-4">
            <div class="relative flex items-center gap-3 rounded-xl px-4 py-3 transition-all duration-200"
              style="background: var(--color-bg); border: 2px solid rgba(255,80,80,0.18); transition: border-color 0.2s ease;"
              [style.borderColor]="rawInput().length > 0 ? '#FF5C5C' : 'rgba(255,80,80,0.18)'">

              <span class="text-xl flex-shrink-0">{{ parsed().icon }}</span>

              <input
                #nlInput
                type="text"
                [(ngModel)]="rawInput"
                (ngModelChange)="onInput()"
                (keydown)="onKeydown($event)"
                placeholder='e.g., "250 swiggy" or "1200 petrol"'
                class="flex-1 bg-transparent outline-none text-base font-medium"
                style="color: var(--color-text-primary);"
                autocomplete="off"
                autocapitalize="none"
              />

              @if (rawInput().length > 0) {
                <button type="button"
                  class="flex-shrink-0 text-lg opacity-40 hover:opacity-100 transition-opacity"
                  (click)="clearInput()">✕</button>
              }
            </div>

            <!-- Parse preview -->
            @if (rawInput().length > 0) {
              <div class="mt-3 flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200"
                [style.background]="parsed().confidence === 'high' ? 'rgba(16,185,129,0.08)' : parsed().confidence === 'medium' ? 'rgba(245,158,11,0.08)' : 'rgba(107,114,128,0.08)'"
                [style.border]="'1px solid ' + (parsed().confidence === 'high' ? 'rgba(16,185,129,0.2)' : parsed().confidence === 'medium' ? 'rgba(245,158,11,0.2)' : 'rgba(107,114,128,0.2)')">
                <span class="text-base flex-shrink-0">{{ parsed().icon }}</span>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-semibold truncate" style="color: var(--color-text-primary);">
                    {{ parsed().title || 'Expense' }}
                    @if (parsed().categoryId !== 'other') {
                      <span class="text-xs font-normal ml-1.5" style="color: var(--color-text-muted);">· {{ categoryName(parsed().categoryId) }}</span>
                    }
                  </div>
                  <div class="text-xs" style="color: var(--color-text-muted);">
                    {{ parsed().confidence === 'high' ? 'Category auto-detected' : parsed().confidence === 'medium' ? 'Partial match — you can adjust' : 'Type more for better detection' }}
                  </div>
                </div>
                @if (parsed().amount !== null) {
                  <div class="text-base font-bold font-mono flex-shrink-0" style="color: var(--color-text-primary);">
                    ₹{{ parsed().amount }}
                  </div>
                }
              </div>
            }

            <!-- Smart Suggestions (recents) -->
            @if (suggestions().length > 0 && rawInput().length <= 2) {
              <div class="mt-3">
                <p class="text-[10px] font-semibold uppercase tracking-widest mb-1.5 px-1" style="color: var(--color-text-muted);">Recent</p>
                <div class="flex flex-wrap gap-1.5">
                  @for (s of suggestions(); track s.id) {
                    <button type="button"
                      class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 border"
                      style="background: var(--color-bg-secondary); border-color: rgba(255,80,80,0.18); color: var(--color-text-secondary);"
                      onmouseenter="this.style.borderColor='#FF5C5C'; this.style.color='#FF5C5C'"
                      onmouseleave="this.style.borderColor='rgba(255,80,80,0.18)'; this.style.color='var(--color-text-secondary)'"
                      (click)="fillSuggestion(s.raw)">
                      <span>{{ s.raw }}</span>
                    </button>
                  }
                </div>
              </div>
            }
          </div>

          <!-- Category override row -->
          @if (rawInput().length > 0 && parsed().amount !== null) {
            <div class="px-5 pb-3">
              <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                @for (cat of quickCategories; track cat.id) {
                  <button type="button"
                    class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold flex-shrink-0 border transition-all duration-150"
                    [style.border-color]="selectedCategory() === cat.id ? cat.color : 'var(--color-border)'"
                    [style.background]="selectedCategory() === cat.id ? cat.color + '18' : 'var(--color-bg-secondary)'"
                    [style.color]="selectedCategory() === cat.id ? cat.color : 'var(--color-text-muted)'"
                    (click)="selectedCategory.set(cat.id)">
                    {{ cat.icon }} {{ cat.name }}
                  </button>
                }
              </div>
            </div>
          }

          <!-- Action buttons -->
          <div class="px-5 pb-5 pt-1 flex gap-3"
            [style.border-top]="rawInput().length > 0 ? '1px solid var(--color-border)' : 'none'">

            @if (rawInput().length > 0 && parsed().amount !== null) {
              <button type="button"
                class="flex-1 py-3 rounded-xl text-sm font-semibold transition-all duration-200 flex items-center justify-center gap-2"
                style="background: var(--color-bg-secondary); border: 1px solid var(--color-border); color: var(--color-text-secondary);"
                [disabled]="isSaving()"
                (click)="saveToInbox()">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M22 17H2a3 3 0 000 6h20a3 3 0 000-6z"/><path d="M12 2v12"/><path d="M9 9l3 3 3-3"/>
                </svg>
                Save to Inbox
              </button>

              <button type="button"
                class="flex-1 py-3 rounded-xl text-sm font-bold transition-all duration-200 flex items-center justify-center gap-2 text-white"
                style="background: #FF5C5C; box-shadow: 0 4px 16px rgba(255,92,92,0.35);"
                [disabled]="isSaving()"
                (click)="saveNow()">
                @if (isSaving()) {
                  <span class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full" style="animation: spin 0.7s linear infinite;"></span>
                } @else {
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                }
                Save Expense
              </button>
            } @else if (rawInput().length === 0) {
              <button type="button"
                class="flex-1 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-all duration-200"
                style="background: var(--color-bg-secondary); border: 1px solid var(--color-border); color: var(--color-text-secondary);"
                (click)="openFullForm()">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Open Full Form
              </button>
            }
          </div>

          <!-- Tip -->
          <div class="px-5 pb-5">
            <p class="text-[10px] text-center" style="color: var(--color-text-muted);">
              Press <kbd class="px-1 py-0.5 rounded text-[9px] font-semibold" style="background: var(--color-border); color: var(--color-text-muted);">Enter</kbd> to save &nbsp;·&nbsp;
              <kbd class="px-1 py-0.5 rounded text-[9px] font-semibold" style="background: var(--color-border); color: var(--color-text-muted);">Esc</kbd> to close
            </p>
          </div>

        </div>
      </div>
    }
  `,
})
export class QuickCaptureComponent {
  readonly qc = inject(QuickCaptureService);
  private readonly expenseService = inject(ExpenseService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly rawInput = signal('');
  readonly isSaving = signal(false);
  readonly selectedCategory = signal('');

  @ViewChild('nlInput') nlInputRef?: ElementRef<HTMLInputElement>;

  readonly parsed = computed<ParsedExpense>(() => {
    const result = this.qc.parse(this.rawInput());
    if (this.selectedCategory()) {
      const catInfo = EXPENSE_CATEGORIES.find(c => c.id === this.selectedCategory());
      return { ...result, categoryId: this.selectedCategory(), icon: catInfo?.icon ?? result.icon };
    }
    return result;
  });

  readonly suggestions = computed(() => this.qc.getSuggestions(this.rawInput()));

  readonly quickCategories = EXPENSE_CATEGORIES.slice(0, 12).map(c => ({
    id: c.id, name: c.name.split(' ')[0], icon: c.icon, color: c.color,
  }));

  categoryName(id: string): string {
    return EXPENSE_CATEGORIES.find(c => c.id === id)?.name ?? id;
  }

  onInput(): void {
    this.selectedCategory.set('');
  }

  fillSuggestion(raw: string): void {
    this.rawInput.set(raw);
    this.selectedCategory.set('');
    setTimeout(() => this.nlInputRef?.nativeElement.focus(), 50);
  }

  clearInput(): void {
    this.rawInput.set('');
    this.selectedCategory.set('');
    setTimeout(() => this.nlInputRef?.nativeElement.focus(), 50);
  }

  closeIfBackdrop(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.qc.close();
  }

  openFullForm(): void {
    this.qc.close();
    void this.router.navigate(['/expenses/new']);
  }

  saveToInbox(): void {
    const p = this.parsed();
    if (!p.amount) { this.toast.warning('Enter an amount first'); return; }
    const entry = { raw: this.rawInput(), amount: p.amount, title: p.title || 'Quick Expense', categoryId: p.categoryId };
    this.qc.addToInbox(entry);
    this.qc.addRecent(entry);
    this.toast.success('Saved to Inbox — review later');
    this.clearInput();
    this.qc.close();
  }

  saveNow(): void {
    const p = this.parsed();
    if (!p.amount) { this.toast.warning('Enter an amount first'); return; }
    this.isSaving.set(true);

    const today = new Date().toISOString().split('T')[0];
    this.expenseService.createExpense({
      title: p.title || 'Quick Expense',
      amount: p.amount,
      categoryId: p.categoryId,
      paymentMethod: 'upi',
      transactionDate: today,
      countInTotals: true,
      tags: ['quick-capture'],
    }).subscribe({
      next: () => {
        if (p.merchant) {
          this.qc.learnMerchant(p.merchant, p.categoryId, p.title, p.icon);
        }
        const entry = { raw: this.rawInput(), amount: p.amount!, title: p.title, categoryId: p.categoryId };
        this.qc.addRecent(entry);
        this.toast.success(`${p.icon} ₹${p.amount} saved!`);
        this.clearInput();
        this.isSaving.set(false);
        this.qc.close();
      },
      error: () => {
        this.toast.error('Failed to save');
        this.isSaving.set(false);
      },
    });
  }

  onKeydown(e: KeyboardEvent): void {
    if (e.key === 'Enter') { e.preventDefault(); this.saveNow(); }
    if (e.key === 'Escape') { this.qc.close(); }
  }

  /* Q shortcut now owned by FloatingOrbComponent */
}

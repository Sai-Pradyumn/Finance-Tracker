import { Component, forwardRef, Input, signal, computed } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { NgStyle } from '@angular/common';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_GROUPS, ExpenseCategory } from '../../types/index';

@Component({
  selector: 'app-category-picker',
  standalone: true,
  imports: [NgStyle],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => CategoryPickerComponent),
    multi: true,
  }],
  template: `
    <!-- Header: label + selected badge -->
    <div class="flex items-center justify-between mb-3">
      <span style="font-size: 0.8125rem; font-weight: 700; color: var(--color-text-primary);">
        {{ label }}{{ required ? ' *' : '' }}
      </span>
      @if (selectedCat()) {
        <span class="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold"
          [ngStyle]="{ background: selectedCat()!.color + '18', color: selectedCat()!.color }">
          {{ selectedCat()!.icon }} {{ selectedCat()!.name }}
        </span>
      }
    </div>

    <!-- Search -->
    <div class="relative mb-3">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"
        class="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        style="color: var(--color-text-muted);">
        <circle cx="11" cy="11" r="8"/>
        <line x1="21" y1="21" x2="16.65" y2="16.65"/>
      </svg>
      <input
        type="text"
        [value]="catSearch()"
        (input)="catSearch.set($any($event.target).value)"
        placeholder="Search categories…"
        class="input"
        style="padding-left: 2.25rem; font-size: 0.8125rem;"
      />
    </div>

    <!-- Grouped grid -->
    <div style="max-height: 280px; overflow-y: auto;" class="no-scrollbar">
      @for (group of visibleGroups(); track group) {
        <div class="mb-3">
          <p style="font-size: 0.625rem; font-weight: 700; text-transform: uppercase;
                    letter-spacing: 0.09em; color: var(--color-text-muted);
                    margin-bottom: 0.5rem; padding: 0 2px;">
            {{ group }}
          </p>
          <div class="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
            @for (cat of filteredByGroup(group); track cat.id) {
              <button type="button"
                class="flex flex-col items-center gap-1 p-2 rounded-xl transition-all duration-150"
                [ngStyle]="{
                  background: selectedValue() === cat.id ? cat.color + '18' : 'var(--color-bg-secondary)',
                  border: selectedValue() === cat.id ? '1.5px solid ' + cat.color : '1.5px solid transparent',
                  boxShadow: selectedValue() === cat.id ? '0 2px 8px ' + cat.color + '30' : 'none'
                }"
                (click)="selectCategory(cat)">
                <span style="font-size: 1.25rem; line-height: 1;">{{ cat.icon }}</span>
                <span class="text-center leading-tight"
                  style="font-size: 0.6rem; font-weight: 600;"
                  [ngStyle]="{ color: selectedValue() === cat.id ? cat.color : 'var(--color-text-secondary)' }">
                  {{ cat.name }}
                </span>
              </button>
            }
          </div>
        </div>
      }
      @if (visibleGroups().length === 0) {
        <p class="text-center py-6" style="color: var(--color-text-muted); font-size: 0.875rem;">
          No categories match "{{ catSearch() }}"
        </p>
      }
    </div>
  `,
})
export class CategoryPickerComponent implements ControlValueAccessor {
  @Input() label = '';
  @Input() required = false;

  readonly catSearch = signal('');
  readonly selectedValue = signal('');

  readonly selectedCat = computed((): ExpenseCategory | undefined =>
    EXPENSE_CATEGORIES.find(c => c.id === this.selectedValue())
  );

  readonly filteredCategories = computed(() => {
    const q = this.catSearch().toLowerCase().trim();
    return q
      ? EXPENSE_CATEGORIES.filter(c =>
          c.name.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
        )
      : EXPENSE_CATEGORIES;
  });

  readonly visibleGroups = computed(() =>
    EXPENSE_CATEGORY_GROUPS.filter(g =>
      this.filteredCategories().some(c => c.group === g)
    )
  );

  filteredByGroup(group: string): ExpenseCategory[] {
    return this.filteredCategories().filter(c => c.group === group);
  }

  private onChange = (_: string) => {};
  private onTouched = () => {};

  selectCategory(cat: ExpenseCategory): void {
    this.selectedValue.set(cat.id);
    this.onChange(cat.id);
    this.onTouched();
  }

  writeValue(id: string): void { this.selectedValue.set(id ?? ''); }
  registerOnChange(fn: (_: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
}

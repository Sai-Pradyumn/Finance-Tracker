import { Component, input, output, computed } from '@angular/core';

export interface PickerOption {
  value: string;
  label: string;
  icon?: string;
  description?: string;
  color?: string;
}

@Component({
  selector: 'app-option-picker',
  standalone: true,
  styles: [`
    .op-grid {
      display: grid;
      gap: 0.5rem;
    }
    .op-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 0.375rem;
      border-radius: 0.875rem;
      border: 1.5px solid transparent;
      background: var(--color-bg-secondary);
      cursor: pointer;
      outline: none;
      transition: all 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
    /* md size */
    .op-btn--md { padding: 0.875rem 0.75rem; }
    /* sm size — compact for interval selectors */
    .op-btn--sm { padding: 0.5rem 0.375rem; }
    /* card variant — horizontal layout with description */
    .op-btn--card {
      flex-direction: row;
      align-items: flex-start;
      gap: 0.75rem;
      padding: 0.875rem 1rem;
      border-radius: 0.875rem;
    }

    .op-btn:hover {
      transform: translateY(-2px) scale(1.03);
      box-shadow: 0 4px 14px rgba(0,0,0,0.08);
    }
    .op-icon {
      font-size: 1.25rem;
      line-height: 1;
    }
    .op-icon--sm { font-size: 1rem; }
    .op-label {
      font-size: 0.6rem;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-align: center;
      line-height: 1.3;
      color: var(--color-text-secondary);
    }
    .op-label--sm { font-size: 0.75rem; text-align: center; }
    .op-label--card { font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary); text-align: left; }
    .op-desc {
      font-size: 0.6875rem;
      color: var(--color-text-muted);
      text-align: left;
      line-height: 1.4;
    }
  `],
  template: `
    <div class="op-grid" [style.grid-template-columns]="gridCols()">
      @for (opt of options(); track opt.value) {
        <button type="button"
          class="op-btn"
          [class.op-btn--md]="size() === 'md' && variant() !== 'card'"
          [class.op-btn--sm]="size() === 'sm'"
          [class.op-btn--card]="variant() === 'card'"
          [style.background]="isActive(opt) ? activeColor(opt) + '1A' : ''"
          [style.border-color]="isActive(opt) ? activeColor(opt) : 'transparent'"
          [style.box-shadow]="isActive(opt) ? '0 4px 16px ' + activeColor(opt) + '30' : ''"
          (click)="optionSelect.emit(opt.value)">

          @if (opt.icon) {
            <span [class.op-icon]="size() !== 'sm'" [class.op-icon--sm]="size() === 'sm'"
                  [style.color]="isActive(opt) ? activeColor(opt) : ''">
              {{ opt.icon }}
            </span>
          }

          <span [class.op-label]="variant() !== 'card' && size() !== 'sm'"
                [class.op-label--sm]="size() === 'sm'"
                [class.op-label--card]="variant() === 'card'"
                [style.color]="isActive(opt) ? activeColor(opt) : ''">
            {{ opt.label }}
          </span>

          @if (opt.description && variant() === 'card') {
            <span class="op-desc">{{ opt.description }}</span>
          }
        </button>
      }
    </div>
  `,
})
export class OptionPickerComponent {
  readonly options  = input.required<PickerOption[]>();
  readonly selected = input<string>('');
  readonly color    = input<string>('#FF5C5C');
  readonly columns  = input<number>(4);
  readonly size     = input<'sm' | 'md'>('md');
  readonly variant  = input<'default' | 'card'>('default');

  readonly optionSelect = output<string>();

  readonly gridCols = computed(() => `repeat(${this.columns()}, 1fr)`);

  isActive(opt: PickerOption): boolean {
    return this.selected() === opt.value;
  }

  activeColor(opt: PickerOption): string {
    return opt.color ?? this.color();
  }
}

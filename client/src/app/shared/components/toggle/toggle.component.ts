import { Component, computed, forwardRef, Input, input } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

@Component({
  selector: 'app-toggle',
  standalone: true,
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => ToggleComponent),
    multi: true,
  }],
  template: `
    <!-- Card container -->
    <div
      class="flex items-center gap-3"
      style="border-radius: 1rem; transition: border-color 0.3s ease, box-shadow 0.3s ease, background 0.3s ease;"
      [style.padding]="trackDims().cardPad"
      [style.border]="value ? '1px solid ' + colorAlpha(color, 0.27) : '1px solid var(--color-border)'"
      [style.boxShadow]="value ? '0 0 0 3px ' + colorAlpha(color, 0.07) + ', 0 4px 24px ' + colorAlpha(color, 0.05) : 'none'"
      [style.background]="value ? colorAlpha(color, 0.04) : 'var(--color-bg-secondary)'"
    >
      <!-- Toggle track button -->
      <button
        type="button"
        role="switch"
        [attr.aria-checked]="value"
        [disabled]="isDisabled"
        (click)="toggle()"
        style="flex-shrink: 0; border-radius: 999px; position: relative; border: none; cursor: pointer; transition: background 0.3s ease, box-shadow 0.3s ease;"
        [style.width]="trackDims().w"
        [style.height]="trackDims().h"
        [style.background]="value
          ? 'linear-gradient(135deg, ' + color + ' 0%, ' + color + ' 100%)'
          : 'var(--color-border-strong)'"
        [style.boxShadow]="value
          ? '0 0 0 4px ' + colorAlpha(color, 0.13) + ', 0 2px 12px ' + colorAlpha(color, 0.25) + ', inset 0 1px 0 rgba(255,255,255,0.15)'
          : 'inset 0 1px 3px rgba(0,0,0,0.15)'"
        [style.opacity]="isDisabled ? '0.45' : '1'"
      >
        <!-- Thumb -->
        <span
          style="
            position: absolute;
            border-radius: 50%;
            background: #ffffff;
            transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1), box-shadow 0.25s ease;
          "
          [style.width]="trackDims().thumb"
          [style.height]="trackDims().thumb"
          [style.top]="trackDims().thumbInset"
          [style.transform]="value
            ? 'translateX(' + trackDims().translateOn + ')'
            : 'translateX(' + trackDims().thumbInset + ')'"
          [style.boxShadow]="value
            ? '0 2px 8px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.1)'
            : '0 1px 4px rgba(0,0,0,0.3)'"
        ></span>
      </button>

      <!-- Label + description block -->
      @if (label || description) {
        <div
          class="min-w-0 flex-1"
          style="transition: transform 0.25s cubic-bezier(0.34,1.56,0.64,1);"
          [style.transform]="value ? 'translateX(3px)' : 'translateX(0)'"
        >
          @if (label) {
            <p
              style="line-height: 1.3; font-weight: 600; transition: color 0.2s ease;"
              [style.fontSize]="trackDims().labelSize"
              [style.color]="value ? color : 'var(--color-text-primary)'"
            >
              {{ label }}
            </p>
          }
          @if (description) {
            <p
              style="color: var(--color-text-muted); margin-top: 0.0625rem;"
              [style.fontSize]="trackDims().descSize"
            >
              {{ description }}
            </p>
          }
        </div>
      }
    </div>
  `,
})
export class ToggleComponent implements ControlValueAccessor {
  @Input() label = '';
  @Input() description = '';
  @Input() color = '#FF5C5C';

  /** New: size input added */
  readonly size = input<'sm' | 'md' | 'lg'>('md');

  value = false;
  isDisabled = false;

  private onChange = (_: boolean) => {};
  private onTouched = () => {};

  /** Computed dimensions for each size variant */
  readonly trackDims = computed(() => {
    const s = this.size();
    if (s === 'sm') return {
      w: '32px', h: '18px', thumb: '12px', thumbInset: '3px', translateOn: '17px',
      cardPad: '0.625rem 0.875rem', labelSize: '0.75rem', descSize: '0.625rem',
    };
    if (s === 'lg') return {
      w: '52px', h: '28px', thumb: '22px', thumbInset: '3px', translateOn: '27px',
      cardPad: '1rem 1.25rem', labelSize: '0.9375rem', descSize: '0.75rem',
    };
    // md (default)
    return {
      w: '40px', h: '22px', thumb: '16px', thumbInset: '3px', translateOn: '21px',
      cardPad: '0.875rem 1rem', labelSize: '0.8125rem', descSize: '0.6875rem',
    };
  });

  /** Convert hex color to rgba for alpha effects */
  colorAlpha(hex: string, alpha: number): string {
    // Parse #RRGGBB or short #RGB
    let r = 0, g = 0, b = 0;
    const h = hex.replace('#', '');
    if (h.length === 3) {
      r = parseInt(h[0] + h[0], 16);
      g = parseInt(h[1] + h[1], 16);
      b = parseInt(h[2] + h[2], 16);
    } else if (h.length >= 6) {
      r = parseInt(h.substring(0, 2), 16);
      g = parseInt(h.substring(2, 4), 16);
      b = parseInt(h.substring(4, 6), 16);
    }
    return `rgba(${r},${g},${b},${alpha})`;
  }

  toggle(): void {
    if (this.isDisabled) return;
    this.value = !this.value;
    this.onChange(this.value);
    this.onTouched();
  }

  writeValue(val: boolean): void { this.value = !!val; }
  registerOnChange(fn: (_: boolean) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.isDisabled = isDisabled; }
}

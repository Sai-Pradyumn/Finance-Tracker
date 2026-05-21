import { Component, input, computed } from '@angular/core';

@Component({
  selector: 'app-form-section',
  standalone: true,
  styles: [`
    .fs-wrap {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 1.25rem;
      padding: 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .fs-wrap:focus-within {
      border-color: var(--fs-focus-border);
      box-shadow: 0 0 0 3px var(--fs-focus-shadow);
    }
    .fs-header {
      display: flex;
      align-items: center;
      gap: 0.625rem;
    }
    .fs-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
      background: var(--fs-color);
      box-shadow: 0 0 6px var(--fs-glow);
    }
    .fs-label {
      font-size: 0.8125rem;
      font-weight: 700;
      color: var(--color-text-primary);
      letter-spacing: 0.01em;
    }
  `],
  template: `
    <div class="fs-wrap"
      [style.--fs-color]="color()"
      [style.--fs-glow]="glowColor()"
      [style.--fs-focus-border]="focusBorder()"
      [style.--fs-focus-shadow]="focusShadow()">
      <div class="fs-header">
        <span class="fs-dot"></span>
        <span class="fs-label">{{ label() }}</span>
        <ng-content select="[sectionBadge]" />
      </div>
      <ng-content />
    </div>
  `,
})
export class FormSectionComponent {
  readonly label = input.required<string>();
  readonly color = input<string>('#FF5C5C');

  readonly glowColor   = computed(() => hexToRgba(this.color(), 0.5));
  readonly focusBorder = computed(() => hexToRgba(this.color(), 0.3));
  readonly focusShadow = computed(() => hexToRgba(this.color(), 0.07));
}

function hexToRgba(hex: string, alpha: number): string {
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean;
  const r = parseInt(full.substring(0, 2), 16);
  const g = parseInt(full.substring(2, 4), 16);
  const b = parseInt(full.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

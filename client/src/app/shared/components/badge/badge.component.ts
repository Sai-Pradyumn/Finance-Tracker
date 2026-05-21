import { Component, computed, input } from '@angular/core';

type BadgeColor = 'green' | 'red' | 'yellow' | 'blue' | 'purple' | 'gray' | 'teal' | 'orange' | 'coral' | 'pink';
type BadgeSize = 'xs' | 'sm' | 'md';

@Component({
  selector: 'app-badge',
  standalone: true,
  imports: [],
  template: `
    @if (dot()) {
      <!-- Dot mode -->
      <span style="
        display: inline-flex;
        align-items: center;
        gap: 0.375rem;
        font-size: 0.75rem;
        color: var(--color-text-secondary);
      ">
        <span [style.background]="dotColor()" style="
          display: inline-block;
          width: 0.5rem; height: 0.5rem;
          border-radius: 50%;
          flex-shrink: 0;
        "></span>
        <span>{{ label() }}</span>
      </span>
    } @else {
      <!-- Full badge mode -->
      <span
        class="badge"
        [class]="badgeColorClass()"
        [style]="sizeStyles()"
      >
        @if (icon()) {
          <span style="margin-right:0.2rem; line-height:1;">{{ icon() }}</span>
        }
        {{ label() }}
      </span>
    }
  `,
})
export class BadgeComponent {
  readonly label = input.required<string>();
  readonly color = input<BadgeColor>('gray');
  readonly icon = input<string>('');
  readonly size = input<BadgeSize>('sm');
  readonly dot = input<boolean>(false);

  readonly badgeColorClass = computed(() => {
    return `badge badge-${this.color()}`;
  });

  readonly sizeStyles = computed(() => {
    switch (this.size()) {
      case 'xs':
        return 'padding:0.125rem 0.5rem; font-size:0.625rem;';
      case 'md':
        return 'padding:0.3rem 0.875rem; font-size:0.75rem;';
      case 'sm':
      default:
        return '';
    }
  });

  readonly dotColor = computed(() => {
    const colorMap: Record<BadgeColor, string> = {
      green: '#16A34A',
      red: '#DC2626',
      yellow: '#D97706',
      blue: '#1D4ED8',
      purple: '#6D28D9',
      gray: '#9CA3AF',
      teal: '#00D4AA',
      orange: '#FFB800',
      coral: '#FF4757',
      pink: '#FF6B9D',
    };
    return colorMap[this.color()] ?? '#9CA3AF';
  });
}

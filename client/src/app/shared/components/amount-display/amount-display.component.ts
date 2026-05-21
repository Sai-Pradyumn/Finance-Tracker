import { Component, computed, input } from '@angular/core';

type AmountSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'hero';

@Component({
  selector: 'app-amount-display',
  standalone: true,
  imports: [],
  template: `
    <span
      [style]="wrapperStyles()"
      [attr.aria-label]="ariaLabel()"
    >
      <span [style]="currencyStyles()">{{ currency() }}</span><!--
      --><span [style]="numberStyles()">{{ formattedAbsoluteAmount() }}</span>
    </span>
  `,
})
export class AmountDisplayComponent {
  readonly amount = input.required<number>();
  readonly currency = input<string>('₹');
  readonly size = input<AmountSize>('md');
  readonly showSign = input<boolean>(false);
  readonly colorize = input<boolean>(true);
  readonly muted = input<boolean>(false);

  readonly formattedAbsoluteAmount = computed(() => {
    const abs = Math.abs(this.amount());
    const prefix = this.showSign()
      ? this.amount() >= 0
        ? '+'
        : '−'
      : this.amount() < 0
        ? '−'
        : '';

    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(abs);

    return prefix + formatted;
  });

  readonly ariaLabel = computed(() => {
    const abs = Math.abs(this.amount());
    const sign = this.amount() < 0 ? 'negative ' : '';
    return `${sign}${this.currency()}${abs}`;
  });

  private readonly sizeConfig = computed(() => {
    switch (this.size()) {
      case 'xs':   return { fontSize: '0.75rem',                           fontWeight: '600', letterSpacing: '0' };
      case 'sm':   return { fontSize: '0.875rem',                          fontWeight: '600', letterSpacing: '0' };
      case 'md':   return { fontSize: '1rem',                              fontWeight: '700', letterSpacing: '-0.01em' };
      case 'lg':   return { fontSize: '1.375rem',                          fontWeight: '700', letterSpacing: '-0.02em' };
      case 'xl':   return { fontSize: '2rem',                              fontWeight: '800', letterSpacing: '-0.04em' };
      case 'hero': return { fontSize: 'clamp(2.5rem, 8vw, 4rem)',          fontWeight: '900', letterSpacing: '-0.05em' };
    }
  });

  readonly textColor = computed(() => {
    if (this.muted()) return 'var(--color-text-muted)';
    if (!this.colorize()) return 'var(--color-text-primary)';
    return this.amount() >= 0
      ? 'var(--color-money-positive, #16A34A)'
      : 'var(--color-money-negative, #DC2626)';
  });

  readonly wrapperStyles = computed(() => {
    const cfg = this.sizeConfig();
    return [
      'display: inline-flex',
      'align-items: baseline',
      `font-family: 'JetBrains Mono', monospace`,
      'font-variant-numeric: tabular-nums',
      `font-size: ${cfg.fontSize}`,
      `font-weight: ${cfg.fontWeight}`,
      `letter-spacing: ${cfg.letterSpacing}`,
      `color: ${this.textColor()}`,
      'line-height: 1',
    ].join('; ');
  });

  readonly currencyStyles = computed(() => {
    const isHero = this.size() === 'hero';
    return isHero
      ? 'font-size: 0.55em; font-weight: 700; vertical-align: super; margin-right: 0.05em; opacity: 0.75;'
      : 'font-size: 0.8em; margin-right: 0.075em; opacity: 0.8;';
  });

  readonly numberStyles = computed(() => {
    return 'font-variant-numeric: tabular-nums;';
  });
}

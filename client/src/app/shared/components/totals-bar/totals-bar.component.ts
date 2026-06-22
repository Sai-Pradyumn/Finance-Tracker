import { Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { CurrencyFormatPipe } from '../../pipes/currency-format.pipe';
import { ListSummary } from '../../types/index';

/**
 * The "true total across all pages" readout for the Module Completeness
 * Standard. Renders the full-set summary (sum/count/avg/largest) returned by
 * the API alongside a paginated list — never just the current page.
 */
@Component({
  selector: 'app-totals-bar',
  standalone: true,
  imports: [DecimalPipe, CurrencyFormatPipe],
  template: `
    <div class="ft-card" style="display:flex;flex-wrap:wrap;gap:1rem 2rem;align-items:center;padding:0.875rem 1.25rem;">
      <div style="display:flex;flex-direction:column;min-width:9rem;">
        <span class="ft-stat-label">{{ totalLabel() }}</span>
        <span class="ft-stat-value" style="font-size:1.5rem;line-height:1.1;"
              [style.color]="accent()">
          {{ loading() ? '…' : (summary().sum | currencyFormat) }}
        </span>
      </div>

      <div style="width:1px;height:2.25rem;background:var(--color-border);" class="hidden sm:block"></div>

      <div style="display:flex;flex-direction:column;">
        <span class="ft-stat-label">Items</span>
        <span class="ft-stat-value" style="font-size:1.05rem;">{{ summary().count | number }}</span>
      </div>

      <div style="display:flex;flex-direction:column;">
        <span class="ft-stat-label">Average</span>
        <span class="ft-stat-value" style="font-size:1.05rem;">{{ summary().avg | currencyFormat }}</span>
      </div>

      <div style="display:flex;flex-direction:column;">
        <span class="ft-stat-label">Largest</span>
        <span class="ft-stat-value" style="font-size:1.05rem;">{{ summary().max | currencyFormat }}</span>
      </div>

      <ng-content />
    </div>
  `,
})
export class TotalsBarComponent {
  readonly summary = input.required<ListSummary>();
  readonly totalLabel = input<string>('Total');
  readonly loading = input<boolean>(false);
  /** accent color for the headline figure */
  readonly tone = input<'coral' | 'teal' | 'violet' | 'gold' | 'neutral'>('coral');

  readonly accent = computed(() => ({
    coral: '#FF5C5C', teal: '#0D9488', violet: '#7C3AED', gold: '#D97706', neutral: 'var(--color-text-primary)',
  }[this.tone()]));
}

import { Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  imports: [],
  styles: [`
    .kpi-clickable { transition: transform 0.2s cubic-bezier(0.34,1.56,0.64,1), border-color 0.2s ease, box-shadow 0.2s ease; }
    .kpi-clickable:hover { transform: translateY(-3px); }
    .kpi-accent-line {
      position: absolute;
      bottom: 0; left: 0; right: 0;
      height: 2px;
      opacity: 0;
      transition: opacity 0.2s ease;
    }
    .kpi-clickable:hover .kpi-accent-line { opacity: 1; }
  `],
  template: `
    <div
      class="ft-kpi-card"
      [class.kpi-clickable]="clickable()"
      [style.cursor]="clickable() ? 'pointer' : 'default'"
      (click)="clickable() && cardClicked.emit()"
      style="position:relative; overflow:hidden;"
    >
      <!-- Top row: icon + trend -->
      <div style="display:flex; align-items:flex-start; justify-content:space-between; gap:0.5rem; margin-bottom:0.75rem;">
        @if (icon()) {
          <div style="
            width:2.25rem; height:2.25rem;
            border-radius:0.75rem;
            display:flex; align-items:center; justify-content:center;
            font-size:1.125rem;
            flex-shrink:0;
          " [style.background]="iconBg()">
            {{ icon() }}
          </div>
        } @else {
          <div></div>
        }

        @if (trend()) {
          <span
            class="badge"
            [class.badge-green]="trendDirection() === 'up'"
            [class.badge-red]="trendDirection() === 'down'"
            [class.badge-gray]="trendDirection() === 'neutral'"
            style="font-size:0.6875rem; font-weight:700;"
          >
            {{ trendPrefix() }}{{ trend() }}{{ trendSuffix() }}
          </span>
        }
      </div>

      <!-- Value -->
      <div class="ft-stat-value" style="font-size:2rem; margin-bottom:0.125rem;">
        {{ value() }}
      </div>

      <!-- Label -->
      <div class="ft-stat-label">{{ label() }}</div>

      @if (subtitle()) {
        <div style="font-size:0.75rem; color:var(--color-text-muted); margin-top:0.125rem;">
          {{ subtitle() }}
        </div>
      }

      <!-- Ambient accent line (visible on hover via CSS) -->
      <div class="kpi-accent-line" [style.background]="color()"></div>
    </div>
  `,
})
export class KpiCardComponent {
  readonly value = input.required<string>();
  readonly label = input.required<string>();
  readonly trend = input<string>('');
  readonly trendSuffix = input<string>('%');
  readonly trendDirection = input<'up' | 'down' | 'neutral'>('neutral');
  readonly icon = input<string>('');
  readonly color = input<string>('#FF5C5C');
  readonly subtitle = input<string>('');
  readonly clickable = input<boolean>(false);

  readonly cardClicked = output<void>();

  readonly iconBg = computed(() => {
    const c = this.color();
    // If hex color, append alpha; otherwise wrap with opacity via a color-mix fallback
    if (/^#[0-9A-Fa-f]{6}$/.test(c)) {
      return `${c}1a`; // ~10% opacity
    }
    return `color-mix(in srgb, ${c} 12%, transparent)`;
  });

  readonly trendPrefix = computed(() => {
    const dir = this.trendDirection();
    if (dir === 'up') return '↑ ';
    if (dir === 'down') return '↓ ';
    return '';
  });
}

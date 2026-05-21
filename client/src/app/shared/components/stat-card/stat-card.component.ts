import { Component, input, output, computed } from '@angular/core';

type TrendDir = 'up' | 'down' | 'neutral';
type CardSize = 'compact' | 'default' | 'large';

const VARIANT_MAP: Record<string, { accent: string; iconBg: string; gradientTo: string }> = {
  income:  { accent: '#00D4AA', iconBg: 'rgba(0,212,170,0.12)',  gradientTo: 'rgba(0,212,170,0)' },
  expense: { accent: '#FF5C5C', iconBg: 'rgba(255,92,92,0.12)',  gradientTo: 'rgba(255,92,92,0)' },
  budget:  { accent: '#3B82F6', iconBg: 'rgba(59,130,246,0.12)', gradientTo: 'rgba(59,130,246,0)' },
  savings: { accent: '#8B5CF6', iconBg: 'rgba(139,92,246,0.12)', gradientTo: 'rgba(139,92,246,0)' },
  default: { accent: '#F59E0B', iconBg: 'rgba(251,191,36,0.12)', gradientTo: 'rgba(251,191,36,0)' },
};

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [],
  template: `
    <!-- Loading shimmer state -->
    @if (loading()) {
      <div
        class="ft-kpi-card animate-pulse"
        style="position: relative; overflow: hidden; min-height: 9rem;"
      >
        <div class="flex items-start justify-between gap-2 mb-3">
          <div class="w-9 h-9 rounded-xl shimmer flex-shrink-0"></div>
          <div class="w-14 h-5 rounded-lg shimmer"></div>
        </div>
        <div class="w-3/5 h-8 rounded-lg shimmer mb-2"></div>
        <div class="w-2/5 h-3.5 rounded shimmer mb-1"></div>
        <div class="w-1/4 h-3 rounded shimmer opacity-50"></div>
      </div>
    } @else {
      <!-- Live card -->
      <div
        class="ft-kpi-card group animate-fade-in-up"
        [class.cursor-pointer]="clickable()"
        style="position: relative; overflow: hidden;"
        [style.padding]="cardPadding()"
        (click)="handleClick()"
      >
        <!-- Ambient geometric blob (rotated rectangle — editorial feel) -->
        <div
          class="pointer-events-none absolute opacity-[0.055] transition-all duration-500 group-hover:opacity-[0.09] group-hover:scale-110"
          style="
            width: 6rem; height: 4rem;
            top: -1rem; right: -1.5rem;
            border-radius: 1.5rem;
            transform: rotate(-20deg);
          "
          [style.background]="accentColor()"
        ></div>

        <!-- Header row: icon + trend badge -->
        <div class="flex items-start justify-between gap-2">

          <!-- Icon container (2.25rem × 2.25rem) -->
          <div
            class="flex items-center justify-center flex-shrink-0 text-base
                   transition-transform duration-300 group-hover:scale-110"
            style="width: 2.25rem; height: 2.25rem; border-radius: 0.875rem;"
            [style.background]="iconBg()"
          >
            <span>{{ icon() }}</span>
          </div>

          <!-- Trend badge -->
          @if (trend()) {
            <div class="flex items-center gap-0.5 flex-shrink-0">
              @if (trendDirection() !== 'neutral') {
                <div
                  class="flex items-center gap-0.5 rounded-md font-semibold"
                  style="padding: 0.15rem 0.5rem; font-size: 0.625rem;"
                  [style.background]="trendBgColor()"
                  [style.color]="trendTextColor()"
                >
                  <svg
                    width="8" height="8" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" stroke-width="3"
                    stroke-linecap="round" stroke-linejoin="round"
                    class="flex-shrink-0"
                    [style.transform]="trendDirection() === 'down' ? 'rotate(180deg)' : ''"
                  >
                    <line x1="12" y1="19" x2="12" y2="5"/>
                    <polyline points="5 12 12 5 19 12"/>
                  </svg>
                  <span>{{ trend() }}{{ trendSuffix() }}</span>
                </div>
              } @else {
                <div
                  class="rounded-md font-semibold"
                  style="padding: 0.15rem 0.5rem; font-size: 0.625rem;"
                  [style.background]="trendBgColor()"
                  [style.color]="trendTextColor()"
                >
                  {{ trend() }}{{ trendSuffix() }}
                </div>
              }
            </div>
          }
        </div>

        <!-- Main value -->
        <div
          class="ft-stat-value animate-number mt-3"
          [style.fontSize]="valueFontSize()"
          style="line-height: 1;"
        >
          {{ value() }}
        </div>

        <!-- Label (eyebrow style) -->
        <div class="text-eyebrow mt-1">{{ label() }}</div>

        <!-- Sub-label -->
        @if (subLabel()) {
          <div
            class="text-[10px] font-medium mt-0.5"
            style="color: var(--color-text-muted);"
          >
            {{ subLabel() }}
          </div>
        }

        <!-- Bottom accent bar — animates in on hover -->
        <div
          class="absolute bottom-0 left-0 right-0 h-[2px]"
          style="
            opacity: 0;
            transition: opacity 0.3s ease, transform 0.3s ease;
            transform: scaleX(0.5);
            transform-origin: left;
            border-radius: 0 0 1.25rem 1.25rem;
          "
          [style.background]="'linear-gradient(90deg, ' + accentColor() + ', transparent)'"
          [class.group-hover:opacity-100]="true"
        ></div>

        <!-- CSS-driven accent bar (uses pseudo-class via inline style override) -->
        <style>
          .group:hover .stat-card-accent-bar {
            opacity: 1 !important;
            transform: scaleX(1) !important;
          }
        </style>
        <div
          class="stat-card-accent-bar absolute bottom-0 left-0 right-0 h-[2px]"
          style="
            opacity: 0;
            transition: opacity 0.35s ease, transform 0.35s cubic-bezier(0.4,0,0.2,1);
            transform: scaleX(0.4);
            transform-origin: left;
          "
          [style.background]="'linear-gradient(90deg, ' + accentColor() + ', transparent)'"
        ></div>
      </div>
    }
  `,
})
export class StatCardComponent {
  /* ── Inputs ── */
  readonly icon           = input<string>('💰');
  readonly label          = input.required<string>();
  readonly value          = input.required<string>();
  readonly subLabel       = input<string>('');
  readonly trend          = input<string>('');
  readonly trendSuffix    = input<string>('%');
  readonly trendDirection = input<TrendDir>('neutral');
  readonly variant        = input<'income' | 'expense' | 'budget' | 'savings' | 'default'>('default');
  readonly size           = input<CardSize>('default');
  readonly loading        = input<boolean>(false);
  readonly clickable      = input<boolean>(false);

  /* ── Outputs ── */
  readonly cardClick = output<void>();

  /* ── Computed styles ── */
  accentColor = computed(() => (VARIANT_MAP[this.variant()] ?? VARIANT_MAP['default']).accent);
  iconBg      = computed(() => (VARIANT_MAP[this.variant()] ?? VARIANT_MAP['default']).iconBg);

  cardPadding = computed(() => {
    switch (this.size()) {
      case 'compact': return '0.875rem 1.125rem';
      case 'large':   return '1.75rem 2rem';
      default:        return '1.25rem 1.5rem';
    }
  });

  valueFontSize = computed(() => {
    switch (this.size()) {
      case 'compact': return '1.5rem';
      case 'large':   return '2.5rem';
      default:        return '2rem';   /* text-amount-xl equivalent */
    }
  });

  trendBgColor = computed(() => {
    const dir = this.trendDirection();
    if (dir === 'up')   return 'rgba(0,212,170,0.12)';
    if (dir === 'down') return 'rgba(255,92,92,0.12)';
    return 'rgba(156,163,175,0.12)';
  });

  trendTextColor = computed(() => {
    const dir = this.trendDirection();
    if (dir === 'up')   return 'var(--color-green-pos, #16A34A)';
    if (dir === 'down') return 'var(--color-red-neg, #DC2626)';
    return 'var(--color-text-muted)';
  });

  handleClick(): void {
    if (this.clickable()) {
      this.cardClick.emit();
    }
  }
}

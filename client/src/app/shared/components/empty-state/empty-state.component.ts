import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div
      [class]="containerClass()"
      style="text-align: center; select: none;"
    >
      <!-- Icon box with ambient glow -->
      <div style="position: relative; display: inline-flex; margin-bottom: 1.125rem;">

        <!-- Ambient glow blur behind -->
        <div
          style="
            position: absolute; inset: -40%; border-radius: 50%;
            filter: blur(24px); opacity: 0.25; pointer-events: none;
            animation: ambientBreath 4s ease-in-out infinite;
          "
          [style.background]="iconGlow()"
        ></div>

        <!-- Icon box -->
        <div
          class="ft-empty-icon animate-float"
          style="
            width: 4.5rem; height: 4.5rem;
            border-radius: 1.5rem;
            display: flex; align-items: center; justify-content: center;
            font-size: 2rem;
            position: relative; z-index: 1;
            border-width: 1.5px; border-style: solid;
          "
          [style.background]="iconBg()"
          [style.borderColor]="iconBorder()"
          [style.boxShadow]="iconShadow()"
        >
          {{ icon() }}
        </div>
      </div>

      <!-- Title in Syne display font -->
      <h3
        class="ft-empty-title font-display"
        style="
          font-weight: 700;
          letter-spacing: -0.025em;
          color: var(--color-text-primary);
          margin-bottom: 0.375rem;
          font-size: 1.0625rem;
        "
      >
        {{ title() }}
      </h3>

      <!-- Description -->
      @if (description()) {
        <p
          class="ft-empty-sub"
          style="
            max-width: 20rem; margin: 0 auto;
            line-height: 1.65;
            margin-bottom: 1.25rem;
          "
        >
          {{ description() }}
        </p>
      }

      <!-- Inline CTA button (via actionLabel + actionRoute inputs) -->
      @if (actionLabel() && actionRoute()) {
        <a
          class="btn-coral"
          [routerLink]="actionRoute()"
          style="margin-bottom: 0.75rem;"
        >
          {{ actionLabel() }}
        </a>
      } @else if (actionLabel()) {
        <button
          type="button"
          class="btn-coral"
          style="margin-bottom: 0.75rem;"
        >
          {{ actionLabel() }}
        </button>
      }

      <!-- ng-content slot (custom CTA or extra content) -->
      <div>
        <ng-content />
      </div>
    </div>
  `,
})
export class EmptyStateComponent {
  /** Existing inputs */
  readonly icon        = input<string>('📭');
  readonly title       = input.required<string>();
  readonly description = input<string>('');

  /** New inputs */
  readonly variant     = input<'default' | 'compact' | 'fullscreen'>('default');
  readonly color       = input<'coral' | 'teal' | 'violet' | 'gold' | 'default'>('coral');
  readonly actionLabel = input<string>('');
  readonly actionRoute = input<string>('');

  /** Derived container class from variant */
  readonly containerClass = computed(() => {
    const v = this.variant();
    if (v === 'compact')    return 'ft-empty' + ' py-6';
    if (v === 'fullscreen') return 'ft-empty' + ' min-h-screen justify-center';
    return 'ft-empty';
  });

  /** Icon background gradient per color */
  readonly iconBg = computed(() => {
    const c = this.color();
    if (c === 'coral')   return 'linear-gradient(135deg, rgba(255,92,92,0.12) 0%, rgba(255,71,87,0.06) 100%)';
    if (c === 'teal')    return 'linear-gradient(135deg, rgba(0,212,170,0.12) 0%, rgba(0,180,140,0.06) 100%)';
    if (c === 'violet')  return 'linear-gradient(135deg, rgba(139,92,246,0.12) 0%, rgba(109,40,217,0.06) 100%)';
    if (c === 'gold')    return 'linear-gradient(135deg, rgba(251,191,36,0.12) 0%, rgba(217,119,6,0.06) 100%)';
    return 'linear-gradient(135deg, rgba(14,165,233,0.10) 0%, rgba(3,105,161,0.05) 100%)';
  });

  readonly iconBorder = computed(() => {
    const c = this.color();
    if (c === 'coral')  return 'rgba(255,92,92,0.2)';
    if (c === 'teal')   return 'rgba(0,212,170,0.2)';
    if (c === 'violet') return 'rgba(139,92,246,0.2)';
    if (c === 'gold')   return 'rgba(251,191,36,0.2)';
    return 'rgba(14,165,233,0.15)';
  });

  readonly iconShadow = computed(() => {
    const c = this.color();
    if (c === 'coral')  return '0 4px 20px rgba(255,92,92,0.12)';
    if (c === 'teal')   return '0 4px 20px rgba(0,212,170,0.12)';
    if (c === 'violet') return '0 4px 20px rgba(139,92,246,0.12)';
    if (c === 'gold')   return '0 4px 20px rgba(251,191,36,0.12)';
    return '0 4px 20px rgba(14,165,233,0.1)';
  });

  readonly iconGlow = computed(() => {
    const c = this.color();
    if (c === 'coral')  return 'radial-gradient(circle, rgba(255,92,92,0.6) 0%, transparent 70%)';
    if (c === 'teal')   return 'radial-gradient(circle, rgba(0,212,170,0.5) 0%, transparent 70%)';
    if (c === 'violet') return 'radial-gradient(circle, rgba(139,92,246,0.5) 0%, transparent 70%)';
    if (c === 'gold')   return 'radial-gradient(circle, rgba(251,191,36,0.5) 0%, transparent 70%)';
    return 'radial-gradient(circle, rgba(14,165,233,0.4) 0%, transparent 70%)';
  });
}

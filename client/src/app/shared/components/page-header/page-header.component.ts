import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="ft-page-header">
      <!-- Left side -->
      <div style="display:flex; align-items:flex-start; gap:0.75rem; min-width:0; flex:1;">
        @if (backRoute()) {
          <a [routerLink]="backRoute()" class="ft-back-btn" style="margin-top:0.25rem;">
            <span style="font-size:1rem; line-height:1;">←</span>
          </a>
        }
        <div style="min-width:0;">
          @if (eyebrow()) {
            <span class="ft-page-eyebrow" [style.color]="eyebrowColor()">
              {{ eyebrow() }}
            </span>
          }
          <h1 class="ft-page-title">{{ title() }}</h1>
          <!-- Decorative gradient underline -->
          <div
            style="height:2px; width:40%; margin-top:0.375rem; border-radius:999px; opacity:0.6;"
            [style.background]="accentGradient()"
          ></div>
          @if (subtitle()) {
            <p style="
              font-size: 0.875rem;
              color: var(--color-text-muted);
              margin-top: 0.25rem;
              line-height: 1.5;
            ">{{ subtitle() }}</p>
          }
        </div>
      </div>
      <!-- Right side: action slot -->
      <div style="display:flex; align-items:center; gap:0.75rem; flex-shrink:0; padding-top:0.25rem;">
        <ng-content select="[actions]"></ng-content>
      </div>
    </div>
  `,
})
export class PageHeaderComponent {
  readonly eyebrow = input<string>('');
  readonly eyebrowColor = input<string>('#FF5C5C');
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly backRoute = input<string>('');

  readonly accentGradient = computed(
    () => `linear-gradient(90deg, ${this.eyebrowColor()} 0%, transparent 100%)`
  );
}

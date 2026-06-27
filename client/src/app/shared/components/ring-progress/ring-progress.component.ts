import { Component, input, computed } from '@angular/core';

/**
 * Reusable circular progress ring — one place for the stroke-dasharray math that
 * was duplicated as inline SVG across Health, Focus, Anxiety, etc. Renders a
 * track + an arc filled to `value`% (clamped 0–100) and projects any center
 * content (score, timer, label) via `<ng-content>`.
 *
 *   <app-ring-progress [value]="score" [size]="180" color="#fff">
 *     <span>{{ score }}</span>
 *   </app-ring-progress>
 */
@Component({
  selector: 'app-ring-progress',
  standalone: true,
  styles: [`
    .rp-wrap { position: relative; display: inline-flex; flex-shrink: 0; }
    .rp-svg { display: block; }
    .rp-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; }
    .rp-arc.rp-animate { transition: stroke-dashoffset 1s cubic-bezier(0.34, 1, 0.64, 1), stroke 0.5s ease; }
  `],
  template: `
    <div class="rp-wrap" [style.width.px]="size()" [style.height.px]="size()"
      role="progressbar" [attr.aria-valuenow]="Math.round(clamped())" aria-valuemin="0" aria-valuemax="100"
      [attr.aria-label]="label() || null">
      <svg class="rp-svg" aria-hidden="true" [attr.width]="size()" [attr.height]="size()" [attr.viewBox]="viewBox()">
        <circle
          fill="none"
          [attr.cx]="center()" [attr.cy]="center()" [attr.r]="radius()"
          [style.stroke]="trackColor()" [style.stroke-width.px]="stroke()" />
        <circle
          class="rp-arc" [class.rp-animate]="animate()"
          fill="none" stroke-linecap="round"
          [attr.cx]="center()" [attr.cy]="center()" [attr.r]="radius()"
          [style.stroke]="color()" [style.stroke-width.px]="stroke()"
          [attr.stroke-dasharray]="circumference()"
          [attr.stroke-dashoffset]="dashOffset()"
          [attr.transform]="'rotate(-90 ' + center() + ' ' + center() + ')'" />
      </svg>
      <div class="rp-center">
        <ng-content></ng-content>
      </div>
    </div>
  `,
})
export class RingProgressComponent {
  /** Fill amount, 0–100 (clamped). */
  readonly value = input.required<number>();
  /** Outer width/height in px. */
  readonly size = input<number>(160);
  /** Ring thickness in px. */
  readonly stroke = input<number>(12);
  /** Arc color. */
  readonly color = input<string>('#FF5C5C');
  /** Track (unfilled) color. */
  readonly trackColor = input<string>('var(--color-border)');
  /** Animate the arc on value change. */
  readonly animate = input<boolean>(true);
  /** Accessible label announced by screen readers (e.g. "Financial health score"). */
  readonly label = input<string>('');

  protected readonly Math = Math;

  readonly center = computed(() => this.size() / 2);
  readonly radius = computed(() => (this.size() - this.stroke()) / 2);
  readonly circumference = computed(() => 2 * Math.PI * this.radius());
  readonly viewBox = computed(() => `0 0 ${this.size()} ${this.size()}`);

  readonly clamped = computed(() => Math.min(100, Math.max(0, this.value() || 0)));
  readonly dashOffset = computed(() => this.circumference() * (1 - this.clamped() / 100));
}

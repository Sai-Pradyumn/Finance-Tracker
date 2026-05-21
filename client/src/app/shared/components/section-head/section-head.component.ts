import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-section-head',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="ft-section-head">
      <!-- Left -->
      <div style="min-width:0; flex:1;">
        @if (eyebrow()) {
          <span style="
            display: block;
            font-size: 0.6rem;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.16em;
            color: var(--color-text-muted);
            margin-bottom: 0.375rem;
          ">{{ eyebrow() }}</span>
        }
        <div class="ft-section-title">{{ title() }}</div>
        @if (subtitle()) {
          <div class="ft-section-sub">{{ subtitle() }}</div>
        }
      </div>
      <!-- Right -->
      <div style="flex-shrink:0; display:flex; align-items:center;">
        @if (linkLabel() && linkRoute()) {
          <a
            [routerLink]="linkRoute()"
            class="ft-section-link"
            [class.ft-link-coral]="linkColor() === 'coral'"
            [class.ft-link-teal]="linkColor() === 'teal'"
          >{{ linkLabel() }}</a>
        } @else {
          <ng-content select="[action]"></ng-content>
        }
      </div>
    </div>
  `,
})
export class SectionHeadComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly eyebrow = input<string>('');
  readonly linkLabel = input<string>('');
  readonly linkRoute = input<string>('');
  readonly linkColor = input<'coral' | 'teal'>('coral');
}

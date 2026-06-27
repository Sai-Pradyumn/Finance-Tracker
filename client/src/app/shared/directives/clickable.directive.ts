import { Directive, ElementRef, inject, input } from '@angular/core';

/**
 * Makes a non-button element behave like a button for keyboard + screen-reader
 * users: adds `role="button"` and `tabindex`, and triggers the element's own
 * `(click)` on Enter / Space. Drop it onto any clickable `<div>`/card so the
 * existing `(click)` handler keeps working — no handler changes needed.
 *
 *   <div class="card" ftClickable (click)="openDrill()">…</div>
 *
 * Set a custom role via `ftRole` (e.g. "link"), opt out of tab focus with
 * `[ftClickable]="false"`, or override the announced label with `ariaLabel`.
 */
@Directive({
  selector: '[ftClickable]',
  standalone: true,
  host: {
    '[attr.role]': 'enabled() ? ftRole() : null',
    '[attr.tabindex]': 'enabled() ? 0 : null',
    '[class.ft-clickable]': 'enabled()',
    '(keydown)': 'onKeydown($event)',
  },
})
export class ClickableDirective {
  private readonly el = inject(ElementRef<HTMLElement>);

  /** Set to false to disable focusability/activation (e.g. for a disabled card). */
  readonly enabled = input(true, { alias: 'ftClickable', transform: (v: boolean | '') => v !== false });
  /** ARIA role to expose; defaults to "button". */
  readonly ftRole = input('button');

  onKeydown(event: KeyboardEvent): void {
    if (!this.enabled()) return;
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      this.el.nativeElement.click();
    }
  }
}

import { Component, input, output } from '@angular/core';

/**
 * Floating bar shown when one or more rows are selected. Hosts module-specific
 * bulk actions (delete, recategorize, export…) via content projection.
 */
@Component({
  selector: 'app-bulk-action-bar',
  standalone: true,
  template: `
    @if (count() > 0) {
      <div class="animate-slide-in"
           style="position:sticky;bottom:1rem;z-index:30;display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;
                  padding:0.75rem 1rem;border-radius:1rem;margin-top:1rem;
                  background:var(--color-surface-raised, var(--color-surface));
                  border:1.5px solid var(--color-border-strong);
                  box-shadow:0 12px 40px rgba(0,0,0,0.18);">
        <span class="ft-badge" style="background:rgba(255,92,92,0.14);color:#FF5C5C;">
          {{ count() }} selected
        </span>
        <div style="flex:1 1 auto;display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;">
          <ng-content />
        </div>
        <button type="button" class="btn btn-ghost btn-sm" (click)="cleared.emit()">Clear</button>
      </div>
    }
  `,
})
export class BulkActionBarComponent {
  readonly count = input.required<number>();
  readonly cleared = output<void>();
}

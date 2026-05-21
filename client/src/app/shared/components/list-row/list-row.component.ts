import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-list-row',
  standalone: true,
  imports: [],
  styles: [`
    :host { display: block; }
    .list-row-clickable { transition: background 0.12s ease; }
    .list-row-clickable:hover { background: rgba(255,92,92,0.04) !important; }
    :host-context(.dark) .list-row-clickable:hover { background: rgba(255,255,255,0.035) !important; }
    .list-row-badges:not(:empty) { margin-top: 0.375rem; display: flex; gap: 0.375rem; flex-wrap: wrap; }
  `],
  template: `
    <div
      class="ft-list-row"
      [style.border-top]="divider() ? '1px solid var(--color-border)' : 'none'"
      [style.cursor]="clickable() ? 'pointer' : 'default'"
      [class.list-row-clickable]="clickable()"
      (click)="clickable() && rowClicked.emit()"
    >
      <!-- Icon cell -->
      @if (icon()) {
        <div
          class="ft-list-icon"
          [style.background]="iconBg()"
        >{{ icon() }}</div>
      }

      <!-- Main content -->
      <div style="flex:1; min-width:0;">
        <div style="
          font-size: 0.875rem;
          font-weight: 600;
          color: var(--color-text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        ">{{ title() }}</div>

        @if (subtitle()) {
          <div style="
            font-size: 0.75rem;
            color: var(--color-text-muted);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            margin-top: 0.1rem;
          ">{{ subtitle() }}</div>
        }

        <!-- Badges slot -->
        <div class="list-row-badges">
          <ng-content select="[badges]"></ng-content>
        </div>
      </div>

      <!-- Right side -->
      <div style="
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.25rem;
        flex-shrink: 0;
      ">
        @if (amount()) {
          <span style="
            font-family: 'JetBrains Mono', monospace;
            font-size: 0.9375rem;
            font-weight: 700;
            font-variant-numeric: tabular-nums;
            line-height: 1.2;
          " [style.color]="amountColor() || 'var(--color-text-primary)'">
            {{ amount() }}
          </span>
        }

        @if (meta()) {
          <span style="
            font-size: 0.75rem;
            color: var(--color-text-muted);
          ">{{ meta() }}</span>
        }

        <!-- Actions slot -->
        <ng-content select="[actions]"></ng-content>
      </div>
    </div>
  `,
})
export class ListRowComponent {
  readonly icon = input<string>('');
  readonly iconBg = input<string>('rgba(255,92,92,0.12)');
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly amount = input<string>('');
  readonly amountColor = input<string>('');
  readonly meta = input<string>('');
  readonly clickable = input<boolean>(false);
  readonly divider = input<boolean>(true);

  readonly rowClicked = output<void>();
}

import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [],
  styles: [`
    .modal-footer-slot:not(:empty) {
      border-top: 1px solid var(--color-border);
      padding-top: 1rem;
      margin-top: 1rem;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 0.5rem;
    }
  `],
  template: `
    @if (isOpen()) {
      <div
        class="ft-modal-backdrop"
        (click)="onBackdropClick($event)"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title() || 'Modal'"
      >
        <div
          class="ft-modal"
          [style.max-width]="maxWidth()"
          (click)="$event.stopPropagation()"
        >
          <!-- Custom header slot OR built-in header -->
          <ng-content select="[header]"></ng-content>

          @if (title()) {
            <div style="
              display: flex;
              align-items: flex-start;
              justify-content: space-between;
              gap: 1rem;
              margin-bottom: 1.25rem;
            ">
              <div style="min-width:0; flex:1;">
                <h2 style="
                  font-family: 'Syne', 'Inter', sans-serif;
                  font-size: 1.125rem;
                  font-weight: 700;
                  letter-spacing: -0.02em;
                  color: var(--color-text-primary);
                  line-height: 1.3;
                  margin: 0;
                ">{{ title() }}</h2>
                @if (subtitle()) {
                  <p style="
                    font-size: 0.8125rem;
                    color: var(--color-text-muted);
                    margin-top: 0.25rem;
                    line-height: 1.5;
                  ">{{ subtitle() }}</p>
                }
              </div>
              @if (showClose()) {
                <button
                  type="button"
                  (click)="closed.emit()"
                  aria-label="Close modal"
                  style="
                    width: 2rem; height: 2rem;
                    border-radius: 50%;
                    display: flex; align-items: center; justify-content: center;
                    background: transparent;
                    border: 1px solid transparent;
                    color: var(--color-text-muted);
                    cursor: pointer;
                    font-size: 1.125rem;
                    line-height: 1;
                    transition: background 0.15s ease, color 0.15s ease;
                    flex-shrink: 0;
                  "
                  onmouseenter="this.style.background='rgba(0,0,0,0.06)'; this.style.color='var(--color-text-primary)';"
                  onmouseleave="this.style.background='transparent'; this.style.color='var(--color-text-muted)';"
                >&times;</button>
              }
            </div>
            <hr class="ft-divider" style="margin-bottom:1.25rem;" />
          } @else if (showClose()) {
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Close modal"
              style="
                position: absolute; top: 1.25rem; right: 1.25rem;
                width: 2rem; height: 2rem;
                border-radius: 50%;
                display: flex; align-items: center; justify-content: center;
                background: transparent;
                border: 1px solid transparent;
                color: var(--color-text-muted);
                cursor: pointer;
                font-size: 1.125rem;
                line-height: 1;
                transition: background 0.15s ease;
              "
              onmouseenter="this.style.background='rgba(0,0,0,0.06)';"
              onmouseleave="this.style.background='transparent';"
            >&times;</button>
          }

          <!-- Main content -->
          <div>
            <ng-content></ng-content>
          </div>

          <!-- Footer slot -->
          <div class="modal-footer-slot">
            <ng-content select="[footer]"></ng-content>
          </div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent {
  readonly isOpen = input.required<boolean>();
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly maxWidth = input<string>('32rem');
  readonly showClose = input<boolean>(true);
  readonly closeOnBackdrop = input<boolean>(true);

  readonly closed = output<void>();

  onBackdropClick(event: MouseEvent): void {
    if (this.closeOnBackdrop()) {
      this.closed.emit();
    }
  }
}

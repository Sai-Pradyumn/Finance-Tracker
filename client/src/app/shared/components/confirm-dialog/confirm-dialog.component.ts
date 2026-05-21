import { Component, input, output } from '@angular/core';
import { ConfirmDialogConfig } from '../../types/index';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    <!-- Cinematic overlay backdrop -->
    <div
      class="ft-overlay animate-fade-in"
      style="background: rgba(0,0,0,0.72); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);"
      (click)="onCancel()"
    >
      <!-- Dialog panel -->
      <div
        class="ft-dialog animate-scale-in"
        style="
          background: var(--color-surface);
          border: 1px solid var(--color-border-strong);
          box-shadow: 0 32px 80px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.04);
          padding: 2rem;
          position: relative;
          overflow: hidden;
        "
        (click)="$event.stopPropagation()"
      >
        <!-- Subtle gradient ambient top -->
        <div
          style="position: absolute; top: 0; left: 0; right: 0; height: 2px; border-radius: 1.5rem 1.5rem 0 0;"
          [style.background]="config().isDanger
            ? 'linear-gradient(90deg, transparent, rgba(239,68,68,0.6), transparent)'
            : 'linear-gradient(90deg, transparent, rgba(0,212,170,0.5), transparent)'"
        ></div>

        <!-- Icon + Title row -->
        <div class="flex items-start gap-4 mb-5">
          <!-- Icon container with glow ring -->
          @if (config().isDanger) {
            <div
              style="
                width: 3rem; height: 3rem; border-radius: 0.875rem; flex-shrink: 0;
                display: flex; align-items: center; justify-content: center;
                background: rgba(239,68,68,0.1);
                border: 1.5px solid rgba(239,68,68,0.25);
                box-shadow: 0 0 0 5px rgba(239,68,68,0.07), 0 4px 16px rgba(239,68,68,0.15);
              "
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
          } @else {
            <div
              style="
                width: 3rem; height: 3rem; border-radius: 0.875rem; flex-shrink: 0;
                display: flex; align-items: center; justify-content: center;
                background: rgba(0,212,170,0.1);
                border: 1.5px solid rgba(0,212,170,0.25);
                box-shadow: 0 0 0 5px rgba(0,212,170,0.06), 0 4px 16px rgba(0,212,170,0.12);
              "
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                stroke="#00D4AA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
          }

          <div style="padding-top: 0.25rem;">
            <h3
              class="font-display"
              style="
                font-size: 1.125rem; font-weight: 700; letter-spacing: -0.025em;
                color: var(--color-text-primary); line-height: 1.3;
              "
            >
              {{ config().title }}
            </h3>
          </div>
        </div>

        <!-- Message body -->
        <p
          style="
            font-size: 0.9375rem; line-height: 1.65;
            color: var(--color-text-secondary);
            margin-bottom: 1.75rem;
            padding-left: 0.125rem;
          "
        >
          {{ config().message }}
        </p>

        <!-- Thin divider -->
        <div class="ft-divider" style="margin-bottom: 1.25rem;"></div>

        <!-- Actions -->
        <div style="display: flex; gap: 0.625rem; justify-content: flex-end;">
          <button
            type="button"
            class="btn btn-secondary"
            (click)="onCancel()"
          >
            {{ config().cancelLabel || 'Cancel' }}
          </button>
          @if (config().isDanger) {
            <button
              type="button"
              class="btn btn-danger"
              (click)="onConfirm()"
            >
              {{ config().confirmLabel || 'Confirm' }}
            </button>
          } @else {
            <button
              type="button"
              class="btn btn-primary"
              (click)="onConfirm()"
            >
              {{ config().confirmLabel || 'Confirm' }}
            </button>
          }
        </div>
      </div>
    </div>
  `,
})
export class ConfirmDialogComponent {
  readonly config = input.required<ConfirmDialogConfig>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  onConfirm(): void {
    this.confirmed.emit();
  }

  onCancel(): void {
    this.cancelled.emit();
  }
}

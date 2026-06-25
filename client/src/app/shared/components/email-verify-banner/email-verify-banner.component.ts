import { Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

/**
 * Slim, dismissible "verify your email" prompt shown app-wide while the signed-in
 * user is unverified. Offers a one-tap resend that reuses the auth endpoint.
 */
@Component({
  selector: 'app-email-verify-banner',
  standalone: true,
  template: `
    @if (show()) {
      <div class="evb">
        <span class="evb-icon">📨</span>
        <span class="evb-text">
          Verify your email to secure your account.
          <span class="evb-muted">We sent a link to {{ email() }}.</span>
        </span>
        <button class="evb-action" [disabled]="isResending()" (click)="resend()">
          @if (isResending()) { Sending… } @else { Resend }
        </button>
        <button class="evb-close" aria-label="Dismiss" (click)="dismissed.set(true)">&times;</button>
      </div>
    }
  `,
  styles: [`
    .evb {
      display: flex; align-items: center; gap: 0.75rem;
      padding: 0.5rem 1rem; margin: 0.75rem 1rem 0;
      border-radius: 0.875rem;
      background: color-mix(in srgb, #F59E0B 12%, var(--color-surface));
      border: 1px solid color-mix(in srgb, #F59E0B 32%, transparent);
      font-size: 0.8125rem; color: var(--color-text-primary);
      animation: fadeIn 0.25s ease both;
    }
    .evb-icon { font-size: 1rem; flex-shrink: 0; }
    .evb-text { flex: 1; min-width: 0; }
    .evb-muted { color: var(--color-text-muted); }
    .evb-action {
      flex-shrink: 0; padding: 0.3rem 0.85rem; border-radius: 9999px;
      background: #F59E0B; color: #fff; border: none; cursor: pointer;
      font-size: 0.78rem; font-weight: 700;
      transition: filter 0.15s ease, transform 0.15s ease;
    }
    .evb-action:hover:not(:disabled) { filter: brightness(1.05); transform: translateY(-1px); }
    .evb-action:disabled { opacity: 0.6; cursor: default; }
    .evb-close {
      flex-shrink: 0; background: none; border: none; cursor: pointer;
      font-size: 1.1rem; line-height: 1; color: var(--color-text-muted); padding: 0 0.25rem;
    }
    .evb-close:hover { color: var(--color-text-primary); }
    @media (max-width: 640px) { .evb-muted { display: none; } }
  `],
})
export class EmailVerifyBannerComponent {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly dismissed = signal(false);
  readonly isResending = signal(false);

  readonly email = computed(() => this.auth.currentUser()?.email ?? '');
  readonly show = computed(() => {
    const u = this.auth.currentUser();
    return !!u && u.isEmailVerified === false && !this.dismissed();
  });

  resend(): void {
    const email = this.email();
    if (!email || this.isResending()) return;
    this.isResending.set(true);
    this.auth.resendVerification(email).subscribe({
      next: () => {
        this.isResending.set(false);
        this.toast.success('Verification link sent — check your inbox.');
      },
      error: () => {
        this.isResending.set(false);
        this.toast.error('Could not send right now. Please try again.');
      },
    });
  }
}

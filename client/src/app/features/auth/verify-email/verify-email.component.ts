import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';

type VerifyState = 'verifying' | 'success' | 'error' | 'missing';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <div class="min-h-screen flex items-center justify-center p-4" style="background:var(--color-bg);">
      <div class="w-full max-w-md animate-fade-in"
        style="background:var(--color-surface);border-radius:1.5rem;box-shadow:0 24px 64px rgba(0,0,0,0.12);border:1px solid var(--color-border);overflow:hidden;">
        <div style="height:4px;background:linear-gradient(90deg,#10B981,#0EA5E9);"></div>

        <div class="p-8 text-center">
          @switch (state()) {
            @case ('verifying') {
              <div class="flex items-center justify-center mb-5">
                <span class="w-12 h-12 border-3 rounded-full" style="border:3px solid var(--color-border);border-top-color:#10B981;animation:spin 0.8s linear infinite;"></span>
              </div>
              <h1 class="ve-title">Verifying your email…</h1>
              <p class="ve-sub">Hang tight, this only takes a moment.</p>
            }
            @case ('success') {
              <div class="ve-orb" style="background:linear-gradient(135deg,#10B981,#059669);box-shadow:0 12px 40px rgba(16,185,129,0.35);">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </div>
              <h1 class="ve-title">Email verified!</h1>
              <p class="ve-sub">Your account is confirmed. You're all set.</p>
              <a routerLink="/dashboard" class="btn btn-primary w-full" style="margin-top:1.5rem;background:#10B981;">Go to Dashboard</a>
            }
            @case ('error') {
              <div class="ve-orb" style="background:linear-gradient(135deg,#EF4444,#DC2626);box-shadow:0 12px 40px rgba(239,68,68,0.3);">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </div>
              <h1 class="ve-title">Verification link invalid</h1>
              <p class="ve-sub">This link is invalid or has expired. Request a fresh one below.</p>

              <div style="margin-top:1.25rem;text-align:left;">
                <label class="ve-label">Your email</label>
                <input type="email" [(ngModel)]="email" placeholder="you@example.com" class="ve-input" />
                <button class="btn btn-primary w-full" style="margin-top:0.75rem;background:#10B981;"
                  [disabled]="isResending() || !email.trim()" (click)="resend()">
                  @if (isResending()) {
                    <span class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full inline-block" style="animation:spin 0.7s linear infinite;"></span>
                    Sending…
                  } @else { Resend verification email }
                </button>
              </div>
              <a routerLink="/auth/login" class="ve-link" style="margin-top:1rem;display:inline-block;">Back to sign in</a>
            }
            @case ('missing') {
              <div class="ve-orb" style="background:linear-gradient(135deg,#F59E0B,#D97706);box-shadow:0 12px 40px rgba(245,158,11,0.3);">📨</div>
              <h1 class="ve-title">Check your inbox</h1>
              <p class="ve-sub">Open the verification link we emailed you. Didn't get it? Resend below.</p>
              <div style="margin-top:1.25rem;text-align:left;">
                <label class="ve-label">Your email</label>
                <input type="email" [(ngModel)]="email" placeholder="you@example.com" class="ve-input" />
                <button class="btn btn-primary w-full" style="margin-top:0.75rem;background:#10B981;"
                  [disabled]="isResending() || !email.trim()" (click)="resend()">
                  @if (isResending()) {
                    <span class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full inline-block" style="animation:spin 0.7s linear infinite;"></span>
                    Sending…
                  } @else { Resend verification email }
                </button>
              </div>
              <a routerLink="/auth/login" class="ve-link" style="margin-top:1rem;display:inline-block;">Back to sign in</a>
            }
          }
        </div>
      </div>
    </div>

    <style>
      .ve-title { font-family:'Syne',sans-serif;font-weight:800;font-size:1.5rem;color:var(--color-text-primary);letter-spacing:-0.03em;margin-bottom:0.5rem; }
      .ve-sub { font-size:0.9375rem;color:var(--color-text-secondary);line-height:1.6; }
      .ve-orb { width:64px;height:64px;border-radius:1.25rem;display:flex;align-items:center;justify-content:center;font-size:1.75rem;margin:0 auto 1.25rem; }
      .ve-label { display:block;font-size:0.8125rem;font-weight:600;color:var(--color-text-secondary);margin-bottom:0.375rem; }
      .ve-input { width:100%;padding:0.75rem 1rem;border-radius:0.875rem;border:1.5px solid var(--color-border);background:var(--color-bg);color:var(--color-text-primary);font-size:0.9375rem;outline:none;box-sizing:border-box; }
      .ve-input:focus { border-color:#10B981; }
      .ve-link { font-size:0.8125rem;color:var(--color-text-muted);text-decoration:none; }
      .ve-link:hover { color:var(--color-text-primary); }
    </style>
  `,
})
export class VerifyEmailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly state = signal<VerifyState>('verifying');
  readonly isResending = signal(false);
  email = '';

  ngOnInit(): void {
    this.email = this.auth.currentUser()?.email ?? '';
    const token = this.route.snapshot.queryParamMap.get('token');
    if (!token) {
      this.state.set('missing');
      return;
    }
    this.auth.verifyEmail(token).subscribe({
      next: () => this.state.set('success'),
      error: () => this.state.set('error'),
    });
  }

  resend(): void {
    if (!this.email.trim() || this.isResending()) return;
    this.isResending.set(true);
    this.auth.resendVerification(this.email.trim()).subscribe({
      next: () => {
        this.isResending.set(false);
        this.toast.success('If your account needs verification, a new link is on its way.');
      },
      error: () => {
        this.isResending.set(false);
        this.toast.error('Could not send right now. Please try again.');
      },
    });
  }
}

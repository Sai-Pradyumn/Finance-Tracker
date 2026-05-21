import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="min-h-screen flex items-center justify-center p-6" style="background: #F7F8FA;">

      <div class="w-full max-w-[420px]">

        <!-- Logo centered -->
        <div class="flex items-center gap-2.5 mb-10 justify-center">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white"
            style="background: #FF5C5C;">FT</div>
          <span style="font-family:'Syne',sans-serif; font-weight:700; font-size:1rem; color:#111111;">FinanceTracker</span>
        </div>

        <!-- Card -->
        <div style="background: #FFFFFF; border-radius: 1.25rem; border: 1px solid rgba(0,0,0,0.07); padding: 2.5rem; box-shadow: 0 4px 24px rgba(0,0,0,0.06);">

          @if (!emailSent()) {

            <!-- Lock icon -->
            <div class="w-12 h-12 rounded-2xl flex items-center justify-center mb-6"
              style="background: rgba(255,92,92,0.08); border: 1px solid rgba(255,92,92,0.18);">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#FF5C5C" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0110 0v4"/>
              </svg>
            </div>

            <h2 style="font-family:'Syne',sans-serif; font-weight:800; font-size:1.625rem; color:#111111; letter-spacing:-0.025em; margin-bottom:8px;">
              Forgot your password?
            </h2>
            <p style="font-size:0.9375rem; color:#999999; line-height:1.6; margin-bottom:2rem;">
              No worries. Enter your email and we'll send you a reset link.
            </p>

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">

              <div>
                <label class="label" for="email">Email address</label>
                <input
                  id="email" type="email" formControlName="email"
                  class="input" [class.input-error]="emailError()"
                  placeholder="you@example.com" autocomplete="email"
                />
                @if (emailError()) { <span class="error-text">{{ emailError() }}</span> }
              </div>

              <button
                type="submit"
                [disabled]="isLoading() || form.invalid"
                class="btn btn-primary btn-lg w-full"
                style="border-radius: 0.75rem;"
              >
                @if (isLoading()) {
                  <span style="width:17px; height:17px; border:2.5px solid rgba(255,255,255,0.35); border-top-color:#fff; border-radius:9999px; animation:spin 0.7s linear infinite; display:inline-block; flex-shrink:0;"></span>
                  Sending...
                } @else {
                  Send Reset Link
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                  </svg>
                }
              </button>
            </form>

          } @else {

            <!-- Success state -->
            <div class="text-center">

              <div class="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
                style="background: #FF5C5C;">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>

              <h2 style="font-family:'Syne',sans-serif; font-weight:800; font-size:1.625rem; color:#111111; letter-spacing:-0.025em; margin-bottom:8px;">
                Email sent!
              </h2>
              <p style="font-size:0.9375rem; color:#999999; margin-bottom:6px; line-height:1.6;">
                We've sent a reset link to
              </p>
              <p style="font-size:0.9375rem; font-weight:700; color:#FF5C5C; margin-bottom:1.5rem; font-family:'Syne',sans-serif;">
                {{ form.controls.email.value }}
              </p>
              <p style="font-size:0.8125rem; color:#BBBBBB; margin-bottom:2rem; line-height:1.6;">
                Didn't get it? Check your spam folder or try again.
              </p>

              <button
                (click)="emailSent.set(false)"
                class="btn btn-secondary w-full"
                style="font-size:0.9375rem; font-weight:600; border-radius:0.75rem;">
                Try a different email
              </button>
            </div>
          }

          <!-- Back to login -->
          <div style="margin-top: 1.5rem; text-align: center; border-top: 1px solid rgba(0,0,0,0.06); padding-top: 1.5rem;">
            <a routerLink="/auth/login"
              style="font-size:0.9rem; font-weight:500; color:#999999; display:inline-flex; align-items:center; gap:6px; text-decoration:none;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
              </svg>
              Back to sign in
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class ForgotPasswordComponent {
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly isLoading = signal(false);
  readonly emailSent = signal(false);

  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  emailError(): string {
    const ctrl = this.form.controls.email;
    if (!ctrl.touched) return '';
    if (ctrl.hasError('required')) return 'Email is required';
    if (ctrl.hasError('email'))    return 'Enter a valid email address';
    return '';
  }

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.isLoading.set(true);
    this.authService.forgotPassword(this.form.controls.email.value!).subscribe({
      next:  () => { this.isLoading.set(false); this.emailSent.set(true); },
      error: () => { this.isLoading.set(false); this.emailSent.set(true); },
    });
  }
}

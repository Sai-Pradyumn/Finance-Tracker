import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const pw = group.get('password')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return pw && confirm && pw !== confirm ? { mismatch: true } : null;
}

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="min-h-screen flex items-center justify-center p-6" style="background: #F7F8FA;">
      <div class="w-full max-w-[420px]">

        <div class="flex items-center gap-2.5 mb-10 justify-center">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white"
            style="background: #FF5C5C;">FT</div>
          <span style="font-family:'Syne',sans-serif; font-weight:700; font-size:1rem; color:#111111;">FinanceTracker</span>
        </div>

        <div style="background:#FFFFFF; border-radius:1.25rem; border:1px solid rgba(0,0,0,0.07); padding:2.5rem; box-shadow:0 4px 24px rgba(0,0,0,0.06);">

          @if (!token) {
            <h2 style="font-family:'Syne',sans-serif; font-weight:800; font-size:1.5rem; color:#111111; margin-bottom:8px;">
              Invalid reset link
            </h2>
            <p style="font-size:0.9375rem; color:#999999; line-height:1.6; margin-bottom:1.5rem;">
              This password reset link is missing or invalid. Please request a new one.
            </p>
            <a routerLink="/auth/forgot-password" class="btn btn-primary btn-lg w-full" style="border-radius:0.75rem;">
              Request a new link
            </a>

          } @else if (!done()) {

            <h2 style="font-family:'Syne',sans-serif; font-weight:800; font-size:1.625rem; color:#111111; letter-spacing:-0.025em; margin-bottom:8px;">
              Set a new password
            </h2>
            <p style="font-size:0.9375rem; color:#999999; line-height:1.6; margin-bottom:2rem;">
              Choose a strong password you haven't used before.
            </p>

            <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">
              <div>
                <label class="label" for="password">New password</label>
                <input id="password" type="password" formControlName="password"
                  class="input" [class.input-error]="fieldError('password')"
                  placeholder="At least 8 characters" autocomplete="new-password" />
                @if (fieldError('password')) { <span class="error-text">{{ fieldError('password') }}</span> }
              </div>

              <div>
                <label class="label" for="confirmPassword">Confirm password</label>
                <input id="confirmPassword" type="password" formControlName="confirmPassword"
                  class="input" [class.input-error]="confirmError()"
                  placeholder="Re-enter your password" autocomplete="new-password" />
                @if (confirmError()) { <span class="error-text">{{ confirmError() }}</span> }
              </div>

              @if (serverError()) {
                <p class="error-text" style="display:block;">{{ serverError() }}</p>
              }

              <button type="submit" [disabled]="isLoading() || form.invalid"
                class="btn btn-primary btn-lg w-full" style="border-radius:0.75rem;">
                @if (isLoading()) {
                  <span style="width:17px;height:17px;border:2.5px solid rgba(255,255,255,0.35);border-top-color:#fff;border-radius:9999px;animation:spin 0.7s linear infinite;display:inline-block;flex-shrink:0;"></span>
                  Saving...
                } @else { Reset Password }
              </button>
            </form>

          } @else {
            <div class="text-center">
              <div class="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6" style="background:#FF5C5C;">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
              <h2 style="font-family:'Syne',sans-serif; font-weight:800; font-size:1.625rem; color:#111111; margin-bottom:8px;">
                Password updated
              </h2>
              <p style="font-size:0.9375rem; color:#999999; margin-bottom:2rem; line-height:1.6;">
                Your password has been reset. You can now sign in with your new password.
              </p>
              <a routerLink="/auth/login" class="btn btn-primary btn-lg w-full" style="border-radius:0.75rem;">
                Go to sign in
              </a>
            </div>
          }

          @if (token && !done()) {
            <div style="margin-top:1.5rem; text-align:center; border-top:1px solid rgba(0,0,0,0.06); padding-top:1.5rem;">
              <a routerLink="/auth/login"
                style="font-size:0.9rem; font-weight:500; color:#999999; display:inline-flex; align-items:center; gap:6px; text-decoration:none;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
                </svg>
                Back to sign in
              </a>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class ResetPasswordComponent {
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';
  readonly isLoading = signal(false);
  readonly done = signal(false);
  readonly serverError = signal('');

  readonly form = this.fb.group(
    {
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/^(?=.*[A-Z])(?=.*\d).+$/)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch }
  );

  fieldError(name: 'password'): string {
    const ctrl = this.form.controls[name];
    if (!ctrl.touched) return '';
    if (ctrl.hasError('required')) return 'Password is required';
    if (ctrl.hasError('minlength')) return 'Must be at least 8 characters';
    if (ctrl.hasError('pattern')) return 'Include an uppercase letter and a number';
    return '';
  }

  confirmError(): string {
    const ctrl = this.form.controls.confirmPassword;
    if (!ctrl.touched) return '';
    if (ctrl.hasError('required')) return 'Please confirm your password';
    if (this.form.hasError('mismatch')) return 'Passwords do not match';
    return '';
  }

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.isLoading.set(true);
    this.serverError.set('');
    this.authService.resetPassword(this.token, this.form.controls.password.value!).subscribe({
      next: () => { this.isLoading.set(false); this.done.set(true); },
      error: (err) => {
        this.isLoading.set(false);
        this.serverError.set(err?.error?.error?.message ?? 'This reset link is invalid or has expired.');
      },
    });
  }
}

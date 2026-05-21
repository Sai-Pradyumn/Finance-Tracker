import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { HttpErrorResponse } from '@angular/common/http';

function passwordMatchValidator(control: AbstractControl): Record<string, boolean> | null {
  const password = control.get('password')?.value as string;
  const confirm = control.get('confirmPassword')?.value as string;
  if (password && confirm && password !== confirm) {
    return { passwordMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="min-h-screen flex" style="background: #F7F8FA;">

      <!-- ── Left: coral brand panel ── -->
      <div class="hidden lg:flex lg:w-[46%] xl:w-[42%] flex-col flex-shrink-0 relative overflow-hidden"
        style="background: #FF5C5C;">

        <!-- Decorative circles -->
        <div class="absolute pointer-events-none" style="top: -100px; left: -100px; width: 480px; height: 480px; border: 2px solid rgba(255,255,255,0.1); border-radius: 9999px;"></div>
        <div class="absolute pointer-events-none" style="top: 80px; left: 60px; width: 240px; height: 240px; border: 1.5px solid rgba(255,255,255,0.08); border-radius: 9999px;"></div>
        <div class="absolute pointer-events-none" style="bottom: -80px; right: -80px; width: 400px; height: 400px; border: 2px solid rgba(255,255,255,0.08); border-radius: 9999px;"></div>
        <div class="absolute pointer-events-none" style="bottom: 60px; right: 60px; width: 180px; height: 180px; border: 1.5px solid rgba(255,255,255,0.12); border-radius: 9999px;"></div>

        <!-- Dot pattern -->
        <div class="absolute inset-0 pointer-events-none" style="background-image: radial-gradient(circle, rgba(255,255,255,0.08) 1px, transparent 1px); background-size: 32px 32px;"></div>

        <div class="relative z-10 flex flex-col h-full p-12 xl:p-14">

          <!-- Logo -->
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm flex-shrink-0"
              style="background: rgba(255,255,255,0.2); color: #fff; border: 1px solid rgba(255,255,255,0.25);">
              FT
            </div>
            <span style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: #fff;">FinanceTracker</span>
          </div>

          <div class="flex-1 flex flex-col justify-center">
            <p style="font-size: 0.8125rem; font-weight: 600; color: rgba(255,255,255,0.7); letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 1.25rem;">
              Get Started Free
            </p>
            <h1 style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 3rem; line-height: 1.05; letter-spacing: -0.035em; color: #fff; margin-bottom: 1.5rem;">
              Take control<br>of your<br>finances.
            </h1>
            <p style="font-size: 1.0625rem; line-height: 1.7; color: rgba(255,255,255,0.75); max-width: 340px; margin-bottom: 3rem;">
              Join thousands who already track every rupee, set goals, and build lasting wealth.
            </p>

            <!-- Stats row -->
            <div style="display: flex; gap: 2.5rem; margin-bottom: 3rem;">
              @for (s of stats; track s.label) {
                <div>
                  <div style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 2rem; color: #fff; letter-spacing: -0.04em; line-height: 1;">{{ s.value }}</div>
                  <div style="font-size: 0.75rem; color: rgba(255,255,255,0.65); font-weight: 500; margin-top: 3px;">{{ s.label }}</div>
                </div>
              }
            </div>

            <!-- Feature list -->
            <div class="space-y-3">
              @for (f of features; track f) {
                <div class="flex items-center gap-3">
                  <div style="width: 20px; height: 20px; border-radius: 9999px; background: rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  </div>
                  <span style="font-size: 0.9rem; color: rgba(255,255,255,0.85); font-weight: 500;">{{ f }}</span>
                </div>
              }
            </div>
          </div>

          <!-- Bottom trust bar -->
          <div style="border-top: 1px solid rgba(255,255,255,0.15); padding-top: 1.5rem; display: flex; align-items: center; gap: 1rem;">
            <div class="flex -space-x-2">
              @for (a of avatars; track a.letter) {
                <div class="w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold"
                  style="border-color: #FF5C5C; color: #FF5C5C;"
                  [style.background]="a.bg">{{ a.letter }}</div>
              }
            </div>
            <p style="font-size: 0.8125rem; color: rgba(255,255,255,0.7);">
              <span style="color: #fff; font-weight: 700;">2,400+</span> joined this month
            </p>
          </div>
        </div>
      </div>

      <!-- ── Right: form panel ── -->
      <div class="flex-1 flex items-center justify-center p-6 sm:p-8 overflow-y-auto">
        <div class="w-full max-w-[400px] py-6">

          <!-- Mobile logo -->
          <div class="flex items-center gap-2.5 mb-8 lg:hidden">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm text-white"
              style="background: #FF5C5C;">FT</div>
            <span style="font-family: 'Syne', sans-serif; font-weight: 700; font-size: 1rem; color: #111111;">FinanceTracker</span>
          </div>

          <div class="mb-7">
            <h2 style="font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.875rem; color: #111111; letter-spacing: -0.025em; margin-bottom: 6px;">
              Create account
            </h2>
            <p style="font-size: 0.9375rem; color: #999999;">Free forever. No credit card needed.</p>
          </div>

          <!-- Error banner -->
          @if (errorMessage()) {
            <div class="flex items-center gap-3 rounded-xl px-4 py-3 mb-5 text-sm"
              style="background: #FFF1F0; border: 1px solid rgba(255,92,92,0.3); color: #DC2626;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="flex-shrink-0">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <span>{{ errorMessage() }}</span>
            </div>
          }

          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-4">

            <div>
              <label class="label" for="name">Full name</label>
              <input
                id="name" type="text" formControlName="name"
                class="input" [class.input-error]="nameError()"
                placeholder="Rahul Sharma" autocomplete="name"
              />
              @if (nameError()) { <span class="error-text">{{ nameError() }}</span> }
            </div>

            <div>
              <label class="label" for="email">Email address</label>
              <input
                id="email" type="email" formControlName="email"
                class="input" [class.input-error]="emailError()"
                placeholder="you@example.com" autocomplete="email"
              />
              @if (emailError()) { <span class="error-text">{{ emailError() }}</span> }
            </div>

            <div>
              <label class="label" for="password">Password</label>
              <div class="relative">
                <input
                  id="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  class="input pr-11" [class.input-error]="passwordError()"
                  placeholder="Min. 8 chars, 1 uppercase, 1 number"
                  autocomplete="new-password"
                />
                <button type="button"
                  class="absolute right-3 top-1/2 -translate-y-1/2"
                  style="color: #BBBBBB;"
                  (click)="toggleShowPassword()">
                  @if (showPassword()) {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  } @else {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  }
                </button>
              </div>
              @if (passwordError()) { <span class="error-text">{{ passwordError() }}</span> }

              <!-- Strength hints -->
              @if (form.controls.password.value && form.controls.password.dirty) {
                <div class="flex gap-4 text-xs mt-2">
                  <span [style.color]="pwHasLength() ? '#16A34A' : '#BBBBBB'" style="font-weight:600;">✓ 8+ chars</span>
                  <span [style.color]="pwHasUpper()  ? '#16A34A' : '#BBBBBB'" style="font-weight:600;">✓ Uppercase</span>
                  <span [style.color]="pwHasNumber() ? '#16A34A' : '#BBBBBB'" style="font-weight:600;">✓ Number</span>
                </div>
              }
            </div>

            <div>
              <label class="label" for="confirmPassword">Confirm password</label>
              <input
                id="confirmPassword"
                [type]="showPassword() ? 'text' : 'password'"
                formControlName="confirmPassword"
                class="input" [class.input-error]="confirmPasswordError()"
                placeholder="Repeat your password"
                autocomplete="new-password"
              />
              @if (confirmPasswordError()) { <span class="error-text">{{ confirmPasswordError() }}</span> }
            </div>

            <button
              type="submit"
              [disabled]="isLoading() || form.invalid"
              class="btn btn-primary btn-lg w-full"
              style="margin-top: 4px; border-radius: 0.75rem;"
            >
              @if (isLoading()) {
                <span style="width:17px; height:17px; border:2.5px solid rgba(255,255,255,0.35); border-top-color:#fff; border-radius:9999px; animation:spin 0.7s linear infinite; display:inline-block; flex-shrink:0;"></span>
                Creating account...
              } @else {
                Create Free Account
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                </svg>
              }
            </button>
          </form>

          <!-- Divider -->
          <div style="display:flex; align-items:center; gap:12px; margin:24px 0;">
            <div style="flex:1; height:1px; background:rgba(0,0,0,0.07);"></div>
            <span style="font-size:0.8125rem; color:#BBBBBB; white-space:nowrap;">Already have an account?</span>
            <div style="flex:1; height:1px; background:rgba(0,0,0,0.07);"></div>
          </div>

          <a routerLink="/auth/login"
            class="btn btn-secondary w-full"
            style="font-size: 0.9375rem; font-weight: 600; border-radius: 0.75rem;">
            Sign in instead
          </a>
        </div>
      </div>
    </div>
  `,
})
export class RegisterComponent {
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  readonly isLoading    = signal(false);
  readonly errorMessage = signal('');
  readonly showPassword = signal(false);

  readonly form = this.fb.group({
    name:            ['', [Validators.required, Validators.minLength(2)]],
    email:           ['', [Validators.required, Validators.email]],
    password:        ['', [Validators.required, Validators.minLength(8), Validators.pattern(/[A-Z]/), Validators.pattern(/[0-9]/)]],
    confirmPassword: ['', Validators.required],
  }, { validators: passwordMatchValidator });

  readonly stats = [
    { value: '10K+', label: 'Users' },
    { value: '₹80Cr', label: 'Tracked' },
    { value: '4.8★', label: 'Rating' },
  ];

  readonly features = [
    'Smart expense categorization',
    'Budget alerts & goal tracking',
    'AI-powered spending insights',
  ];

  readonly avatars = [
    { letter: 'R', bg: 'rgba(255,255,255,0.9)' },
    { letter: 'P', bg: 'rgba(255,255,255,0.8)' },
    { letter: 'A', bg: 'rgba(255,255,255,0.75)' },
    { letter: 'S', bg: 'rgba(255,255,255,0.65)' },
  ];

  nameError(): string {
    const c = this.form.controls.name;
    if (!c.touched) return '';
    if (c.hasError('required'))  return 'Name is required';
    if (c.hasError('minlength')) return 'Name must be at least 2 characters';
    return '';
  }

  emailError(): string {
    const c = this.form.controls.email;
    if (!c.touched) return '';
    if (c.hasError('required')) return 'Email is required';
    if (c.hasError('email'))    return 'Enter a valid email address';
    return '';
  }

  passwordError(): string {
    const c = this.form.controls.password;
    if (!c.touched) return '';
    if (c.hasError('required'))  return 'Password is required';
    if (c.hasError('minlength')) return 'Password must be at least 8 characters';
    if (c.hasError('pattern')) {
      const v = c.value ?? '';
      if (!/[A-Z]/.test(v)) return 'Password must contain at least one uppercase letter';
      if (!/[0-9]/.test(v)) return 'Password must contain at least one number';
    }
    return '';
  }

  confirmPasswordError(): string {
    const c = this.form.controls.confirmPassword;
    if (!c.touched) return '';
    if (c.hasError('required'))              return 'Please confirm your password';
    if (this.form.hasError('passwordMismatch')) return 'Passwords do not match';
    return '';
  }

  toggleShowPassword(): void { this.showPassword.update(v => !v); }

  pwHasLength(): boolean  { return (this.form.controls.password.value?.length ?? 0) >= 8; }
  pwHasUpper(): boolean   { return /[A-Z]/.test(this.form.controls.password.value ?? ''); }
  pwHasNumber(): boolean  { return /[0-9]/.test(this.form.controls.password.value ?? ''); }

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.isLoading.set(true);
    this.errorMessage.set('');
    const { name, email, password } = this.form.getRawValue();
    this.authService.register({ name: name!, email: email!, password: password! }).subscribe({
      next: () => {
        this.toast.success('Account created! Welcome to FinanceTracker!');
        void this.router.navigate(['/dashboard']);
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(err.error?.error?.message ?? 'Registration failed. Please try again.');
        this.isLoading.set(false);
      },
    });
  }
}

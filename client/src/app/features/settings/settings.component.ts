import { Component, inject, signal, computed, OnInit, ViewChild, ElementRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators, AbstractControl } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { StorageService } from '../../core/services/storage.service';
import { ThemeService } from '../../core/services/theme.service';
import { StorageModeService, StorageMode } from '../../core/services/storage-mode.service';
import { LocalDbService } from '../../core/services/local-db.service';
import { StorageSyncService } from '../../core/services/storage-sync.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ConfirmDialogConfig } from '../../shared/types/index';
import { environment } from '../../../environments/environment';
import { localIsoDate } from '../../shared/utils/date.utils';

// ── Built-in premium avatars ───────────────────────────────────────────────
export const BUILTIN_AVATARS = [
  { id: 'av_warrior',    emoji: '🦸',  name: 'Warrior',    ring: 'linear-gradient(135deg,#FF5C5C,#FF3B30)' },
  { id: 'av_sage',       emoji: '🧙',  name: 'Sage',       ring: 'linear-gradient(135deg,#8b5cf6,#6d28d9)' },
  { id: 'av_fox',        emoji: '🦊',  name: 'Fox',        ring: 'linear-gradient(135deg,#f59e0b,#d97706)' },
  { id: 'av_panda',      emoji: '🐼',  name: 'Panda',      ring: 'linear-gradient(135deg,#10b981,#047857)' },
  { id: 'av_astronaut',  emoji: '👨‍🚀', name: 'Astronaut', ring: 'linear-gradient(135deg,#0ea5e9,#0369a1)' },
  { id: 'av_ninja',      emoji: '🥷',  name: 'Ninja',      ring: 'linear-gradient(135deg,#1f2937,#374151)' },
  { id: 'av_robot',      emoji: '🤖',  name: 'Robot',      ring: 'linear-gradient(135deg,#6366f1,#4f46e5)' },
  { id: 'av_unicorn',    emoji: '🦄',  name: 'Unicorn',    ring: 'linear-gradient(135deg,#ec4899,#be185d)' },
  { id: 'av_dragon',     emoji: '🐉',  name: 'Dragon',     ring: 'linear-gradient(135deg,#ef4444,#991b1b)' },
  { id: 'av_crystal',    emoji: '💎',  name: 'Crystal',    ring: 'linear-gradient(135deg,#06b6d4,#0e7490)' },
  { id: 'av_phoenix',    emoji: '🔥',  name: 'Phoenix',    ring: 'linear-gradient(135deg,#f97316,#c2410c)' },
  { id: 'av_alien',      emoji: '👽',  name: 'Alien',      ring: 'linear-gradient(135deg,#4ade80,#16a34a)' },
] as const;

function passwordMatchValidator(control: AbstractControl): Record<string, boolean> | null {
  const newPwd = control.get('newPassword')?.value as string;
  const confirmPwd = control.get('confirmPassword')?.value as string;
  if (newPwd && confirmPwd && newPwd !== confirmPwd) {
    return { passwordMismatch: true };
  }
  return null;
}

const CURRENCIES = [
  { value: 'INR', label: '₹ Indian Rupee' },
  { value: 'USD', label: '$ US Dollar' },
  { value: 'EUR', label: '€ Euro' },
  { value: 'GBP', label: '£ British Pound' },
  { value: 'JPY', label: '¥ Japanese Yen' },
  { value: 'AUD', label: 'A$ Australian Dollar' },
  { value: 'CAD', label: 'C$ Canadian Dollar' },
  { value: 'SGD', label: 'S$ Singapore Dollar' },
];

const TIMEZONES = [
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
  'Asia/Singapore',
  'Australia/Sydney',
  'Pacific/Auckland',
];

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [ReactiveFormsModule, ConfirmDialogComponent],
  template: `
    <div class="max-w-2xl mx-auto ft-page stagger">

      <!-- ── Page header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color:#FF5C5C;">Account</span>
          <h1 class="ft-page-title">Settings</h1>
          <p style="font-size:0.875rem;color:var(--color-text-muted);margin-top:0.25rem;">Manage your profile, security, and preferences</p>
        </div>
      </div>

      <!-- ── Tabs ── -->
      <div class="flex gap-1 p-1 rounded-2xl" style="background: var(--color-bg-secondary); border: 1px solid var(--color-border);">
        @for (tab of tabs; track tab.id) {
          <button
            class="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-sm font-semibold transition-all duration-200"
            [style.background]="activeTab() === tab.id ? 'var(--color-surface)' : 'transparent'"
            [style.color]="activeTab() === tab.id ? 'var(--color-text-primary)' : 'var(--color-text-muted)'"
            [style.boxShadow]="activeTab() === tab.id ? 'var(--shadow-sm)' : 'none'"
            (click)="onTabClick(tab.id)"
          >
            <span>{{ tab.icon }}</span>
            <span class="hidden sm:inline">{{ tab.label }}</span>
          </button>
        }
      </div>

      <!-- ── Profile Tab ── -->
      @if (activeTab() === 'profile') {
        <div class="ft-card">
          <div class="ft-section-head" style="border-bottom:1px solid var(--color-border);padding-bottom:1.25rem;margin-bottom:1.5rem;">
            <div>
              <div class="ft-section-title">Profile Information</div>
              <div class="ft-section-sub">Update your name and preferences</div>
            </div>
          </div>

          <!-- Hidden file input -->
          <input #avatarFileInput type="file" accept="image/jpeg,image/png,image/webp,image/gif"
            class="hidden" (change)="onAvatarFileChange($event)" />

          <form [formGroup]="profileForm" (ngSubmit)="saveProfile()" class="space-y-5">

            <!-- ── Premium Avatar Identity Section ── -->
            <div class="rounded-2xl p-5" style="background: var(--color-bg-secondary);">
              <div class="flex items-start gap-5">

                <!-- Avatar with gradient ring + status badge -->
                <div class="relative flex-shrink-0">
                  <!-- Gradient ring -->
                  <div class="av-ring" [style.background]="avatarRing()"
                    style="width:76px;height:76px;border-radius:50%;padding:3px;box-shadow:0 0 0 1px rgba(255,255,255,0.1),0 6px 24px rgba(0,0,0,0.2);">
                    <div style="width:100%;height:100%;border-radius:50%;overflow:hidden;background:var(--color-surface);display:flex;align-items:center;justify-content:center;">
                      @if (resolvedAvatarUrl()) {
                        <img [src]="resolvedAvatarUrl()!" alt="avatar" style="width:100%;height:100%;object-fit:cover;" />
                      } @else if (activeBuiltinAvatar()) {
                        <span style="font-size:2.2rem;line-height:1;">{{ activeBuiltinAvatar()!.emoji }}</span>
                      } @else {
                        <span style="font-size:1.5rem;font-weight:800;color:#fff;" [style.background]="avatarGradient()"
                          class="w-full h-full flex items-center justify-center">
                          {{ userInitial() }}
                        </span>
                      }
                    </div>
                  </div>
                  <!-- Animated online status dot -->
                  <span class="av-status-dot" title="Online"></span>
                  <!-- Upload overlay on hover -->
                  <div class="av-upload-overlay" (click)="avatarFileInput.click()">
                    @if (isUploadingAvatar()) {
                      <span class="w-5 h-5 border-2 rounded-full" style="border-color:rgba(255,255,255,0.4);border-top-color:#fff;animation:spin 0.8s linear infinite;"></span>
                    } @else {
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/>
                        <circle cx="12" cy="13" r="4"/>
                      </svg>
                    }
                  </div>
                </div>

                <!-- User info + action buttons -->
                <div class="flex-1 min-w-0">
                  <div style="font-size:1rem;font-weight:700;color:var(--color-text-primary);">{{ auth.currentUser()?.name }}</div>
                  <div style="font-size:0.8125rem;color:var(--color-text-muted);margin-top:2px;">{{ auth.currentUser()?.email }}</div>

                  <!-- Status badge -->
                  <div class="flex items-center gap-1.5 mt-2">
                    <span class="av-online-badge">
                      <span class="av-online-pulse"></span>
                      Active
                    </span>
                    @if (activeBuiltinAvatar()) {
                      <span class="av-type-badge">{{ activeBuiltinAvatar()!.name }}</span>
                    }
                  </div>

                  <div class="flex flex-wrap items-center gap-2 mt-3">
                    <button type="button"
                      class="av-action-btn av-action-btn--primary"
                      (click)="showAvatarPicker.set(true)">
                      ✨ Choose Avatar
                    </button>
                    <button type="button"
                      class="av-action-btn"
                      [disabled]="isUploadingAvatar()"
                      (click)="avatarFileInput.click()">
                      📷 Upload Photo
                    </button>
                    @if (resolvedAvatarUrl() || selectedBuiltinId()) {
                      <button type="button"
                        class="av-action-btn av-action-btn--danger"
                        [disabled]="isUploadingAvatar()"
                        (click)="removeAvatar()">
                        Remove
                      </button>
                    }
                  </div>
                </div>
              </div>

              <!-- Avatar Picker Panel -->
              @if (showAvatarPicker()) {
                <div class="mt-4 pt-4" style="border-top:1px solid var(--color-border);">
                  <div class="flex items-center justify-between mb-3">
                    <p class="text-xs font-700 uppercase tracking-wider" style="color:var(--color-text-muted);letter-spacing:0.08em;font-weight:700;">Choose Your Avatar</p>
                    <button type="button" (click)="showAvatarPicker.set(false)"
                      style="background:none;border:none;cursor:pointer;color:var(--color-text-muted);font-size:1.1rem;padding:2px;">✕</button>
                  </div>
                  <div class="grid grid-cols-6 gap-2">
                    @for (av of BUILTIN_AVATARS; track av.id) {
                      <button type="button"
                        class="av-picker-item"
                        [class.av-picker-item--selected]="selectedBuiltinId() === av.id"
                        [title]="av.name"
                        (click)="selectBuiltinAvatar(av.id)">
                        <div class="av-picker-ring" [style.background]="av.ring">
                          <div class="av-picker-inner">
                            <span style="font-size:1.5rem;line-height:1;">{{ av.emoji }}</span>
                          </div>
                        </div>
                        <span class="av-picker-name">{{ av.name }}</span>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>

            <style>
              /* ── Avatar Ring ── */
              .av-ring { position: relative; flex-shrink: 0; transition: transform 0.2s ease, box-shadow 0.2s ease; }
              .av-ring:hover { transform: scale(1.04); }

              .av-upload-overlay {
                position: absolute; inset: 0; border-radius: 50%;
                display: flex; align-items: center; justify-content: center;
                background: rgba(0,0,0,0.45); opacity: 0;
                cursor: pointer; transition: opacity 0.2s;
              }
              .av-ring:hover .av-upload-overlay { opacity: 1; }

              /* ── Status dot ── */
              .av-status-dot {
                position: absolute; bottom: 2px; right: 2px;
                width: 14px; height: 14px; border-radius: 50%;
                background: #10b981; border: 2.5px solid var(--color-surface);
                box-shadow: 0 0 6px rgba(16,185,129,0.6);
              }
              .av-status-dot::before {
                content: ''; position: absolute; inset: -2px; border-radius: 50%;
                background: rgba(16,185,129,0.35);
                animation: av-pulse 2s ease-in-out infinite;
              }
              @keyframes av-pulse {
                0%, 100% { transform: scale(1); opacity: 1; }
                50% { transform: scale(1.6); opacity: 0; }
              }

              /* ── Badges ── */
              .av-online-badge {
                display: inline-flex; align-items: center; gap: 5px;
                font-size: 0.6875rem; font-weight: 600; padding: 3px 8px;
                border-radius: 999px; background: rgba(16,185,129,0.12);
                color: #10b981; border: 1px solid rgba(16,185,129,0.2);
                position: relative; overflow: hidden;
              }
              .av-online-pulse {
                width: 7px; height: 7px; border-radius: 50%; background: #10b981;
                box-shadow: 0 0 4px rgba(16,185,129,0.8);
                animation: av-pulse 2s ease-in-out infinite;
              }
              .av-type-badge {
                font-size: 0.6875rem; font-weight: 600; padding: 3px 8px;
                border-radius: 999px; background: rgba(139,92,246,0.1);
                color: #8b5cf6; border: 1px solid rgba(139,92,246,0.2);
              }

              /* ── Action Buttons ── */
              .av-action-btn {
                font-size: 0.75rem; font-weight: 600; padding: 6px 12px;
                border-radius: 8px; border: 1px solid var(--color-border);
                background: var(--color-bg); color: var(--color-text-secondary);
                cursor: pointer; transition: all 0.15s;
              }
              .av-action-btn:hover { border-color: var(--color-border-strong); color: var(--color-text-primary); }
              .av-action-btn:disabled { opacity: 0.45; cursor: not-allowed; }
              .av-action-btn--primary {
                background: linear-gradient(135deg,#FF5C5C,#8b5cf6);
                color: #fff; border-color: transparent;
                box-shadow: 0 4px 12px rgba(255,92,92,0.25);
              }
              .av-action-btn--primary:hover { box-shadow: 0 6px 18px rgba(255,92,92,0.35); transform: translateY(-1px); }
              .av-action-btn--danger { color: #ef4444; border-color: rgba(239,68,68,0.2); background: rgba(239,68,68,0.06); }
              .av-action-btn--danger:hover { background: rgba(239,68,68,0.1); }

              /* ── OTP Verification ── */
              .otp-verified-badge {
                font-size: 0.75rem; font-weight: 700; color: #16A34A;
                background: rgba(22,163,74,0.1); border: 1px solid rgba(22,163,74,0.25);
                padding: 5px 10px; border-radius: 8px; white-space: nowrap; flex-shrink: 0;
              }
              .otp-verify-btn {
                font-size: 0.75rem; font-weight: 700; color: #6366f1;
                background: rgba(99,102,241,0.08); border: 1px solid rgba(99,102,241,0.2);
                padding: 6px 12px; border-radius: 8px; cursor: pointer; flex-shrink: 0;
                display: flex; align-items: center; gap: 5px; transition: background 0.12s;
              }
              .otp-verify-btn:hover { background: rgba(99,102,241,0.14); }
              .otp-verify-btn:disabled { opacity: 0.55; cursor: not-allowed; }
              .otp-input-row {
                display: flex; gap: 8px; margin-top: 8px; align-items: center;
              }
              .otp-input {
                flex: 1; padding: 8px 12px; border-radius: 10px;
                border: 1.5px solid var(--color-border); background: var(--color-bg);
                color: var(--color-text-primary); font-size: 1rem; font-weight: 700;
                letter-spacing: 0.15em; outline: none; font-family: 'JetBrains Mono', monospace;
                max-width: 140px;
              }
              .otp-input:focus { border-color: #6366f1; }
              .otp-submit-btn {
                padding: 8px 16px; border-radius: 10px; border: none; cursor: pointer;
                background: linear-gradient(135deg, #6366f1, #8b5cf6);
                color: #fff; font-size: 0.8125rem; font-weight: 700; transition: opacity 0.12s;
              }
              .otp-submit-btn:hover { opacity: 0.9; }
              .otp-error { font-size: 0.75rem; color: #ef4444; margin-top: 4px; display: block; }
              .otp-country-code {
                font-size: 0.875rem; font-weight: 600; color: var(--color-text-muted);
                padding: 0 10px 0 0; border-right: 1px solid var(--color-border); flex-shrink: 0;
              }
              .otp-spinner {
                display: inline-block; width: 10px; height: 10px;
                border: 2px solid rgba(99,102,241,0.3); border-top-color: #6366f1;
                border-radius: 50%; animation: spin 0.7s linear infinite;
              }

              /* ── Avatar Picker Grid ── */
              .av-picker-item {
                display: flex; flex-direction: column; align-items: center; gap: 4px;
                background: none; border: none; cursor: pointer; border-radius: 10px;
                padding: 6px; transition: background 0.15s;
              }
              .av-picker-item:hover { background: rgba(255,92,92,0.06); }
              .av-picker-item--selected { background: rgba(255,92,92,0.1); }

              .av-picker-ring {
                width: 44px; height: 44px; border-radius: 50%; padding: 2.5px;
                box-shadow: 0 2px 8px rgba(0,0,0,0.15);
                transition: transform 0.15s, box-shadow 0.15s;
              }
              .av-picker-item:hover .av-picker-ring { transform: scale(1.08); box-shadow: 0 4px 14px rgba(0,0,0,0.2); }
              .av-picker-item--selected .av-picker-ring { outline: 2.5px solid #FF5C5C; outline-offset: 2px; }

              .av-picker-inner {
                width: 100%; height: 100%; border-radius: 50%;
                background: var(--color-surface); display: flex;
                align-items: center; justify-content: center;
              }
              .av-picker-name {
                font-size: 0.5625rem; font-weight: 600; color: var(--color-text-muted);
                white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 52px;
              }
            </style>

            <div class="ft-field">
              <label class="ft-label">Full Name</label>
              <input type="text" formControlName="name" class="ft-input" placeholder="Your name" />
              @if (profileForm.controls.name.touched && profileForm.controls.name.invalid) {
                <span class="error-text">Name is required</span>
              }
            </div>

            <div class="ft-field">
              <label class="ft-label">Email Address</label>
              <div class="flex items-center gap-2">
                <input type="email" class="ft-input flex-1" [value]="auth.currentUser()?.email ?? ''" readonly
                  style="opacity: 0.6; cursor: not-allowed;" />
                @if (emailVerified()) {
                  <span class="otp-verified-badge">✓ Verified</span>
                } @else {
                  <button type="button" class="otp-verify-btn" (click)="sendEmailOtp()"
                    [disabled]="emailOtpStep() === 'sending' || emailOtpStep() === 'verify'">
                    @if (emailOtpStep() === 'sending') { <span class="otp-spinner"></span> } Verify
                  </button>
                }
              </div>
              @if (emailOtpStep() === 'verify') {
                <div class="otp-input-row">
                  <input type="text" inputmode="numeric" maxlength="6" class="otp-input"
                    placeholder="6-digit code"
                    [value]="emailOtpValue()"
                    (input)="emailOtpValue.set($any($event.target).value)" />
                  <button type="button" class="otp-submit-btn" (click)="verifyEmailOtp()">Submit</button>
                </div>
                @if (emailOtpError()) {
                  <span class="otp-error">{{ emailOtpError() }}</span>
                }
              }
            </div>

            <!-- Mobile Number + OTP -->
            <div class="ft-field">
              <label class="ft-label">Mobile Number</label>
              <div class="flex items-center gap-2">
                <span class="otp-country-code">+91</span>
                <input type="tel" class="ft-input flex-1" placeholder="10-digit mobile number"
                  [value]="mobileNumber"
                  (input)="mobileNumber = $any($event.target).value"
                  maxlength="10" [disabled]="mobileVerified()" />
                @if (mobileVerified()) {
                  <span class="otp-verified-badge">✓ Verified</span>
                } @else {
                  <button type="button" class="otp-verify-btn" (click)="sendMobileOtp()"
                    [disabled]="mobileOtpStep() === 'sending' || mobileOtpStep() === 'verify'">
                    @if (mobileOtpStep() === 'sending') { <span class="otp-spinner"></span> } Verify
                  </button>
                }
              </div>
              @if (mobileOtpStep() === 'verify') {
                <div class="otp-input-row">
                  <input type="text" inputmode="numeric" maxlength="6" class="otp-input"
                    placeholder="6-digit OTP"
                    [value]="mobileOtpValue()"
                    (input)="mobileOtpValue.set($any($event.target).value)" />
                  <button type="button" class="otp-submit-btn" (click)="verifyMobileOtp()">Submit</button>
                </div>
                @if (mobileOtpError()) {
                  <span class="otp-error">{{ mobileOtpError() }}</span>
                }
              }
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div class="ft-field">
                <label class="ft-label">Currency</label>
                <select formControlName="currency" class="ft-input">
                  @for (curr of currencies; track curr.value) {
                    <option [value]="curr.value">{{ curr.label }}</option>
                  }
                </select>
              </div>
              <div class="ft-field">
                <label class="ft-label">Timezone</label>
                <select formControlName="timezone" class="ft-input">
                  @for (tz of timezones; track tz) {
                    <option [value]="tz">{{ tz }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="flex justify-end pt-1">
              <button type="submit" class="btn btn-primary" style="background: #FF5C5C; box-shadow: 0 4px 14px rgba(255,92,92,0.3);"
                [disabled]="isSavingProfile() || profileForm.invalid">
                @if (isSavingProfile()) {
                  <span style="width:16px; height:16px; border:2px solid rgba(255,255,255,0.35); border-top-color:#fff; border-radius:9999px; animation:spin 0.7s linear infinite; display:inline-block;"></span>
                  Saving…
                } @else {
                  Save Profile
                }
              </button>
            </div>
          </form>
        </div>
      }

      <!-- ── Security Tab ── -->
      @if (activeTab() === 'security') {
        <div class="ft-card">
          <div class="ft-section-head" style="border-bottom:1px solid var(--color-border);padding-bottom:1.25rem;margin-bottom:1.5rem;">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center" style="background: rgba(99,102,241,0.1);">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/>
                </svg>
              </div>
              <div>
                <div class="ft-section-title">Change Password</div>
                <div class="ft-section-sub">Keep your account secure</div>
              </div>
            </div>
          </div>

          <form [formGroup]="passwordForm" (ngSubmit)="changePassword()" class="space-y-4">
            <div class="ft-field">
              <label class="ft-label">Current Password</label>
              <input type="password" formControlName="currentPassword" class="ft-input" placeholder="••••••••"
                [class.input-error]="passwordForm.controls.currentPassword.touched && passwordForm.controls.currentPassword.invalid" />
              @if (passwordForm.controls.currentPassword.touched && passwordForm.controls.currentPassword.invalid) {
                <span class="error-text">Current password is required</span>
              }
            </div>

            <div class="ft-field">
              <label class="ft-label">New Password</label>
              <input type="password" formControlName="newPassword" class="ft-input" placeholder="Min. 8 characters"
                [class.input-error]="passwordForm.controls.newPassword.touched && passwordForm.controls.newPassword.invalid" />
              @if (passwordForm.controls.newPassword.touched && passwordForm.controls.newPassword.hasError('minlength')) {
                <span class="error-text">Password must be at least 8 characters</span>
              }
            </div>

            <div class="ft-field">
              <label class="ft-label">Confirm New Password</label>
              <input type="password" formControlName="confirmPassword" class="ft-input" placeholder="Repeat new password"
                [class.input-error]="passwordForm.controls.confirmPassword.touched && passwordForm.hasError('passwordMismatch')" />
              @if (passwordForm.controls.confirmPassword.touched && passwordForm.hasError('passwordMismatch')) {
                <span class="error-text">Passwords do not match</span>
              }
            </div>

            <div class="flex justify-end pt-1">
              <button type="submit" class="btn btn-primary" style="background: #6366F1; box-shadow: 0 4px 14px rgba(99,102,241,0.3);"
                [disabled]="isSavingPassword() || passwordForm.invalid">
                @if (isSavingPassword()) {
                  <span style="width:16px; height:16px; border:2px solid rgba(255,255,255,0.35); border-top-color:#fff; border-radius:9999px; animation:spin 0.7s linear infinite; display:inline-block;"></span>
                  Updating…
                } @else {
                  Update Password
                }
              </button>
            </div>
          </form>
        </div>
      }

      <!-- ── Preferences Tab ── -->
      @if (activeTab() === 'preferences') {
        <div class="space-y-4">

          <!-- Appearance -->
          <div class="ft-card">
            <div class="ft-section-head" style="margin-bottom:1rem;"><div><div class="ft-section-title">Appearance</div></div></div>

            <div class="flex items-center justify-between p-4 rounded-2xl" style="background: var(--color-bg-secondary);">
              <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl flex items-center justify-center" style="background: var(--color-surface); box-shadow: var(--shadow-sm);">
                  @if (themeService.isDark()) {
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/>
                    </svg>
                  } @else {
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
                      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                      <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
                      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                    </svg>
                  }
                </div>
                <div>
                  <div style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);">Dark Mode</div>
                  <div style="font-size: 0.75rem; color: var(--color-text-muted);">Switch between light and dark theme</div>
                </div>
              </div>
              <!-- Toggle button -->
              <button
                class="relative flex-shrink-0 rounded-full transition-all duration-300"
                style="width: 40px; height: 22px;"
                [style.background]="themeService.isDark() ? '#FF5C5C' : 'var(--color-border-strong)'"
                [style.boxShadow]="themeService.isDark() ? '0 0 0 3px rgba(255,92,92,0.2)' : 'none'"
                (click)="themeService.toggle()"
                role="switch"
                [attr.aria-checked]="themeService.isDark()"
              >
                <span
                  class="absolute rounded-full bg-white transition-transform duration-300"
                  style="top: 3px; width: 16px; height: 16px; box-shadow: 0 1px 4px rgba(0,0,0,0.3);"
                  [style.transform]="themeService.isDark() ? 'translateX(21px)' : 'translateX(3px)'"
                ></span>
              </button>
            </div>
          </div>

          <!-- Notifications -->
          <div class="ft-card">
            <div class="ft-section-head" style="margin-bottom:1rem;"><div><div class="ft-section-title">Email Notifications</div></div></div>

            <div class="space-y-1">
              @for (pref of notificationPrefs; track pref.key) {
                <div class="flex items-center justify-between py-3 px-1"
                  [style.borderBottom]="$last ? 'none' : '1px solid var(--color-border)'">
                  <div class="min-w-0">
                    <div style="font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary);">{{ pref.label }}</div>
                    <div style="font-size: 0.75rem; color: var(--color-text-muted); margin-top: 1px;">{{ pref.description }}</div>
                  </div>
                  <button
                    class="relative flex-shrink-0 ml-4 rounded-full transition-all duration-300"
                    style="width: 40px; height: 22px;"
                    [style.background]="notificationSettings[pref.key] ? '#FF5C5C' : 'var(--color-border-strong)'"
                    [style.boxShadow]="notificationSettings[pref.key] ? '0 0 0 3px rgba(255,92,92,0.2)' : 'none'"
                    (click)="toggleNotification(pref.key)"
                    role="switch"
                    [attr.aria-checked]="notificationSettings[pref.key]"
                  >
                    <span
                      class="absolute rounded-full bg-white transition-transform duration-300"
                      style="top: 3px; width: 16px; height: 16px; box-shadow: 0 1px 4px rgba(0,0,0,0.3);"
                      [style.transform]="notificationSettings[pref.key] ? 'translateX(21px)' : 'translateX(3px)'"
                    ></span>
                  </button>
                </div>
              }
            </div>
          </div>

        </div>
      }

      <!-- ── Data Tab ── -->
      @if (activeTab() === 'data') {
        <div class="space-y-4">

          <!-- Storage Mode -->
          <div class="ft-card">
            <div class="ft-section-head" style="margin-bottom:1rem;">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center" style="background: rgba(139,92,246,0.1);">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
                    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
                  </svg>
                </div>
                <div>
                  <div class="ft-section-title">Storage Mode</div>
                  <div class="ft-section-sub">{{ storageSvc.modeDescription() }}</div>
                </div>
              </div>
            </div>

            <!-- Mode Selector Cards -->
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;">
              @for (opt of storageModeOptions; track opt.value) {
                <button
                  (click)="setStorageMode(opt.value)"
                  style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 10px;border-radius:12px;border:2px solid;cursor:pointer;transition:all 0.15s;"
                  [style.borderColor]="storageSvc.mode() === opt.value ? opt.color : 'var(--color-border)'"
                  [style.background]="storageSvc.mode() === opt.value ? opt.color + '15' : 'var(--color-bg)'"
                  [style.color]="storageSvc.mode() === opt.value ? opt.color : 'var(--color-text-secondary)'">
                  <span style="font-size:1.5rem;">{{ opt.icon }}</span>
                  <span style="font-size:0.8125rem;font-weight:600;">{{ opt.label }}</span>
                  @if (storageSvc.mode() === opt.value) {
                    <span style="font-size:0.625rem;font-weight:700;text-transform:uppercase;letter-spacing:0.07em;">Active</span>
                  }
                </button>
              }
            </div>

            <!-- Low-storage warning -->
            @if (syncSvc.storageWarning()) {
              <div style="margin-bottom:12px;padding:12px;border-radius:10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.3);display:flex;align-items:flex-start;gap:10px;">
                <span style="font-size:1.1rem;flex-shrink:0;">⚠️</span>
                <div>
                  <div style="font-size:0.8125rem;font-weight:600;color:#f59e0b;margin-bottom:2px;">Low Storage Warning</div>
                  <div style="font-size:0.75rem;color:var(--color-text-secondary);line-height:1.5;">{{ syncSvc.storageWarning() }}</div>
                </div>
              </div>
            }

            <!-- Storage usage bar -->
            @if (syncSvc.storageInfo()) {
              <div style="margin-bottom:12px;padding:12px;border-radius:10px;background:var(--color-bg-secondary);border:1px solid var(--color-border);">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
                  <span style="font-size:0.75rem;font-weight:600;color:var(--color-text-muted);text-transform:uppercase;letter-spacing:0.06em;">Local Storage</span>
                  <span style="font-size:0.75rem;color:var(--color-text-muted);">
                    {{ syncSvc.formatBytes(syncSvc.storageInfo()!.used) }} / {{ syncSvc.formatBytes(syncSvc.storageInfo()!.quota) }}
                    &nbsp;·&nbsp;{{ syncSvc.formatBytes(syncSvc.storageInfo()!.available) }} free
                  </span>
                </div>
                <div style="height:6px;border-radius:999px;background:var(--color-border);overflow:hidden;">
                  <div style="height:100%;border-radius:999px;transition:width 0.3s ease;"
                    [style.width]="syncSvc.storageInfo()!.percentUsed + '%'"
                    [style.background]="syncSvc.storageInfo()!.percentUsed > 90 ? '#ef4444' : syncSvc.storageInfo()!.percentUsed > 70 ? '#f59e0b' : '#10b981'">
                  </div>
                </div>
              </div>
            }

            <!-- Sync Progress -->
            @if (syncSvc.isSyncing()) {
              <div style="margin-bottom:12px;padding:12px;border-radius:10px;background:var(--color-bg-secondary);border:1px solid var(--color-border);">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
                  <span style="font-size:0.8rem;font-weight:600;color:var(--color-text-secondary);">{{ syncSvc.syncStatus() }}</span>
                  <span style="font-size:0.75rem;color:var(--color-text-muted);">{{ syncSvc.progress() }}%</span>
                </div>
                <div style="height:4px;border-radius:999px;background:var(--color-border);overflow:hidden;">
                  <div style="height:100%;border-radius:999px;background:#8b5cf6;transition:width 0.3s ease;"
                    [style.width]="syncSvc.progress() + '%'"></div>
                </div>
              </div>
            }

            <!-- Sync Queue Status -->
            @if (storageSvc.mode() !== 'server') {
              <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:var(--color-bg-secondary);border:1px solid var(--color-border);">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span style="font-size:0.8rem;font-weight:600;color:var(--color-text-secondary);">
                    @if (storageSvc.pendingCount() > 0) {
                      {{ storageSvc.pendingCount() }} item{{ storageSvc.pendingCount() !== 1 ? 's' : '' }} pending sync
                    } @else {
                      All synced
                    }
                  </span>
                  <span style="font-size:0.75rem;color:var(--color-text-muted);">Last sync: {{ storageSvc.formatLastSync() }}</span>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  @if (storageSvc.pendingCount() > 0) {
                    <button class="btn btn-secondary" style="padding:5px 12px;font-size:0.75rem;" (click)="clearSyncQueue()">
                      Clear Queue
                    </button>
                  }
                  <button class="btn btn-secondary" style="padding:5px 12px;font-size:0.75rem;" (click)="checkStorage()">
                    Check Storage
                  </button>
                  <button class="btn btn-secondary" style="padding:5px 12px;font-size:0.75rem;" (click)="manualSync()">
                    Sync Now
                  </button>
                  <button class="btn btn-secondary" style="padding:5px 12px;font-size:0.75rem;" (click)="clearLocalDb()">
                    Clear Cache
                  </button>
                </div>
              </div>
            }

            <!-- Failed changes (dead-letter) -->
            @if (storageSvc.failedCount() > 0) {
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(220,38,38,0.08);border:1px solid rgba(220,38,38,0.3);">
                <span style="font-size:0.8rem;font-weight:600;color:#dc2626;">
                  {{ storageSvc.failedCount() }} change{{ storageSvc.failedCount() !== 1 ? 's' : '' }} couldn't sync to the server
                </span>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button class="btn btn-secondary" style="padding:5px 12px;font-size:0.75rem;" (click)="retryFailedSync()">
                    Retry
                  </button>
                  <button class="btn btn-secondary" style="padding:5px 12px;font-size:0.75rem;" (click)="discardFailedSync()">
                    Discard
                  </button>
                </div>
              </div>
            }
          </div>

          <!-- Export -->
          <div class="ft-card">
            <div class="ft-section-head" style="margin-bottom:1rem;">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center" style="background: rgba(22,163,74,0.1);">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16A34A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                </div>
                <div>
                  <div class="ft-section-title">Export Your Data</div>
                  <div class="ft-section-sub">Download all your financial data in CSV format</div>
                </div>
              </div>
            </div>
            <button class="btn btn-secondary flex items-center gap-2" (click)="exportAllData()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Export All Data
            </button>
          </div>

          <!-- Danger Zone -->
          <div class="ft-card" style="border-color:rgba(239,68,68,0.25);">
            <div class="ft-section-head" style="margin-bottom:1rem;">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl flex items-center justify-center" style="background: rgba(239,68,68,0.1);">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#DC2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                </div>
                <div>
                  <div class="ft-section-title" style="color:#DC2626;">Danger Zone</div>
                  <div class="ft-section-sub">Irreversible and destructive actions</div>
                </div>
              </div>
            </div>
            <p style="font-size: 0.875rem; color: var(--color-text-secondary); margin-bottom: 1rem; line-height: 1.6;">
              Once you delete your account, all your data will be permanently removed. This action cannot be undone.
            </p>
            <button
              class="btn flex items-center gap-2 font-semibold"
              style="background: rgba(239,68,68,0.08); color: #DC2626; border: 1px solid rgba(239,68,68,0.25);"
              onmouseenter="this.style.background='rgba(239,68,68,0.15)'"
              onmouseleave="this.style.background='rgba(239,68,68,0.08)'"
              (click)="confirmDeleteAccount()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/>
                <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
              </svg>
              Delete Account Permanently
            </button>
          </div>

        </div>
      }
    </div>

    @if (showDeleteConfirm()) {
      <app-confirm-dialog
        [config]="deleteAccountConfig"
        (confirmed)="deleteAccount()"
        (cancelled)="showDeleteConfirm.set(false)"
      />
    }
  `,
})
export class SettingsComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly themeService = inject(ThemeService);
  private readonly toast = inject(ToastService);
  private readonly storage = inject(StorageService);
  private readonly fb = inject(FormBuilder);
  readonly storageSvc  = inject(StorageModeService);
  readonly syncSvc     = inject(StorageSyncService);
  private readonly localDb = inject(LocalDbService);

  @ViewChild('avatarFileInput') avatarFileInputRef?: ElementRef<HTMLInputElement>;

  readonly activeTab = signal<'profile' | 'security' | 'preferences' | 'data'>('profile');
  readonly isSavingProfile = signal(false);
  readonly isSavingPassword = signal(false);
  readonly isUploadingAvatar = signal(false);
  readonly showDeleteConfirm = signal(false);
  readonly showAvatarPicker = signal(false);

  // Mobile OTP verification
  readonly mobileVerified  = signal(!!localStorage.getItem('ft_mobile_verified'));
  readonly emailVerified   = signal(!!localStorage.getItem('ft_email_verified'));
  readonly mobileOtpStep   = signal<'idle' | 'sending' | 'verify' | 'done'>('idle');
  readonly emailOtpStep    = signal<'idle' | 'sending' | 'verify' | 'done'>('idle');
  readonly mobileOtpValue  = signal('');
  readonly emailOtpValue   = signal('');
  readonly mobileOtpError  = signal('');
  readonly emailOtpError   = signal('');
  mobileNumber = '';
  readonly BUILTIN_AVATARS = BUILTIN_AVATARS;

  readonly selectedBuiltinId = computed(() => {
    const av = this.auth.currentUser()?.avatar ?? '';
    return av.startsWith('builtin:') ? av.slice(8) : null;
  });

  readonly activeBuiltinAvatar = computed(() =>
    BUILTIN_AVATARS.find(a => a.id === this.selectedBuiltinId()) ?? null
  );

  readonly avatarRing = computed(() => {
    const builtin = this.activeBuiltinAvatar();
    if (builtin) return builtin.ring;
    const name = this.auth.currentUser()?.name ?? '';
    const rings = [
      'linear-gradient(135deg,#FF5C5C,#FF3B30)',
      'linear-gradient(135deg,#10b981,#047857)',
      'linear-gradient(135deg,#8b5cf6,#6d28d9)',
      'linear-gradient(135deg,#f59e0b,#d97706)',
      'linear-gradient(135deg,#ec4899,#be185d)',
    ];
    return rings[(name.charCodeAt(0) || 0) % rings.length];
  });

  readonly resolvedAvatarUrl = computed(() =>
    this.auth.resolveAvatarUrl(this.auth.currentUser()?.avatar)
  );

  readonly tabs = [
    { id: 'profile' as const, label: 'Profile', icon: '👤' },
    { id: 'security' as const, label: 'Security', icon: '🔐' },
    { id: 'preferences' as const, label: 'Preferences', icon: '⚙️' },
    { id: 'data' as const, label: 'Data', icon: '📦' },
  ];

  readonly currencies = CURRENCIES;
  readonly timezones = TIMEZONES;

  readonly deleteAccountConfig: ConfirmDialogConfig = {
    title: 'Delete Account',
    message: 'This will permanently delete your account and all associated data. This action CANNOT be undone. Are you absolutely sure?',
    confirmLabel: 'Yes, Delete My Account',
    cancelLabel: 'Cancel',
    isDanger: true,
  };

  notificationSettings: Record<string, boolean> = {
    budgetAlerts: true,
    goalReached: true,
    subscriptionRenewals: true,
    weeklyReport: false,
    monthlySummary: true,
  };

  readonly notificationPrefs = [
    { key: 'budgetAlerts', label: 'Budget Alerts', description: 'Get notified when approaching budget limits' },
    { key: 'goalReached', label: 'Goal Milestones', description: 'Celebrate when you reach savings goals' },
    { key: 'subscriptionRenewals', label: 'Subscription Renewals', description: 'Reminders before subscriptions renew' },
    { key: 'weeklyReport', label: 'Weekly Summary', description: 'Weekly spending overview via email' },
    { key: 'monthlySummary', label: 'Monthly Report', description: 'Monthly financial summary email' },
  ];

  readonly profileForm = this.fb.group({
    name: ['', Validators.required],
    avatar: [''],
    currency: ['INR'],
    timezone: ['Asia/Kolkata'],
  });

  readonly passwordForm = this.fb.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
  }, { validators: passwordMatchValidator });

  ngOnInit(): void {
    const user = this.auth.currentUser();
    if (user) {
      this.profileForm.patchValue({
        name: user.name,
        avatar: user.avatar ?? '',
        currency: user.currency ?? 'INR',
        timezone: user.timezone ?? 'Asia/Kolkata',
      });
    }

    const saved = this.storage.get<Record<string, boolean>>('notificationSettings');
    if (saved) {
      this.notificationSettings = { ...this.notificationSettings, ...saved };
    }
  }

  userInitial(): string {
    return (this.auth.currentUser()?.name ?? 'U')[0].toUpperCase();
  }

  avatarGradient(): string {
    const name = this.auth.currentUser()?.name ?? '';
    const gradients = [
      'linear-gradient(135deg, #FF5C5C, #FF3B30)',
      'linear-gradient(135deg, #10b981, #047857)',
      'linear-gradient(135deg, #8b5cf6, #6d28d9)',
      'linear-gradient(135deg, #f59e0b, #d97706)',
      'linear-gradient(135deg, #ec4899, #be185d)',
    ];
    return gradients[(name.charCodeAt(0) || 0) % gradients.length];
  }

  selectBuiltinAvatar(id: string): void {
    this.isUploadingAvatar.set(true);
    this.auth.updateProfile({ name: this.auth.currentUser()?.name ?? '', avatar: `builtin:${id}` }).subscribe({
      next: () => {
        this.toast.success('Avatar updated!');
        this.showAvatarPicker.set(false);
        this.isUploadingAvatar.set(false);
      },
      error: () => { this.toast.error('Failed to update avatar'); this.isUploadingAvatar.set(false); },
    });
  }

  onAvatarFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { this.toast.error('Image must be under 5 MB'); return; }

    this.isUploadingAvatar.set(true);
    this.auth.uploadAvatar(file).subscribe({
      next: () => { this.toast.success('Avatar updated!'); this.isUploadingAvatar.set(false); },
      error: () => { this.toast.error('Failed to upload avatar'); this.isUploadingAvatar.set(false); },
    });
    input.value = '';
  }

  removeAvatar(): void {
    this.isUploadingAvatar.set(true);
    this.auth.removeAvatar().subscribe({
      next: () => { this.toast.success('Avatar removed'); this.isUploadingAvatar.set(false); },
      error: () => { this.toast.error('Failed to remove avatar'); this.isUploadingAvatar.set(false); },
    });
  }

  saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }

    this.isSavingProfile.set(true);
    const raw = this.profileForm.getRawValue();

    this.auth.updateProfile({
      name: raw.name!,
      avatar: raw.avatar ?? undefined,
      currency: raw.currency!,
      timezone: raw.timezone!,
    }).subscribe({
      next: () => {
        this.toast.success('Profile updated!');
        this.isSavingProfile.set(false);
      },
      error: () => {
        this.toast.error('Failed to update profile');
        this.isSavingProfile.set(false);
      },
    });
  }

  // ── Mobile OTP ──────────────────────────────────────────────────────────

  sendMobileOtp(): void {
    const num = this.mobileNumber.replace(/\D/g, '');
    if (num.length < 10) { this.toast.error('Enter a valid 10-digit mobile number'); return; }
    this.mobileOtpStep.set('sending');
    this.mobileOtpError.set('');
    // Simulate network delay
    setTimeout(() => {
      this.mobileOtpStep.set('verify');
      this.toast.info('Demo OTP: 123456 (production would send SMS)');
    }, 900);
  }

  verifyMobileOtp(): void {
    if (this.mobileOtpValue() === '123456') {
      localStorage.setItem('ft_mobile_verified', '1');
      this.mobileVerified.set(true);
      this.mobileOtpStep.set('done');
      this.toast.success('📱 Mobile number verified!');
    } else {
      this.mobileOtpError.set('Invalid code — try 123456 in demo mode');
    }
  }

  // ── Email OTP ────────────────────────────────────────────────────────────

  sendEmailOtp(): void {
    this.emailOtpStep.set('sending');
    this.emailOtpError.set('');
    setTimeout(() => {
      this.emailOtpStep.set('verify');
      this.toast.info('Demo OTP: 654321 (production would send email)');
    }, 900);
  }

  verifyEmailOtp(): void {
    if (this.emailOtpValue() === '654321') {
      localStorage.setItem('ft_email_verified', '1');
      this.emailVerified.set(true);
      this.emailOtpStep.set('done');
      this.toast.success('✉️ Email verified!');
    } else {
      this.emailOtpError.set('Invalid code — try 654321 in demo mode');
    }
  }

  changePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.isSavingPassword.set(true);
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();

    this.auth.changePassword(currentPassword!, newPassword!).subscribe({
      next: () => {
        this.toast.success('Password updated successfully!');
        this.passwordForm.reset();
        this.isSavingPassword.set(false);
      },
      error: () => {
        this.toast.error('Failed to change password. Check current password.');
        this.isSavingPassword.set(false);
      },
    });
  }

  toggleNotification(key: string): void {
    this.notificationSettings = {
      ...this.notificationSettings,
      [key]: !this.notificationSettings[key],
    };
    this.storage.set('notificationSettings', this.notificationSettings);
  }

  exportAllData(): void {
    const token = this.storage.get<string>('accessToken');
    const cleanToken = (token ?? '').replace(/^"|"$/g, '');
    const url = `${environment.apiUrl}/reports/export?type=all&startDate=2020-01-01&endDate=${localIsoDate()}`;
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `my_finance_data_${localIsoDate()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.toast.info('Export started...');
  }

  confirmDeleteAccount(): void {
    this.showDeleteConfirm.set(true);
  }

  deleteAccount(): void {
    this.showDeleteConfirm.set(false);
    this.toast.error('Account deletion not implemented in this demo');
  }

  onTabClick(id: 'profile' | 'security' | 'preferences' | 'data'): void {
    this.activeTab.set(id);
    if (id === 'data') {
      this.syncSvc.estimateStorage();
    }
  }

  readonly storageModeOptions: { value: StorageMode; label: string; icon: string; color: string }[] = [
    { value: 'server', label: 'Server Only', icon: '☁️', color: '#3b82f6' },
    { value: 'local',  label: 'Local Only',  icon: '💾', color: '#10b981' },
    { value: 'hybrid', label: 'Hybrid',      icon: '🔄', color: '#8b5cf6' },
  ];

  setStorageMode(mode: StorageMode): void {
    const prev = this.storageSvc.mode();
    this.storageSvc.setMode(mode);
    this.toast.success(`Storage mode set to ${this.storageSvc.modeLabel()}`);

    if (mode === 'local' || mode === 'hybrid') {
      this.syncSvc.cloneServerToLocal().catch((err: Error) => {
        if (err?.message === 'LOW_STORAGE') {
          this.toast.error('Not enough local storage — free up space and try again');
        } else {
          this.toast.error('Failed to clone server data locally');
        }
      });
    } else if (mode === 'server' && prev !== 'server') {
      this.syncSvc.syncLocalToServer().catch(() => {
        this.toast.error('Failed to sync local changes to server');
      });
    }
  }

  clearSyncQueue(): void {
    this.storageSvc.clearQueue();
    this.toast.info('Sync queue cleared');
  }

  async manualSync(): Promise<void> {
    const mode = this.storageSvc.mode();
    if (mode === 'server') return;
    // In hybrid, push pending local changes up before pulling a fresh cache down.
    if (mode === 'hybrid' && this.storageSvc.pendingCount() > 0) {
      await this.syncSvc.flushQueue();
    }
    this.syncSvc.cloneServerToLocal()
      .then(() => this.toast.success('Local cache refreshed from server'))
      .catch((err: Error) => {
        if (err?.message === 'LOW_STORAGE') {
          this.toast.error('Not enough local storage — free up space and try again');
        } else {
          this.toast.error('Sync failed');
        }
      });
  }

  retryFailedSync(): void {
    this.storageSvc.retryFailed();
    void this.syncSvc.flushQueue();
    this.toast.info('Retrying failed changes…');
  }

  discardFailedSync(): void {
    this.storageSvc.clearFailed();
    this.toast.info('Discarded changes that could not sync');
  }

  checkStorage(): void {
    this.syncSvc.estimateStorage().then(info => {
      const used = this.syncSvc.formatBytes(info.used);
      const avail = this.syncSvc.formatBytes(info.available);
      const pct = info.percentUsed;
      if (info.available < 10 * 1024 * 1024) {
        this.toast.error(`Storage low: ${avail} free (${pct}% used). Offline sync may fail.`);
      } else {
        this.toast.success(`Storage OK: ${used} used, ${avail} free (${pct}% used)`);
      }
    });
  }

  clearLocalDb(): void {
    this.localDb.clearAll().subscribe({
      next: () => this.toast.success('Local cache cleared'),
      error: () => this.toast.error('Failed to clear local cache'),
    });
  }
}

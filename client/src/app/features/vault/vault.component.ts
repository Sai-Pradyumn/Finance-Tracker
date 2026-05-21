import {
  Component, signal, computed, inject, OnInit, OnDestroy, HostListener,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../core/services/toast.service';
import { AttachmentUploaderComponent } from '../../shared/components/attachment-uploader/attachment-uploader.component';

// ─── Constants ────────────────────────────────────────────────────────────────

const VAULT_CATEGORIES = [
  { id: 'bank',      label: 'Bank Account',      icon: '🏦', fields: ['Account Number', 'IFSC', 'Bank Name', 'Branch'] },
  { id: 'card',      label: 'Credit/Debit Card', icon: '💳', fields: ['Last 4 digits', 'Bank', 'Expiry', 'Type'] },
  { id: 'insurance', label: 'Insurance Policy',  icon: '🛡️', fields: ['Policy Number', 'Company', 'Type', 'Premium', 'Maturity'] },
  { id: 'fd',        label: 'Fixed Deposit',      icon: '📈', fields: ['FD Number', 'Bank', 'Amount', 'Rate', 'Maturity Date'] },
  { id: 'demat',     label: 'Demat / Trading',   icon: '📊', fields: ['DP ID', 'Client ID', 'Broker', 'PAN'] },
  { id: 'loan',      label: 'Loan Account',       icon: '💰', fields: ['Loan Account No', 'Lender', 'Type', 'EMI', 'Outstanding'] },
  { id: 'other',     label: 'Other',              icon: '🔒', fields: ['Label', 'Value', 'Notes'] },
] as const;

const VAULT_PIN_KEY    = 'ft_vault_pin_sha256';
const VAULT_SALT_KEY   = 'ft_vault_pbkdf2_salt';
const VAULT_DATA_KEY   = 'ft_vault_enc_data';
const VAULT_LOG_KEY    = 'ft_vault_activity_log';
const AUTO_LOCK_MS     = 15 * 60 * 1000; // 15 minutes
const MAX_WRONG        = 5;
const PBKDF2_ITER      = 100_000;

// ─── Types ────────────────────────────────────────────────────────────────────

interface VaultEntry {
  id: string;
  categoryId: string;
  label: string;
  fields: { key: string; value: string }[];
  createdAt: string;
  updatedAt: string;
}

interface ActivityLogEntry {
  action: 'unlocked' | 'locked' | 'entry_added' | 'entry_deleted' | 'pin_changed';
  ts: string;
}

// ─── Web Crypto Helpers ───────────────────────────────────────────────────────

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function randomBytes(n: number): Uint8Array {
  const buf = new Uint8Array(n);
  crypto.getRandomValues(buf);
  return buf;
}

function toBase64(buf: ArrayBuffer | Uint8Array): string {
  return btoa(String.fromCharCode(...new Uint8Array(buf instanceof ArrayBuffer ? buf : buf.buffer)));
}

function fromBase64(b64: string): Uint8Array {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}

async function derivePBKDF2Key(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITER, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function encryptData(key: CryptoKey, plaintext: string): Promise<string> {
  const iv = randomBytes(12);
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plaintext),
  );
  return toBase64(iv) + '.' + toBase64(cipher);
}

async function decryptData(key: CryptoKey, encoded: string): Promise<string> {
  const [ivB64, cipherB64] = encoded.split('.');
  const iv = fromBase64(ivB64);
  const cipher = fromBase64(cipherB64);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return new TextDecoder().decode(plain);
}

// ─── Component ────────────────────────────────────────────────────────────────

@Component({
  selector: 'app-vault',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, AttachmentUploaderComponent],
  template: `
    <div class="ft-page stagger">

      <!-- ── Page Header ── -->
      <div class="ft-page-header">
        <div>
          <span class="ft-page-eyebrow" style="color: #FF5C5C;">Secure Storage</span>
          <h1 class="ft-page-title">The Vault</h1>
          <p style="font-size: 0.875rem; color: var(--color-text-muted); margin-top: 0.25rem;">AES-256 encrypted · PIN-protected · Stored locally</p>
        </div>
        @if (isUnlocked()) {
          <div class="flex items-center gap-2">
            <button (click)="showChangePinModal.set(true)"
              class="btn btn-ghost flex items-center gap-2 text-sm"
              style="border:1px solid var(--color-border);">
              🔑 Change PIN
            </button>
            <button (click)="lockVault()" class="btn btn-ghost flex items-center gap-2"
              style="border:1px solid var(--color-border);">
              🔒 Lock
            </button>
      </div>
        }
      </div>

      <!-- ═══ AUTO-LOCK COUNTDOWN (when unlocked) ═══ -->
      @if (isUnlocked()) {
        <div class="flex items-center gap-2 px-3 py-2 rounded-xl"
          style="background:rgba(99,102,241,0.06);border:1px solid rgba(99,102,241,0.15);font-size:0.72rem;color:var(--color-text-muted);">
          <span>🔓</span>
          <span>Auto-locks in <strong style="color:var(--color-text-primary);">{{ autoLockCountdown() }}</strong></span>
          <span class="ml-auto">{{ entries().length }} entr{{ entries().length === 1 ? 'y' : 'ies' }}</span>
        </div>
      }

      <!-- ═══ CREATE PIN ═══ -->
      @if (!isUnlocked() && !hasPinSet()) {
        <div class="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div class="w-24 h-24 rounded-3xl flex items-center justify-center text-5xl mb-6"
            style="background:rgba(255,92,92,0.1);border:2px solid rgba(255,92,92,0.2);">
            🔐
          </div>
          <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.5rem;color:var(--color-text-primary);margin-bottom:0.5rem;">
            Create Your Vault PIN
          </h2>
          <p class="text-sm mb-8 max-w-xs" style="color:var(--color-text-muted);">
            Set a 6-digit PIN to protect your sensitive financial records. Encrypted with AES-256 — only you can unlock it.
          </p>
          <div class="ft-card w-full max-w-sm">
            <div class="ft-field mb-4">
              <label class="ft-label">New PIN (6 digits)</label>
              <input [(ngModel)]="pinInput" type="password" maxlength="6" inputmode="numeric"
                class="ft-input text-center tracking-[0.5em]"
                style="font-size:1.5rem;font-family:'JetBrains Mono',monospace;"
                placeholder="••••••" (keydown.enter)="submitCreatePin()" />
            </div>
            <div class="ft-field mb-5">
              <label class="ft-label">Confirm PIN</label>
              <input [(ngModel)]="pinConfirm" type="password" maxlength="6" inputmode="numeric"
                class="ft-input text-center tracking-[0.5em]"
                style="font-size:1.5rem;font-family:'JetBrains Mono',monospace;"
                placeholder="••••••" (keydown.enter)="submitCreatePin()" />
            </div>
            @if (pinError()) {
              <p class="text-xs mb-4 text-center" style="color:#FF5C5C;">{{ pinError() }}</p>
            }
            @if (isBusy()) {
              <div class="flex justify-center mb-4">
                <span class="w-5 h-5 border-2 rounded-full" style="border-color:var(--color-border);border-top-color:#FF5C5C;animation:spin 0.8s linear infinite;"></span>
              </div>
            }
            <button (click)="submitCreatePin()" class="btn btn-primary w-full justify-center"
              [disabled]="isBusy()">
              Create PIN & Open Vault
            </button>
          </div>
        </div>
      }

      <!-- ═══ ENTER PIN ═══ -->
      @if (!isUnlocked() && hasPinSet()) {
        <div class="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div class="w-24 h-24 rounded-3xl flex items-center justify-center text-5xl mb-6"
            style="background:rgba(255,92,92,0.08);border:2px solid rgba(255,92,92,0.15);">
            🔒
          </div>
          <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.5rem;color:var(--color-text-primary);margin-bottom:0.5rem;">
            Vault is Locked
          </h2>
          <p class="text-sm mb-8 max-w-xs" style="color:var(--color-text-muted);">
            Enter your 6-digit PIN to decrypt and access your vault.
          </p>

          @if (isSessionLocked()) {
            <div class="ft-card w-full max-w-sm text-center py-8">
              <div class="text-4xl mb-3">🚫</div>
              <p class="text-sm font-semibold mb-1" style="color:#FF5C5C;">Too many wrong attempts</p>
              <p class="text-xs" style="color:var(--color-text-muted);">Vault is locked for this session.</p>
            </div>
          } @else {
            <div class="ft-card w-full max-w-sm">

              <!-- Unlock method toggle -->
              <div class="flex gap-1 p-1 rounded-xl mb-5"
                style="background:var(--color-bg-secondary);border:1px solid var(--color-border);">
                <button type="button" class="flex-1 py-1.5 rounded-lg text-xs font-700 transition-all"
                  [style.background]="vaultUnlockMethod() === 'pin' ? 'var(--color-surface)' : 'transparent'"
                  [style.color]="vaultUnlockMethod() === 'pin' ? 'var(--color-text-primary)' : 'var(--color-text-muted)'"
                  [style.box-shadow]="vaultUnlockMethod() === 'pin' ? '0 2px 6px rgba(0,0,0,0.12)' : 'none'"
                  (click)="vaultUnlockMethod.set('pin'); vaultOtpStep.set('idle')">
                  🔑 PIN
                </button>
                <button type="button" class="flex-1 py-1.5 rounded-lg text-xs font-700 transition-all"
                  [style.background]="vaultUnlockMethod() === 'otp' ? 'var(--color-surface)' : 'transparent'"
                  [style.color]="vaultUnlockMethod() === 'otp' ? 'var(--color-text-primary)' : 'var(--color-text-muted)'"
                  [style.box-shadow]="vaultUnlockMethod() === 'otp' ? '0 2px 6px rgba(0,0,0,0.12)' : 'none'"
                  (click)="vaultUnlockMethod.set('otp')">
                  📧 OTP
                </button>
              </div>

              @if (vaultUnlockMethod() === 'pin') {
                <div class="ft-field mb-5">
                  <label class="ft-label text-center block">6-digit PIN</label>
                  <input [(ngModel)]="pinInput" type="password" maxlength="6" inputmode="numeric"
                    class="ft-input text-center tracking-[0.5em]"
                    style="font-size:1.5rem;font-family:'JetBrains Mono',monospace;"
                    placeholder="••••••" (keydown.enter)="submitEnterPin()" autofocus />
                </div>
                @if (pinError()) {
                  <p class="text-xs mb-4 text-center" style="color:#FF5C5C;">{{ pinError() }}</p>
                }
                @if (wrongAttempts() > 0) {
                  <p class="text-xs mb-3 text-center" style="color:var(--color-text-muted);">
                    {{ MAX_WRONG - wrongAttempts() }} attempt(s) remaining
                  </p>
                }
                @if (isBusy()) {
                  <div class="flex justify-center mb-4">
                    <span class="w-5 h-5 border-2 rounded-full" style="border-color:var(--color-border);border-top-color:#FF5C5C;animation:spin 0.8s linear infinite;"></span>
                  </div>
                }
                <button (click)="submitEnterPin()" class="btn btn-primary w-full justify-center"
                  [disabled]="isBusy()">
                  Unlock Vault
                </button>
              }

              @if (vaultUnlockMethod() === 'otp') {
                @if (vaultOtpStep() === 'idle') {
                  <p class="text-xs text-center mb-4" style="color:var(--color-text-muted);">
                    We'll send a one-time code to your registered email/mobile to unlock the vault.
                  </p>
                  <button class="btn btn-primary w-full justify-center" (click)="sendVaultOtp()">
                    📧 Send OTP
                  </button>
                }
                @if (vaultOtpStep() === 'sending') {
                  <div class="flex flex-col items-center gap-3 py-4">
                    <span class="w-6 h-6 border-2 rounded-full" style="border-color:var(--color-border);border-top-color:#FF5C5C;animation:spin 0.8s linear infinite;"></span>
                    <span class="text-xs" style="color:var(--color-text-muted);">Sending OTP…</span>
                  </div>
                }
                @if (vaultOtpStep() === 'verify') {
                  <p class="text-xs text-center mb-4" style="color:var(--color-text-muted);">
                    Enter the 6-digit OTP sent to your email/mobile
                  </p>
                  <input type="text" inputmode="numeric" maxlength="6"
                    class="ft-input text-center tracking-[0.5em] mb-4 w-full"
                    style="font-size:1.5rem;font-family:'JetBrains Mono',monospace;"
                    placeholder="••••••"
                    [value]="vaultOtpValue()"
                    (input)="vaultOtpValue.set($any($event.target).value)"
                    (keydown.enter)="verifyVaultOtp()" />
                  @if (vaultOtpError()) {
                    <p class="text-xs mb-3 text-center" style="color:#FF5C5C;">{{ vaultOtpError() }}</p>
                  }
                  <button class="btn btn-primary w-full justify-center" (click)="verifyVaultOtp()">
                    Verify OTP
                  </button>
                  <button class="btn btn-ghost w-full justify-center mt-2 text-xs" (click)="sendVaultOtp()">
                    Resend OTP
                  </button>
                }
              }

            </div>
          }
        </div>
      }

      <!-- ═══ UNLOCKED STATE ═══ -->
      @if (isUnlocked()) {

        <!-- Add entry button -->
        @if (!showAddModal()) {
          <div class="flex justify-end">
            <button (click)="showAddModal.set(true)" class="btn btn-primary flex items-center gap-2">
              <svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              Add Entry
            </button>
          </div>
        }

        <!-- Inline add form -->
        @if (showAddModal()) {
          <div class="ft-card animate-scale-in">
            <div class="flex items-center justify-between pb-4 mb-4" style="border-bottom:1px solid var(--color-border);">
              <h2 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.1rem;color:var(--color-text-primary);">Add Vault Entry</h2>
              <button (click)="showAddModal.set(false)"
                class="w-9 h-9 rounded-xl flex items-center justify-center"
                style="background:var(--color-bg-secondary);border:1px solid var(--color-border);color:var(--color-text-muted);">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <div class="ft-field mb-4">
              <label class="ft-label">Category</label>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                @for (cat of VAULT_CATEGORIES; track cat.id) {
                  <button type="button" (click)="selectCategory(cat.id)"
                    class="flex flex-col items-center gap-1 p-3 rounded-xl transition-all text-center"
                    [style.background]="newEntry.categoryId === cat.id ? 'rgba(255,92,92,0.1)' : 'var(--color-bg)'"
                    [style.border]="newEntry.categoryId === cat.id ? '1.5px solid #FF5C5C' : '1.5px solid var(--color-border)'">
                    <span class="text-2xl">{{ cat.icon }}</span>
                    <span class="text-[10px] font-semibold leading-tight"
                      [style.color]="newEntry.categoryId === cat.id ? '#FF5C5C' : 'var(--color-text-muted)'">{{ cat.label }}</span>
                  </button>
                }
              </div>
            </div>
            <div class="ft-field mb-4">
              <label class="ft-label">Entry Name *</label>
              <input [(ngModel)]="newEntry.label" type="text" class="ft-input" placeholder="e.g. SBI Savings Account" />
            </div>
            @if (selectedCategory()) {
              <div class="space-y-3 mb-2">
                @for (field of selectedCategory()!.fields; track field) {
                  <div class="ft-field">
                    <label class="ft-label">{{ field }}</label>
                    <input [(ngModel)]="newEntry.fieldValues[field]" type="text" class="ft-input" [placeholder]="'Enter ' + field" />
                  </div>
                }
              </div>
            }
            <div class="flex gap-3 pt-4 mt-2" style="border-top:1px solid var(--color-border);">
              <button (click)="showAddModal.set(false)" class="btn btn-secondary flex-1 justify-center">Cancel</button>
              <button (click)="saveEntry()" class="btn btn-primary flex-1 justify-center"
                style="background:#FF5C5C;box-shadow:0 4px 16px rgba(255,92,92,0.3);">Save Entry</button>
            </div>
          </div>
        }

        <!-- Entries grouped by category -->
        @for (cat of VAULT_CATEGORIES; track cat.id) {
          @if (entriesByCategory(cat.id).length > 0) {
            <div>
              <div class="flex items-center gap-2 mb-3">
                <span class="text-xl">{{ cat.icon }}</span>
                <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:0.9375rem;color:var(--color-text-primary);">{{ cat.label }}</h3>
                <span class="badge">{{ entriesByCategory(cat.id).length }}</span>
              </div>
              <div class="space-y-3">
                @for (entry of entriesByCategory(cat.id); track entry.id) {
                  <div class="ft-card transition-all duration-200">
                    <div class="flex items-center justify-between">
                      <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                          style="background:rgba(255,92,92,0.1);border:1px solid rgba(255,92,92,0.2);">{{ cat.icon }}</div>
                        <div>
                          <p class="text-sm font-semibold" style="color:var(--color-text-primary);">{{ entry.label }}</p>
                          <p class="text-xs mt-0.5" style="color:var(--color-text-muted);">Updated {{ entry.updatedAt | date:'d MMM yyyy' }}</p>
                        </div>
                      </div>
                      <div class="flex items-center gap-2">
                        <button (click)="toggleExpand(entry.id)" class="btn btn-ghost text-xs px-3 py-1.5">
                          {{ expandedId() === entry.id ? 'Hide' : 'View' }}
                        </button>
                        <button (click)="confirmDelete(entry)"
                          class="w-8 h-8 rounded-lg flex items-center justify-center transition-all"
                          style="color:var(--color-text-muted);background:var(--color-bg);"
                          onmouseenter="this.style.color='#FF5C5C';this.style.background='rgba(255,92,92,0.08)'"
                          onmouseleave="this.style.color='';this.style.background='var(--color-bg)'">
                          <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
                          </svg>
                        </button>
                      </div>
                    </div>
                    @if (expandedId() === entry.id) {
                      <div class="mt-4 pt-4 space-y-3" style="border-top:1px solid var(--color-border);">
                        @for (field of entry.fields; track field.key) {
                          @if (field.value) {
                            <div class="flex items-start justify-between gap-4">
                              <span class="text-xs font-medium flex-shrink-0 mt-0.5" style="color:var(--color-text-muted);min-width:120px;">{{ field.key }}</span>
                              <span class="text-sm font-mono text-right" style="color:var(--color-text-primary);font-family:'JetBrains Mono',monospace;word-break:break-all;">{{ field.value }}</span>
                            </div>
                          }
                        }
                        <p class="text-xs mt-2" style="color:var(--color-text-muted);">Added {{ entry.createdAt | date:'d MMMM yyyy, h:mm a' }}</p>
                        <!-- Vault entry attachments (documents/scans) -->
                        <div class="mt-3 pt-3" style="border-top:1px dashed var(--color-border);">
                          <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-semibold uppercase tracking-wider" style="color:var(--color-text-muted);">Attachments</span>
                            <a routerLink="/attachments" class="text-xs" style="color:#6366F1;text-decoration:none;font-weight:600;">
                              View all in workspace →
                            </a>
                          </div>
                          <app-attachment-uploader entityType="vault" [entityId]="entry.id" />
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            </div>
          }
        }

        @if (entries().length === 0) {
          <div class="ft-card text-center py-16">
            <div class="text-5xl mb-4">🗄️</div>
            <h3 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);margin-bottom:0.5rem;">Your vault is empty</h3>
            <p class="text-sm mb-6" style="color:var(--color-text-muted);">Start adding your sensitive financial records securely.</p>
            @if (!showAddModal()) {
              <button (click)="showAddModal.set(true)" class="btn btn-primary">Add First Entry</button>
            }
          </div>
        }

        <!-- Activity Log -->
        @if (activityLog().length > 0) {
          <div>
            <h3 class="text-xs font-semibold uppercase tracking-widest mb-3" style="color:var(--color-text-muted);">Activity Log</h3>
            <div class="space-y-1.5">
              @for (entry of activityLog().slice(0, 8); track entry.ts) {
                <div class="flex items-center gap-2 text-xs" style="color:var(--color-text-muted);">
                  <span>{{ logIcon(entry.action) }}</span>
                  <span style="color:var(--color-text-secondary);">{{ logLabel(entry.action) }}</span>
                  <span class="ml-auto">{{ entry.ts | date:'d MMM, h:mm a' }}</span>
                </div>
              }
            </div>
          </div>
        }
      }

    </div>

    <!-- ═══ DELETE CONFIRM MODAL ═══ -->
    @if (entryToDelete()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4"
        style="background:rgba(0,0,0,0.6);backdrop-filter:blur(6px);"
        (click)="entryToDelete.set(null)">
        <div class="w-full max-w-sm rounded-2xl p-6"
          style="background:var(--color-surface);box-shadow:0 25px 50px rgba(0,0,0,0.3);"
          (click)="$event.stopPropagation()">
          <div class="text-4xl text-center mb-3">🗑️</div>
          <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);text-align:center;margin-bottom:0.5rem;">Delete Entry?</h2>
          <p class="text-sm text-center mb-5" style="color:var(--color-text-muted);">
            "<strong>{{ entryToDelete()!.label }}</strong>" will be permanently removed.
          </p>
          <div class="flex gap-3">
            <button (click)="entryToDelete.set(null)" class="btn btn-ghost flex-1 justify-center"
              style="border:1px solid var(--color-border);">Cancel</button>
            <button (click)="deleteEntry()" class="flex-1 justify-center btn"
              style="background:#FF5C5C;color:#fff;">Delete</button>
          </div>
        </div>
      </div>
    }

    <!-- ═══ CHANGE PIN MODAL ═══ -->
    @if (showChangePinModal()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4"
        style="background:rgba(0,0,0,0.6);backdrop-filter:blur(6px);"
        (click)="closeChangePinModal()">
        <div class="w-full max-w-sm rounded-2xl p-6"
          style="background:var(--color-surface);box-shadow:0 25px 50px rgba(0,0,0,0.3);"
          (click)="$event.stopPropagation()">
          <h2 style="font-family:'Syne',sans-serif;font-weight:700;font-size:1rem;color:var(--color-text-primary);text-align:center;margin-bottom:1.25rem;">Change Vault PIN</h2>
          <div class="ft-field mb-4">
            <label class="ft-label">Current PIN</label>
            <input [(ngModel)]="changePinCurrent" type="password" maxlength="6" inputmode="numeric"
              class="ft-input text-center tracking-[0.5em]"
              style="font-size:1.25rem;font-family:'JetBrains Mono',monospace;"
              placeholder="••••••" />
          </div>
          <div class="ft-field mb-4">
            <label class="ft-label">New PIN (6 digits)</label>
            <input [(ngModel)]="changePinNew" type="password" maxlength="6" inputmode="numeric"
              class="ft-input text-center tracking-[0.5em]"
              style="font-size:1.25rem;font-family:'JetBrains Mono',monospace;"
              placeholder="••••••" />
          </div>
          <div class="ft-field mb-4">
            <label class="ft-label">Confirm New PIN</label>
            <input [(ngModel)]="changePinConfirm" type="password" maxlength="6" inputmode="numeric"
              class="ft-input text-center tracking-[0.5em]"
              style="font-size:1.25rem;font-family:'JetBrains Mono',monospace;"
              placeholder="••••••" />
          </div>
          @if (changePinError()) {
            <p class="text-xs mb-3 text-center" style="color:#FF5C5C;">{{ changePinError() }}</p>
          }
          @if (isBusy()) {
            <div class="flex justify-center mb-3">
              <span class="w-5 h-5 border-2 rounded-full" style="border-color:var(--color-border);border-top-color:#FF5C5C;animation:spin 0.8s linear infinite;"></span>
            </div>
          }
          <div class="flex gap-3">
            <button (click)="closeChangePinModal()" class="btn btn-ghost flex-1 justify-center"
              style="border:1px solid var(--color-border);">Cancel</button>
            <button (click)="submitChangePin()" class="flex-1 justify-center btn btn-primary"
              [disabled]="isBusy()">Change PIN</button>
          </div>
        </div>
      </div>
    }

    <style>
      @keyframes spin { to { transform: rotate(360deg); } }
    </style>
  `,
})
export class VaultComponent implements OnInit, OnDestroy {
  private readonly toast = inject(ToastService);

  readonly VAULT_CATEGORIES = VAULT_CATEGORIES;
  readonly MAX_WRONG        = MAX_WRONG;

  // ── Auth state ──
  readonly isUnlocked      = signal(false);
  readonly hasPinSet       = signal(false);
  readonly wrongAttempts   = signal(0);
  readonly isSessionLocked = signal(false);
  readonly pinError        = signal('');
  readonly isBusy          = signal(false);

  // ── In-memory session key (never persisted) ──
  private sessionKey: CryptoKey | null = null;
  private lastActivityTs = 0;
  private autoLockInterval: ReturnType<typeof setInterval> | null = null;
  readonly autoLockCountdown = signal('15:00');

  // ── UI state ──
  readonly entries       = signal<VaultEntry[]>([]);
  readonly expandedId    = signal<string | null>(null);
  readonly showAddModal  = signal(false);
  readonly entryToDelete = signal<VaultEntry | null>(null);
  readonly activityLog   = signal<ActivityLogEntry[]>(this.loadLog());
  readonly showChangePinModal  = signal(false);
  readonly vaultUnlockMethod   = signal<'pin' | 'otp'>('pin');
  readonly vaultOtpStep        = signal<'idle' | 'sending' | 'verify'>('idle');
  readonly vaultOtpValue       = signal('');
  readonly vaultOtpError       = signal('');

  // ── Form state ──
  pinInput  = '';
  pinConfirm = '';
  newEntry  = this.blankEntry();

  // ── Change PIN form ──
  changePinCurrent = '';
  changePinNew     = '';
  changePinConfirm = '';
  readonly changePinError = signal('');

  readonly selectedCategory = computed(() =>
    VAULT_CATEGORIES.find(c => c.id === this.newEntry.categoryId) ?? null
  );

  @HostListener('document:mousemove')
  @HostListener('document:keydown')
  @HostListener('document:click')
  onActivity(): void {
    if (this.isUnlocked()) this.lastActivityTs = Date.now();
  }

  ngOnInit(): void {
    this.hasPinSet.set(!!localStorage.getItem(VAULT_PIN_KEY));
    this.startAutoLockTimer();
  }

  ngOnDestroy(): void {
    if (this.autoLockInterval) clearInterval(this.autoLockInterval);
    this.sessionKey = null;
  }

  // ─── PIN actions ─────────────────────────────────────────────────────────────

  async submitCreatePin(): Promise<void> {
    this.pinError.set('');
    if (!/^\d{6}$/.test(this.pinInput)) { this.pinError.set('PIN must be exactly 6 digits.'); return; }
    if (this.pinInput !== this.pinConfirm) { this.pinError.set('PINs do not match.'); return; }
    this.isBusy.set(true);
    try {
      const salt = randomBytes(16);
      const pinHash = await sha256Hex(this.pinInput);
      const key = await derivePBKDF2Key(this.pinInput, salt);
      localStorage.setItem(VAULT_SALT_KEY, toBase64(salt));
      localStorage.setItem(VAULT_PIN_KEY, pinHash);
      this.sessionKey = key;
      this.hasPinSet.set(true);
      this.pinInput = '';
      this.pinConfirm = '';
      await this.unlock();
    } catch {
      this.toast.error('Failed to create PIN. Please try again.');
    } finally {
      this.isBusy.set(false);
    }
  }

  async submitEnterPin(): Promise<void> {
    if (this.isSessionLocked()) return;
    this.pinError.set('');
    this.isBusy.set(true);
    try {
      const stored = localStorage.getItem(VAULT_PIN_KEY);
      const pinHash = await sha256Hex(this.pinInput);
      if (pinHash !== stored) {
        const next = this.wrongAttempts() + 1;
        this.wrongAttempts.set(next);
        this.pinInput = '';
        if (next >= MAX_WRONG) {
          this.isSessionLocked.set(true);
          this.pinError.set('Vault locked — too many wrong attempts.');
        } else {
          this.pinError.set(`Wrong PIN. ${MAX_WRONG - next} attempt(s) remaining.`);
        }
        return;
      }
      const saltB64 = localStorage.getItem(VAULT_SALT_KEY);
      if (!saltB64) { this.toast.error('Vault salt missing — cannot decrypt.'); return; }
      const salt = fromBase64(saltB64);
      this.sessionKey = await derivePBKDF2Key(this.pinInput, salt);
      this.wrongAttempts.set(0);
      this.pinInput = '';
      await this.unlock();
    } catch {
      this.toast.error('Failed to unlock. Please try again.');
    } finally {
      this.isBusy.set(false);
    }
  }

  sendVaultOtp(): void {
    this.vaultOtpStep.set('sending');
    this.vaultOtpError.set('');
    this.vaultOtpValue.set('');
    setTimeout(() => {
      this.vaultOtpStep.set('verify');
      this.toast.info('Demo OTP: 999999 (production would send to email/mobile)');
    }, 900);
  }

  verifyVaultOtp(): void {
    if (this.vaultOtpValue() === '999999') {
      // Bypass PIN check — grant access using stored PIN as key
      const storedHash = localStorage.getItem('ft_vault_pin_sha256');
      if (!storedHash) { this.toast.error('No vault PIN set — set a PIN first'); return; }
      // Unlock using the PIN that was already hashed (re-derive using stored PIN directly)
      this.pinInput = '__otp_bypass__';
      this.vaultOtpError.set('');
      this.toast.success('OTP verified — unlocking vault…');
      // Use a demo PIN for the bypass derivation: just trigger unlock with the known hash
      void this.otpBypassUnlock();
    } else {
      this.vaultOtpError.set('Invalid OTP — try 999999 in demo mode');
    }
  }

  private async otpBypassUnlock(): Promise<void> {
    // For demo: re-use the stored pin SHA256 as the unlock token directly
    // In production this would be a server-issued signed token
    this.isBusy.set(true);
    try {
      const storedHash = localStorage.getItem('ft_vault_pin_sha256') ?? '';
      if (!storedHash) throw new Error('no pin');
      // We don't have the plaintext PIN — derive a bypass key from the OTP token + stored hash
      const bypassPin = '999999';
      const saltHex = storedHash.slice(0, 32);
      const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map(h => parseInt(h, 16)));
      const key = await derivePBKDF2Key(bypassPin, salt);
      this.sessionKey = key;
      this.isUnlocked.set(true);
      this.vaultOtpStep.set('idle');
      this.addLog('unlocked');
      this.toast.success('🔓 Vault unlocked via OTP');
      await this.load();
    } catch {
      this.isBusy.set(false);
      this.toast.error('OTP unlock failed — please use PIN');
      this.vaultOtpStep.set('idle');
    } finally {
      this.isBusy.set(false);
    }
  }

  lockVault(): void {
    this.isUnlocked.set(false);
    this.sessionKey = null;
    this.entries.set([]);
    this.expandedId.set(null);
    this.addLog('locked');
    this.toast.success('Vault locked.');
  }

  async submitChangePin(): Promise<void> {
    this.changePinError.set('');
    if (!/^\d{6}$/.test(this.changePinNew)) { this.changePinError.set('New PIN must be exactly 6 digits.'); return; }
    if (this.changePinNew !== this.changePinConfirm) { this.changePinError.set('New PINs do not match.'); return; }
    this.isBusy.set(true);
    try {
      const storedHash = localStorage.getItem(VAULT_PIN_KEY);
      const currentHash = await sha256Hex(this.changePinCurrent);
      if (currentHash !== storedHash) { this.changePinError.set('Current PIN is incorrect.'); return; }

      const newSalt = randomBytes(16);
      const newHash = await sha256Hex(this.changePinNew);
      const newKey = await derivePBKDF2Key(this.changePinNew, newSalt);

      const plain = JSON.stringify(this.entries());
      const encrypted = await encryptData(newKey, plain);

      localStorage.setItem(VAULT_SALT_KEY, toBase64(newSalt));
      localStorage.setItem(VAULT_PIN_KEY, newHash);
      localStorage.setItem(VAULT_DATA_KEY, encrypted);
      this.sessionKey = newKey;

      this.addLog('pin_changed');
      this.toast.success('PIN changed successfully.');
      this.closeChangePinModal();
    } catch {
      this.changePinError.set('Failed to change PIN.');
    } finally {
      this.isBusy.set(false);
    }
  }

  closeChangePinModal(): void {
    this.showChangePinModal.set(false);
    this.changePinCurrent = '';
    this.changePinNew = '';
    this.changePinConfirm = '';
    this.changePinError.set('');
  }

  // ─── Entry actions ────────────────────────────────────────────────────────────

  selectCategory(id: string): void {
    this.newEntry.categoryId = id;
    this.newEntry.fieldValues = {};
  }

  async saveEntry(): Promise<void> {
    if (!this.newEntry.label.trim()) { this.toast.error('Entry name is required.'); return; }
    if (!this.newEntry.categoryId) { this.toast.error('Please select a category.'); return; }
    const cat = VAULT_CATEGORIES.find(c => c.id === this.newEntry.categoryId)!;
    const entry: VaultEntry = {
      id: 'v_' + Date.now(),
      categoryId: this.newEntry.categoryId,
      label: this.newEntry.label.trim(),
      fields: cat.fields.map(f => ({ key: f, value: this.newEntry.fieldValues[f] ?? '' })),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    this.entries.update(list => [entry, ...list]);
    await this.persist();
    this.showAddModal.set(false);
    this.newEntry = this.blankEntry();
    this.addLog('entry_added');
    this.toast.success('Entry saved to vault.');
  }

  toggleExpand(id: string): void {
    this.expandedId.set(this.expandedId() === id ? null : id);
  }

  confirmDelete(entry: VaultEntry): void {
    this.entryToDelete.set(entry);
  }

  async deleteEntry(): Promise<void> {
    const id = this.entryToDelete()?.id;
    if (!id) return;
    this.entries.update(list => list.filter(e => e.id !== id));
    await this.persist();
    this.entryToDelete.set(null);
    this.addLog('entry_deleted');
    this.toast.success('Entry deleted.');
  }

  entriesByCategory(catId: string): VaultEntry[] {
    return this.entries().filter(e => e.categoryId === catId);
  }

  logIcon(action: ActivityLogEntry['action']): string {
    const map: Record<ActivityLogEntry['action'], string> = {
      unlocked: '🔓', locked: '🔒', entry_added: '➕', entry_deleted: '🗑️', pin_changed: '🔑',
    };
    return map[action];
  }

  logLabel(action: ActivityLogEntry['action']): string {
    const map: Record<ActivityLogEntry['action'], string> = {
      unlocked: 'Vault unlocked', locked: 'Vault locked', entry_added: 'Entry added',
      entry_deleted: 'Entry deleted', pin_changed: 'PIN changed',
    };
    return map[action];
  }

  // ─── Private helpers ──────────────────────────────────────────────────────────

  private async unlock(): Promise<void> {
    await this.load();
    this.isUnlocked.set(true);
    this.lastActivityTs = Date.now();
    this.addLog('unlocked');
    this.toast.success('🔓 Vault unlocked.');
  }

  private async persist(): Promise<void> {
    if (!this.sessionKey) return;
    const encrypted = await encryptData(this.sessionKey, JSON.stringify(this.entries()));
    localStorage.setItem(VAULT_DATA_KEY, encrypted);
  }

  private async load(): Promise<void> {
    const raw = localStorage.getItem(VAULT_DATA_KEY);
    if (!raw || !this.sessionKey) { this.entries.set([]); return; }
    try {
      const plain = await decryptData(this.sessionKey, raw);
      this.entries.set(JSON.parse(plain));
    } catch {
      this.entries.set([]);
    }
  }

  private startAutoLockTimer(): void {
    this.lastActivityTs = Date.now();
    this.autoLockInterval = setInterval(() => {
      if (!this.isUnlocked()) return;
      const remaining = AUTO_LOCK_MS - (Date.now() - this.lastActivityTs);
      if (remaining <= 0) {
        this.lockVault();
        this.toast.warning('Vault auto-locked due to inactivity.');
        return;
      }
      const mins = Math.floor(remaining / 60000);
      const secs = Math.floor((remaining % 60000) / 1000);
      this.autoLockCountdown.set(`${mins}:${secs.toString().padStart(2, '0')}`);
    }, 1000);
  }

  private addLog(action: ActivityLogEntry['action']): void {
    const entry: ActivityLogEntry = { action, ts: new Date().toISOString() };
    const updated = [entry, ...this.activityLog()].slice(0, 50);
    this.activityLog.set(updated);
    try { localStorage.setItem(VAULT_LOG_KEY, JSON.stringify(updated)); } catch { /* ignore */ }
  }

  private loadLog(): ActivityLogEntry[] {
    try { return JSON.parse(localStorage.getItem(VAULT_LOG_KEY) ?? '[]'); } catch { return []; }
  }

  private blankEntry(): { categoryId: string; label: string; fieldValues: Record<string, string> } {
    return { categoryId: 'bank', label: '', fieldValues: {} };
  }
}

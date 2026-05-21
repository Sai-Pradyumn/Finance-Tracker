import {
  Component, inject, signal, HostListener,
} from '@angular/core';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs';
import { QuickCaptureService } from '../../../core/services/quick-capture.service';
import { ToastService } from '../../../core/services/toast.service';
import { NotesService } from '../../../features/notes/notes.service';
import { AttachmentService } from '../../../features/attachments/attachment.service';
import { AiChatPanelService } from '../../../core/services/ai-chat-panel.service';
import { QuickNoteService } from '../../../core/services/quick-note.service';
import { DocScannerService } from '../../../core/services/doc-scanner.service';
import { VoiceRecorderComponent } from '../voice-recorder/voice-recorder.component';

interface OrbAction {
  id: string;
  emoji: string;
  label: string;
  color: string;
  /** translate(x, y) in px when open — positions in upper-left arc */
  tx: number;
  ty: number;
}

const ORB_ACTIONS: OrbAction[] = [
  { id: 'expense',  emoji: '💸', label: 'Add Expense',  color: '#FF5C5C', tx:   0,  ty: -96 },
  { id: 'income',   emoji: '💰', label: 'Add Income',   color: '#10B981', tx: -48,  ty: -82 },
  { id: 'note',     emoji: '📝', label: 'Quick Note',   color: '#8B5CF6', tx: -82,  ty: -48 },
  { id: 'ai',       emoji: '🤖', label: 'AI Copilot',   color: '#6366F1', tx: -96,  ty:   0 },
  { id: 'voice',    emoji: '🎤', label: 'Voice Note',   color: '#EC4899', tx: -82,  ty:  48 },
  { id: 'scan',     emoji: '📷', label: 'Scan Receipt', color: '#F59E0B', tx: -48,  ty:  82 },
];

@Component({
  selector: 'app-floating-orb',
  standalone: true,
  imports: [VoiceRecorderComponent],
  template: `
    <!-- ── Voice Note Modal ── -->
    @if (showVoiceModal()) {
      <div class="orb-voice-backdrop" (click)="closeVoiceModal()"></div>
      <div class="orb-voice-modal">
        <div class="orb-voice-modal__header">
          <span class="orb-voice-modal__title">🎤 Voice Note</span>
          <button class="orb-voice-modal__close" (click)="closeVoiceModal()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>
        <app-voice-recorder (recorded)="onVoiceRecorded($event)" />
        @if (isUploading()) {
          <div class="orb-voice-modal__uploading">
            <div class="orb-spinner"></div>
            <span>Saving voice note…</span>
          </div>
        }
      </div>
    }

    <!-- ── Backdrop ── -->
    @if (isOpen()) {
      <div class="orb-backdrop" (click)="close()"></div>
    }

    <!-- ── Action Labels (appear on hover when open) ── -->
    @if (isOpen()) {
      @for (action of actions; track action.id; let i = $index) {
        <div class="orb-action-label"
          [class.orb-action-label--visible]="hoveredAction() === action.id"
          [style.right]="labelRight(action)"
          [style.bottom]="labelBottom(action)">
          {{ action.label }}
        </div>
      }
    }

    <!-- ── Action Buttons ── -->
    @for (action of actions; track action.id; let i = $index) {
      <button
        class="orb-action"
        [class.orb-action--open]="isOpen()"
        [style.--tx]="action.tx + 'px'"
        [style.--ty]="action.ty + 'px'"
        [style.--delay]="(isOpen() ? i * 35 : (actions.length - 1 - i) * 20) + 'ms'"
        [style.--color]="action.color"
        [title]="action.label"
        (click)="handleAction(action.id)"
        (mouseenter)="hoveredAction.set(action.id)"
        (mouseleave)="hoveredAction.set(null)">
        <span class="orb-action__emoji">{{ action.emoji }}</span>
      </button>
    }

    <!-- ── Central Orb ── -->
    <button
      class="orb-core"
      [class.orb-core--open]="isOpen()"
      (click)="toggle()"
      title="Quick actions (Q)">

      <!-- Pulse rings -->
      @if (!isOpen()) {
        <span class="orb-pulse orb-pulse--1"></span>
        <span class="orb-pulse orb-pulse--2"></span>
      }

      <!-- Icon -->
      <span class="orb-core__icon" [class.orb-core__icon--open]="isOpen()">
        @if (isOpen()) {
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        } @else {
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        }
      </span>
    </button>

    <style>
      /* ── Backdrop ── */
      .orb-backdrop {
        position: fixed;
        inset: 0;
        z-index: 48;
        background: rgba(0,0,0,0.18);
        backdrop-filter: blur(2px);
        animation: orbBackdropIn 0.2s ease forwards;
      }
      @keyframes orbBackdropIn {
        from { opacity: 0; }
        to   { opacity: 1; }
      }

      /* ── Central Orb ── */
      .orb-core {
        position: fixed;
        bottom: 80px;
        right: 20px;
        width: 54px;
        height: 54px;
        border-radius: 50%;
        border: none;
        cursor: pointer;
        z-index: 50;
        display: flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, #FF5C5C 0%, #c026d3 60%, #7c3aed 100%);
        box-shadow:
          0 8px 28px rgba(255,92,92,0.5),
          0 0 0 0 rgba(255,92,92,0.4);
        transition:
          transform 0.22s cubic-bezier(0.34,1.56,0.64,1),
          box-shadow 0.22s ease;
        outline: none;
      }
      .orb-core:hover {
        transform: scale(1.1);
        box-shadow:
          0 12px 36px rgba(255,92,92,0.6),
          0 0 0 8px rgba(255,92,92,0.1);
      }
      .orb-core:active { transform: scale(0.94); }
      .orb-core--open {
        background: linear-gradient(135deg, #1e293b, #334155) !important;
        box-shadow: 0 8px 28px rgba(0,0,0,0.4) !important;
      }

      /* Pulse rings */
      .orb-pulse {
        position: absolute;
        border-radius: 50%;
        animation: orbPulse 2.4s ease-out infinite;
        background: rgba(255,92,92,0.35);
        pointer-events: none;
      }
      .orb-pulse--1 { width: 54px; height: 54px; animation-delay: 0s; }
      .orb-pulse--2 { width: 54px; height: 54px; animation-delay: 0.8s; }
      @keyframes orbPulse {
        0%   { transform: scale(1);   opacity: 0.7; }
        100% { transform: scale(2.2); opacity: 0; }
      }

      /* Icon transition */
      .orb-core__icon {
        transition: transform 0.22s cubic-bezier(0.34,1.56,0.64,1);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .orb-core__icon--open { transform: rotate(0deg); }

      /* ── Action Buttons ── */
      .orb-action {
        position: fixed;
        bottom: 80px;
        right: 20px;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: none;
        cursor: pointer;
        z-index: 49;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--color-surface);
        border: 1.5px solid var(--color-border);
        box-shadow: 0 4px 16px rgba(0,0,0,0.15);
        transform: translate(0, 0) scale(0.4);
        opacity: 0;
        pointer-events: none;
        transition:
          transform 0.28s cubic-bezier(0.34,1.56,0.64,1),
          opacity 0.22s ease,
          box-shadow 0.15s ease,
          background 0.15s ease;
        transition-delay: var(--delay, 0ms);
        outline: none;
      }
      .orb-action--open {
        transform: translate(var(--tx), var(--ty)) scale(1);
        opacity: 1;
        pointer-events: all;
      }
      .orb-action:hover {
        background: var(--color) !important;
        border-color: var(--color) !important;
        box-shadow: 0 6px 20px color-mix(in srgb, var(--color) 50%, transparent) !important;
        transform: translate(var(--tx), var(--ty)) scale(1.12) !important;
      }
      .orb-action:hover .orb-action__emoji { filter: grayscale(0) !important; }
      .orb-action__emoji {
        font-size: 1.125rem;
        line-height: 1;
        transition: filter 0.15s;
      }

      /* ── Voice Note Modal ── */
      .orb-voice-backdrop {
        position: fixed; inset: 0; z-index: 55;
        background: rgba(0,0,0,0.45); backdrop-filter: blur(4px);
        animation: orbBackdropIn 0.2s ease forwards;
      }
      .orb-voice-modal {
        position: fixed; z-index: 56;
        bottom: 148px; right: 20px;
        width: 340px; max-width: calc(100vw - 40px);
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: 18px;
        box-shadow: 0 24px 64px rgba(0,0,0,0.22), 0 0 0 1px rgba(255,255,255,0.04);
        overflow: hidden;
        animation: voiceModalIn 0.3s cubic-bezier(0.34,1.08,0.64,1) both;
      }
      @keyframes voiceModalIn {
        from { opacity: 0; transform: translateY(16px) scale(0.96); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }
      .orb-voice-modal__header {
        display: flex; align-items: center; justify-content: space-between;
        padding: 14px 16px 0;
      }
      .orb-voice-modal__title {
        font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary);
      }
      .orb-voice-modal__close {
        background: none; border: none; cursor: pointer; padding: 5px;
        border-radius: 8px; color: var(--color-text-muted);
        display: flex; align-items: center; justify-content: center;
        transition: background 0.12s, color 0.12s;
      }
      .orb-voice-modal__close:hover { background: var(--color-bg-secondary); color: var(--color-text-primary); }
      .orb-voice-modal app-voice-recorder { display: block; padding: 12px 16px 16px; }
      .orb-voice-modal app-voice-recorder .vr-wrap { border: none; background: transparent; padding: 0; }

      .orb-voice-modal__uploading {
        display: flex; align-items: center; gap: 8px;
        padding: 0 16px 14px; font-size: 0.8125rem; color: var(--color-text-muted);
      }
      .orb-spinner {
        width: 14px; height: 14px; border: 2px solid var(--color-border);
        border-top-color: #FF5C5C; border-radius: 50%;
        animation: spin 0.7s linear infinite; flex-shrink: 0;
      }
      @keyframes spin { to { transform: rotate(360deg); } }

      /* ── Action Label Tooltips ── */
      .orb-action-label {
        position: fixed;
        z-index: 51;
        font-size: 0.6875rem;
        font-weight: 700;
        color: #fff;
        background: rgba(15,23,42,0.9);
        backdrop-filter: blur(8px);
        padding: 4px 9px;
        border-radius: 7px;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        transform: translateY(4px);
        transition: opacity 0.15s ease, transform 0.15s ease;
        letter-spacing: -0.01em;
      }
      .orb-action-label--visible {
        opacity: 1;
        transform: translateY(0);
      }
    </style>
  `,
})
export class FloatingOrbComponent {
  private readonly qc      = inject(QuickCaptureService);
  private readonly router  = inject(Router);
  private readonly toast   = inject(ToastService);
  private readonly noteSvc = inject(NotesService);
  private readonly attSvc  = inject(AttachmentService);
  private readonly aiPanel    = inject(AiChatPanelService);
  private readonly quickNote  = inject(QuickNoteService);
  private readonly docScanner = inject(DocScannerService);

  readonly isOpen         = signal(false);
  readonly hoveredAction  = signal<string | null>(null);
  readonly showVoiceModal = signal(false);
  readonly isUploading    = signal(false);

  readonly actions = ORB_ACTIONS;

  /** Bottom position of orb centre in px from bottom */
  private readonly ORB_BOTTOM = 80 + 27; // bottom + half-height

  toggle(): void { this.isOpen.update(v => !v); }
  close():  void { this.isOpen.set(false); this.hoveredAction.set(null); }

  closeVoiceModal(): void { this.showVoiceModal.set(false); }

  onVoiceRecorded(file: File): void {
    this.isUploading.set(true);
    const label = `Voice Note — ${new Date().toLocaleString()}`;
    this.noteSvc.create({ content: label, color: '#FEF08A' }).pipe(
      switchMap(note => this.attSvc.upload('note', note._id, file))
    ).subscribe({
      next: () => {
        this.isUploading.set(false);
        this.showVoiceModal.set(false);
        this.toast.success('🎤 Voice note saved');
      },
      error: () => {
        this.isUploading.set(false);
        this.toast.error('Failed to save voice note — please try again');
      },
    });
  }

  handleAction(id: string): void {
    this.close();
    switch (id) {
      case 'expense': this.qc.open(); break;
      case 'income':  void this.router.navigate(['/income/new']); break;
      case 'ai':      this.aiPanel.open(); break;
      case 'note':    this.quickNote.open(); break;
      case 'voice':   this.showVoiceModal.set(true); break;
      case 'scan':    this.docScanner.open(); break;
    }
  }

  /** Label positioning: slightly offset from action button, pointing inward */
  labelRight(action: OrbAction): string {
    // right edge = window.innerWidth - (right offset of orb centre) + (-tx) + some padding
    const orbRightCenter = 20 + 27; // right:20 + half-width
    const actionRightFromRight = orbRightCenter - action.tx;
    return (actionRightFromRight + 50) + 'px';
  }

  labelBottom(action: OrbAction): string {
    return (this.ORB_BOTTOM - action.ty - 14) + 'px';
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;
    if (e.key === 'q' || e.key === 'Q') { e.preventDefault(); this.qc.toggle(); }
    if (e.key === 'Escape' && this.isOpen()) { this.close(); }
  }
}

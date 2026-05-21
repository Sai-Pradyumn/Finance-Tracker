import {
  Component, inject, signal, computed, HostListener, ViewChild, ElementRef, AfterViewInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NotesService } from '../../../features/notes/notes.service';
import { ToastService } from '../../../core/services/toast.service';
import { QuickNoteService } from '../../../core/services/quick-note.service';

const NOTE_COLORS = [
  '#FEF08A', '#BBF7D0', '#BFDBFE', '#FED7AA', '#F9A8D4', '#E9D5FF',
];

@Component({
  selector: 'app-quick-note-modal',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (isOpen()) {
      <!-- Backdrop -->
      <div class="qnm-backdrop" (click)="close()"></div>

      <!-- Modal -->
      <div class="qnm-modal" [style.background]="selectedColor()">
        <!-- Header -->
        <div class="qnm-header" [style.background]="darken(selectedColor())">
          <span class="qnm-title">📝 Quick Note</span>
          <button class="qnm-close" (click)="close()" title="Close (Esc)">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <!-- Color picker -->
        <div class="qnm-colors">
          @for (color of NOTE_COLORS; track color) {
            <button type="button" class="qnm-color-dot"
              [style.background]="color"
              [style.outline]="selectedColor() === color ? '2px solid rgba(0,0,0,0.45)' : 'none'"
              style="outline-offset:2px;"
              (click)="selectedColor.set(color)">
            </button>
          }
        </div>

        <!-- Textarea -->
        <textarea #textareaEl
          class="qnm-textarea"
          placeholder="Write something…"
          [(ngModel)]="content"
          (keydown.meta.enter)="save()"
          (keydown.control.enter)="save()"
          rows="5">
        </textarea>

        <!-- Footer -->
        <div class="qnm-footer">
          <span class="qnm-hint">⌘↵ to save</span>
          <button class="qnm-save"
            [disabled]="!content.trim() || isSaving()"
            [style.opacity]="!content.trim() || isSaving() ? '0.45' : '1'"
            (click)="save()">
            @if (isSaving()) {
              <span class="qnm-spinner"></span>
            }
            Save Note
          </button>
        </div>
      </div>
    }

    <style>
      .qnm-backdrop {
        position: fixed; inset: 0; z-index: 54;
        background: rgba(0,0,0,0.35);
        backdrop-filter: blur(3px);
        animation: qnmFadeIn 0.18s ease both;
      }
      .qnm-modal {
        position: fixed; z-index: 55;
        bottom: 148px; right: 20px;
        width: 320px; max-width: calc(100vw - 40px);
        border-radius: 18px;
        box-shadow: 0 24px 64px rgba(0,0,0,0.22), 0 2px 8px rgba(0,0,0,0.12);
        overflow: hidden;
        animation: qnmSlideIn 0.28s cubic-bezier(0.34,1.08,0.64,1) both;
        display: flex; flex-direction: column;
      }
      @keyframes qnmFadeIn  { from { opacity: 0; } to { opacity: 1; } }
      @keyframes qnmSlideIn {
        from { opacity: 0; transform: translateY(14px) scale(0.96); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }
      .qnm-header {
        display: flex; align-items: center; justify-content: space-between;
        padding: 10px 14px;
      }
      .qnm-title { font-size: 0.8125rem; font-weight: 700; color: rgba(0,0,0,0.7); }
      .qnm-close {
        background: rgba(0,0,0,0.12); border: none; cursor: pointer;
        width: 22px; height: 22px; border-radius: 6px;
        display: flex; align-items: center; justify-content: center;
        color: rgba(0,0,0,0.5); transition: background 0.12s, color 0.12s;
      }
      .qnm-close:hover { background: rgba(0,0,0,0.2); color: rgba(0,0,0,0.8); }
      .qnm-colors {
        display: flex; gap: 8px; padding: 10px 14px 0;
      }
      .qnm-color-dot {
        width: 18px; height: 18px; border-radius: 50%; border: none; cursor: pointer;
        transition: transform 0.12s;
      }
      .qnm-color-dot:hover { transform: scale(1.2); }
      .qnm-textarea {
        margin: 10px 14px 0;
        background: rgba(255,255,255,0.55);
        border: 1px solid rgba(0,0,0,0.1);
        border-radius: 12px;
        padding: 10px 12px;
        font-size: 0.875rem;
        line-height: 1.6;
        color: #1f2937;
        font-family: inherit;
        resize: none;
        outline: none;
        width: calc(100% - 28px);
        transition: border-color 0.12s, background 0.12s;
      }
      .qnm-textarea:focus { border-color: rgba(0,0,0,0.25); background: rgba(255,255,255,0.75); }
      .qnm-footer {
        display: flex; align-items: center; justify-content: space-between;
        padding: 10px 14px 14px;
      }
      .qnm-hint { font-size: 0.6875rem; color: rgba(0,0,0,0.38); font-weight: 500; }
      .qnm-save {
        display: flex; align-items: center; gap: 6px;
        padding: 7px 16px; border-radius: 10px; border: none; cursor: pointer;
        background: rgba(0,0,0,0.18); color: rgba(0,0,0,0.72);
        font-size: 0.8125rem; font-weight: 700;
        transition: background 0.12s, opacity 0.12s;
      }
      .qnm-save:not(:disabled):hover { background: rgba(0,0,0,0.26); }
      .qnm-spinner {
        width: 12px; height: 12px; border: 2px solid rgba(0,0,0,0.2);
        border-top-color: rgba(0,0,0,0.6); border-radius: 50%;
        animation: qnmSpin 0.7s linear infinite;
      }
      @keyframes qnmSpin { to { transform: rotate(360deg); } }
    </style>
  `,
})
export class QuickNoteModalComponent implements AfterViewInit {
  private readonly noteSvc = inject(NotesService);
  private readonly toast   = inject(ToastService);
  readonly svc             = inject(QuickNoteService);

  @ViewChild('textareaEl') textareaEl?: ElementRef<HTMLTextAreaElement>;

  readonly isOpen       = this.svc.isOpen;
  readonly NOTE_COLORS  = NOTE_COLORS;
  readonly selectedColor = signal(NOTE_COLORS[0]);
  readonly isSaving     = signal(false);
  content = '';

  ngAfterViewInit(): void {}

  close(): void {
    this.svc.close();
    this.content = '';
  }

  save(): void {
    const text = this.content.trim();
    if (!text || this.isSaving()) return;
    this.isSaving.set(true);
    this.noteSvc.create({
      content: text,
      color: this.selectedColor(),
      posX: Math.floor(40 + Math.random() * 500),
      posY: Math.floor(40 + Math.random() * 300),
      width: 220,
      isPinned: false,
    }).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.toast.success('📝 Note saved');
        this.close();
      },
      error: () => {
        this.isSaving.set(false);
        this.toast.error('Failed to save note');
      },
    });
  }

  darken(hex: string): string {
    try {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgba(${Math.max(0,r-20)},${Math.max(0,g-20)},${Math.max(0,b-20)},0.4)`;
    } catch { return 'rgba(0,0,0,0.08)'; }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { if (this.isOpen()) this.close(); }
}

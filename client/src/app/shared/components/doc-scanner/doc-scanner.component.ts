import {
  Component, inject, signal, ViewChild, ElementRef, HostListener,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DocScannerService } from '../../../core/services/doc-scanner.service';
import { NotesService } from '../../../features/notes/notes.service';
import { AttachmentService } from '../../../features/attachments/attachment.service';
import { ToastService } from '../../../core/services/toast.service';

type ScanStep = 'capture' | 'scanning' | 'review' | 'saving';

@Component({
  selector: 'app-doc-scanner',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (isOpen()) {
      <!-- Backdrop -->
      <div class="ds-backdrop" (click)="close()"></div>

      <!-- Modal -->
      <div class="ds-modal" (click)="$event.stopPropagation()">

        <!-- Header -->
        <div class="ds-header">
          <div class="flex items-center gap-2">
            <span style="font-size:1.1rem;">📷</span>
            <span class="ds-title">Document Scanner</span>
          </div>
          <button class="ds-close" (click)="close()">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <!-- Step: capture -->
        @if (step() === 'capture') {
          <div class="ds-body ds-body--center">
            <div class="ds-scan-icon">📄</div>
            <p class="ds-body-title">Capture a document</p>
            <p class="ds-body-sub">Take a photo or upload an image — we'll extract the text using OCR</p>

            <input #fileInput type="file" accept="image/*" capture="environment"
              style="display:none;"
              (change)="onFileSelected($event)" />

            <div class="ds-capture-actions">
              <button class="ds-btn ds-btn--primary" (click)="fileInput.click()">
                📷 Camera / Upload
              </button>
            </div>

            <p class="ds-tip">Tip: Best results with flat, well-lit documents</p>
          </div>
        }

        <!-- Step: scanning -->
        @if (step() === 'scanning') {
          <div class="ds-body ds-body--center">
            @if (previewUrl()) {
              <img [src]="previewUrl()!" class="ds-preview-img" alt="Scanning…" />
            }
            <div class="ds-scan-bar"></div>
            <p class="ds-body-title">Scanning…</p>
            <p class="ds-body-sub">{{ ocrProgress() > 0 ? ocrProgress() + '%' : 'Initialising OCR engine…' }}</p>
            <div class="ds-progress">
              <div class="ds-progress-fill" [style.width.%]="ocrProgress()"></div>
            </div>
          </div>
        }

        <!-- Step: review -->
        @if (step() === 'review') {
          <div class="ds-body">
            @if (previewUrl()) {
              <img [src]="previewUrl()!" class="ds-preview-img ds-preview-img--small" alt="Scanned document" />
            }
            <label class="ds-label">Extracted Text</label>
            <textarea class="ds-textarea" [(ngModel)]="extractedText" rows="8"
              placeholder="Extracted text will appear here — edit if needed…"></textarea>

            <label class="ds-label">Save as</label>
            <div class="ds-save-type">
              <button class="ds-save-btn" [class.ds-save-btn--active]="saveAs() === 'note'" (click)="saveAs.set('note')">
                📝 Note
              </button>
              <button class="ds-save-btn" [class.ds-save-btn--active]="saveAs() === 'attachment'" (click)="saveAs.set('attachment')">
                📎 Attachment only
              </button>
            </div>

            <div class="ds-footer">
              <button class="ds-btn ds-btn--ghost" (click)="reset()">← Rescan</button>
              <button class="ds-btn ds-btn--primary" (click)="save()"
                [disabled]="!extractedText.trim() && saveAs() === 'note'">
                Save
              </button>
            </div>
          </div>
        }

        <!-- Step: saving -->
        @if (step() === 'saving') {
          <div class="ds-body ds-body--center">
            <div class="ds-spinner"></div>
            <p class="ds-body-title">Saving…</p>
          </div>
        }

      </div>
    }

    <style>
      .ds-backdrop {
        position: fixed; inset: 0; z-index: 58;
        background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);
        animation: dsFadeIn 0.2s ease both;
      }
      .ds-modal {
        position: fixed; z-index: 59;
        top: 50%; left: 50%; transform: translate(-50%, -50%);
        width: 400px; max-width: calc(100vw - 32px); max-height: 90vh; overflow-y: auto;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: 20px;
        box-shadow: 0 32px 80px rgba(0,0,0,0.3);
        animation: dsSlideIn 0.3s cubic-bezier(0.34,1.08,0.64,1) both;
      }
      @keyframes dsFadeIn  { from { opacity: 0; } to { opacity: 1; } }
      @keyframes dsSlideIn {
        from { opacity: 0; transform: translate(-50%, calc(-50% + 16px)) scale(0.96); }
        to   { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      }
      .ds-header {
        display: flex; align-items: center; justify-content: space-between;
        padding: 16px 18px 0;
      }
      .ds-title {
        font-size: 0.9375rem; font-weight: 700; color: var(--color-text-primary);
      }
      .ds-close {
        background: var(--color-bg-secondary); border: none; cursor: pointer;
        width: 26px; height: 26px; border-radius: 8px;
        display: flex; align-items: center; justify-content: center;
        color: var(--color-text-muted); transition: background 0.12s;
      }
      .ds-close:hover { background: var(--color-border); }
      .ds-body {
        padding: 16px 18px 20px; display: flex; flex-direction: column; gap: 12px;
      }
      .ds-body--center { align-items: center; text-align: center; padding-top: 24px; }
      .ds-scan-icon { font-size: 3rem; }
      .ds-body-title {
        font-size: 0.9375rem; font-weight: 700; color: var(--color-text-primary);
        margin: 0;
      }
      .ds-body-sub { font-size: 0.8125rem; color: var(--color-text-muted); margin: 0; max-width: 280px; }
      .ds-capture-actions { display: flex; gap: 8px; }
      .ds-tip { font-size: 0.6875rem; color: var(--color-text-muted); }
      .ds-btn {
        display: flex; align-items: center; gap: 6px;
        padding: 9px 20px; border-radius: 12px; border: none; cursor: pointer;
        font-size: 0.875rem; font-weight: 700; transition: all 0.12s;
      }
      .ds-btn--primary {
        background: linear-gradient(135deg, #FF5C5C, #c026d3);
        color: #fff; box-shadow: 0 4px 16px rgba(255,92,92,0.3);
      }
      .ds-btn--primary:disabled { opacity: 0.45; cursor: not-allowed; }
      .ds-btn--ghost {
        background: var(--color-bg-secondary); color: var(--color-text-muted);
        border: 1px solid var(--color-border);
      }
      .ds-btn--ghost:hover { color: var(--color-text-primary); }

      /* Scanning animation */
      .ds-scan-bar {
        width: 200px; height: 3px; border-radius: 2px;
        background: linear-gradient(90deg, transparent, #FF5C5C, transparent);
        animation: dsScanMove 1.5s ease-in-out infinite;
      }
      @keyframes dsScanMove { 0%,100% { transform: translateX(-100%); } 50% { transform: translateX(100%); } }
      .ds-progress {
        width: 200px; height: 6px; border-radius: 3px;
        background: var(--color-bg-secondary);
        overflow: hidden;
      }
      .ds-progress-fill {
        height: 100%; border-radius: 3px;
        background: linear-gradient(90deg, #FF5C5C, #c026d3);
        transition: width 0.3s ease;
      }

      .ds-preview-img {
        max-width: 100%; border-radius: 10px; border: 1px solid var(--color-border);
        max-height: 180px; object-fit: contain;
      }
      .ds-preview-img--small { max-height: 100px; }

      .ds-label {
        font-size: 0.75rem; font-weight: 700; color: var(--color-text-muted);
        text-transform: uppercase; letter-spacing: 0.06em;
      }
      .ds-textarea {
        width: 100%; padding: 10px 12px; border-radius: 12px;
        border: 1.5px solid var(--color-border); background: var(--color-bg);
        color: var(--color-text-primary); font-size: 0.875rem; line-height: 1.6;
        font-family: inherit; resize: vertical; outline: none; box-sizing: border-box;
      }
      .ds-textarea:focus { border-color: #FF5C5C; }
      .ds-save-type { display: flex; gap: 8px; }
      .ds-save-btn {
        flex: 1; padding: 8px 12px; border-radius: 10px;
        border: 1.5px solid var(--color-border); background: var(--color-bg);
        color: var(--color-text-muted); font-size: 0.8125rem; font-weight: 600;
        cursor: pointer; transition: all 0.12s;
      }
      .ds-save-btn--active {
        border-color: #FF5C5C; color: #FF5C5C; background: rgba(255,92,92,0.08);
      }
      .ds-footer { display: flex; align-items: center; justify-content: space-between; margin-top: 4px; }

      .ds-spinner {
        width: 36px; height: 36px; border: 3px solid var(--color-border);
        border-top-color: #FF5C5C; border-radius: 50%;
        animation: dsSpin 0.7s linear infinite;
      }
      @keyframes dsSpin { to { transform: rotate(360deg); } }
    </style>
  `,
})
export class DocScannerComponent {
  private readonly noteSvc   = inject(NotesService);
  private readonly attSvc    = inject(AttachmentService);
  private readonly toast     = inject(ToastService);
  readonly svc               = inject(DocScannerService);

  @ViewChild('fileInput') fileInputRef?: ElementRef<HTMLInputElement>;

  readonly isOpen      = this.svc.isOpen;
  readonly step        = signal<ScanStep>('capture');
  readonly previewUrl  = signal<string | null>(null);
  readonly ocrProgress = signal(0);
  readonly saveAs      = signal<'note' | 'attachment'>('note');

  extractedText = '';
  private capturedFile: File | null = null;

  close(): void { this.svc.close(); this.reset(); }

  reset(): void {
    this.step.set('capture');
    this.extractedText = '';
    this.ocrProgress.set(0);
    if (this.previewUrl()) { URL.revokeObjectURL(this.previewUrl()!); }
    this.previewUrl.set(null);
    this.capturedFile = null;
  }

  onFileSelected(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.capturedFile = file;
    this.previewUrl.set(URL.createObjectURL(file));
    this.startOcr(file);
    if (this.fileInputRef) this.fileInputRef.nativeElement.value = '';
  }

  private async startOcr(file: File): Promise<void> {
    this.step.set('scanning');
    this.ocrProgress.set(0);
    try {
      const Tesseract = await import('tesseract.js');
      const result = await Tesseract.recognize(file, 'eng', {
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') {
            this.ocrProgress.set(Math.round(m.progress * 100));
          }
        },
      });
      this.extractedText = result.data.text.trim();
      this.ocrProgress.set(100);
      this.step.set('review');
    } catch {
      this.toast.error('OCR failed — you can still type the text manually');
      this.extractedText = '';
      this.step.set('review');
    }
  }

  save(): void {
    this.step.set('saving');
    const file = this.capturedFile;

    if (this.saveAs() === 'note') {
      this.noteSvc.create({
        content: this.extractedText,
        color: '#BFDBFE',
        posX: Math.floor(60 + Math.random() * 400),
        posY: Math.floor(60 + Math.random() * 300),
        width: 260,
        isPinned: false,
      }).subscribe({
        next: (note) => {
          if (file) {
            this.attSvc.upload('note', note._id, file).subscribe();
          }
          this.toast.success('📄 Document saved as note');
          this.close();
        },
        error: () => {
          this.toast.error('Failed to save note');
          this.step.set('review');
        },
      });
    } else {
      if (!file) { this.toast.error('No file captured'); this.step.set('review'); return; }
      this.noteSvc.create({
        content: `📷 Scanned document — ${new Date().toLocaleString()}`,
        color: '#BFDBFE',
        posX: Math.floor(60 + Math.random() * 400),
        posY: Math.floor(60 + Math.random() * 300),
        width: 220,
        isPinned: false,
      }).subscribe({
        next: (note) => {
          this.attSvc.upload('note', note._id, file).subscribe({
            next: () => {
              this.toast.success('📎 Document saved as attachment');
              this.close();
            },
            error: () => { this.toast.error('Failed to upload file'); this.step.set('review'); },
          });
        },
        error: () => { this.toast.error('Failed to save'); this.step.set('review'); },
      });
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { if (this.isOpen()) this.close(); }
}

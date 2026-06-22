import {
  Component, inject, input, signal, OnInit, computed, output,
} from '@angular/core';
import {
  AttachmentService, Attachment, AttachmentEntityType,
} from '../../../features/attachments/attachment.service';
import { ToastService } from '../../../core/services/toast.service';
import { MediaPreviewComponent, MediaFile } from '../media-preview/media-preview.component';

@Component({
  selector: 'app-attachment-uploader',
  standalone: true,
  imports: [MediaPreviewComponent],
  template: `
    <div class="att-section">
      <div class="att-header">
        <span class="att-label">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin-right:5px;">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/>
          </svg>
          Attachments
        </span>
        <span class="att-count">{{ attachments().length }}</span>
      </div>

      <!-- Search + bulk actions -->
      @if (attachments().length > 1) {
        <div class="att-toolbar">
          <input
            [value]="searchFilter()"
            (input)="searchFilter.set($any($event.target).value)"
            placeholder="Filter files…"
            class="att-search"
          />
          @if (hasSelection()) {
            <button class="att-bulk-del" (click)="bulkDelete()" [disabled]="isBulkDeleting()">
              @if (isBulkDeleting()) { <span class="att-spin"></span> } @else { 🗑 }
              Delete ({{ selectedIds().size }})
            </button>
          }
        </div>
      }

      <!-- Upload zone -->
      <div class="att-dropzone"
        [class.att-dropzone--active]="isDragging()"
        (click)="fileInput.click()"
        (dragover)="$event.preventDefault(); isDragging.set(true)"
        (dragleave)="isDragging.set(false)"
        (drop)="onDrop($event)">

        @if (isUploading()) {
          <div class="att-uploading">
            <div class="att-spinner"></div>
            <span>Uploading…</span>
          </div>
        } @else {
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--color-text-muted);">
            <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/>
          </svg>
          <span class="att-dropzone__text">Drop file or click to attach</span>
          <span class="att-dropzone__hint">Images, PDF, Audio, Video, Docs · max 50 MB</span>
        }
      </div>
      <input #fileInput type="file" accept="image/*,application/pdf,audio/*,video/*,.doc,.docx,.xls,.xlsx,.txt" style="display:none;" (change)="onFileChange($event)" />

      <!-- File list -->
      @if (attachments().length > 0) {
        <div class="att-list">
          @for (att of filteredAttachments(); track att._id) {
            <div class="att-item" [class.att-item--selected]="selectedIds().has(att._id)">
              <!-- Checkbox -->
              <input type="checkbox"
                class="att-checkbox"
                [checked]="selectedIds().has(att._id)"
                (change)="toggleSelect(att._id)"
              />
              <div class="att-item__icon" [class.att-item__icon--img]="svc.isImage(att.mimeType)" (click)="preview(att)">
                @if (svc.isImage(att.mimeType)) {
                  <img [src]="svc.resolveUrl(att.url)" [alt]="att.originalName" class="att-thumb" />
                } @else {
                  <span style="font-size:1.1rem;">{{ attIcon(att.mimeType) }}</span>
                }
              </div>
              <div class="att-item__info" (click)="preview(att)">
                <span class="att-item__name">{{ att.originalName }}</span>
                <span class="att-item__size">{{ svc.formatSize(att.size) }} · {{ attTypeLabel(att.mimeType) }}</span>
              </div>
              <button class="att-item__del" (click)="remove(att)" title="Remove">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          }
        </div>
      }

      <!-- Rich media preview -->
      <app-media-preview
        [file]="previewMediaFile()"
        (closed)="previewAtt.set(null)"
      />
    </div>
  `,
  styles: [`
    .att-section { display: flex; flex-direction: column; gap: 10px; }
    .att-header { display: flex; align-items: center; gap: 8px; }
    .att-label { font-size: 0.8125rem; font-weight: 600; color: var(--color-text-secondary); }
    .att-count {
      font-size: 0.625rem; font-weight: 700; padding: 1px 6px;
      border-radius: 999px; background: var(--color-bg-secondary);
      color: var(--color-text-muted);
    }

    .att-dropzone {
      border: 2px dashed var(--color-border);
      border-radius: 12px;
      padding: 18px;
      display: flex; flex-direction: column; align-items: center; gap: 6px;
      cursor: pointer;
      transition: border-color 0.15s, background 0.15s;
    }
    .att-dropzone:hover, .att-dropzone--active {
      border-color: #FF5C5C;
      background: rgba(255,92,92,0.04);
    }
    .att-dropzone__text { font-size: 0.8125rem; color: var(--color-text-secondary); font-weight: 500; }
    .att-dropzone__hint { font-size: 0.6875rem; color: var(--color-text-muted); }

    .att-uploading { display: flex; align-items: center; gap: 10px; font-size: 0.8125rem; color: var(--color-text-muted); }
    .att-spinner {
      width: 16px; height: 16px; border: 2px solid var(--color-border);
      border-top-color: #FF5C5C; border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    .att-toolbar {
      display: flex; align-items: center; gap: 8px;
    }
    .att-search {
      flex: 1; padding: 6px 10px; border-radius: 8px;
      border: 1px solid var(--color-border); background: var(--color-bg);
      font-size: 0.8125rem; outline: none; color: var(--color-text-primary);
      transition: border-color 0.12s;
    }
    .att-search:focus { border-color: rgba(255,92,92,0.4); }
    .att-bulk-del {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 6px 10px; border-radius: 8px; border: none; cursor: pointer;
      background: rgba(239,68,68,0.1); color: #EF4444;
      font-size: 0.75rem; font-weight: 600; transition: background 0.12s;
      white-space: nowrap;
    }
    .att-bulk-del:hover:not(:disabled) { background: rgba(239,68,68,0.18); }
    .att-bulk-del:disabled { opacity: 0.6; cursor: not-allowed; }
    .att-spin {
      width: 12px; height: 12px; border: 2px solid rgba(239,68,68,0.3);
      border-top-color: #EF4444; border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }

    .att-list { display: flex; flex-direction: column; gap: 6px; }
    .att-item {
      display: flex; align-items: center; gap: 10px;
      padding: 8px 10px; border-radius: 10px;
      border: 1px solid var(--color-border);
      background: var(--color-surface);
      transition: border-color 0.12s, background 0.12s;
    }
    .att-item:hover { border-color: rgba(255,92,92,0.3); }
    .att-item--selected {
      border-color: rgba(255,92,92,0.4) !important;
      background: rgba(255,92,92,0.04) !important;
    }
    .att-checkbox {
      width: 14px; height: 14px; flex-shrink: 0; cursor: pointer;
      accent-color: #FF5C5C;
    }

    .att-item__icon {
      width: 32px; height: 32px; border-radius: 7px;
      background: var(--color-bg-secondary);
      display: flex; align-items: center; justify-content: center;
      overflow: hidden; flex-shrink: 0;
      color: var(--color-text-muted);
    }
    .att-item__icon--img { cursor: zoom-in; }
    .att-thumb { width: 100%; height: 100%; object-fit: cover; }

    .att-item__info { flex: 1; min-width: 0; cursor: pointer; }
    .att-item__name {
      font-size: 0.8125rem; font-weight: 500; color: var(--color-text-primary);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;
    }
    .att-item__size { font-size: 0.6875rem; color: var(--color-text-muted); }

    .att-item__del {
      background: none; border: none; cursor: pointer; padding: 5px;
      border-radius: 6px; color: var(--color-text-muted);
      display: flex; transition: color 0.12s, background 0.12s;
    }
    .att-item__del:hover { color: #EF4444; background: rgba(239,68,68,0.08); }

    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes spin   { to   { transform: rotate(360deg); } }
  `],
})
export class AttachmentUploaderComponent implements OnInit {
  readonly svc = inject(AttachmentService);
  private readonly toast = inject(ToastService);

  readonly entityType = input.required<AttachmentEntityType>();
  readonly entityId   = input.required<string>();

  readonly uploaded = output<Attachment>();

  readonly attachments = signal<Attachment[]>([]);
  readonly isUploading = signal(false);
  readonly isDragging  = signal(false);
  readonly previewAtt  = signal<Attachment | null>(null);
  readonly searchFilter = signal('');
  readonly selectedIds  = signal<Set<string>>(new Set());
  readonly isBulkDeleting = signal(false);

  readonly filteredAttachments = computed(() => {
    const q = this.searchFilter().toLowerCase();
    if (!q) return this.attachments();
    return this.attachments().filter(a =>
      a.originalName.toLowerCase().includes(q) || this.attTypeLabel(a.mimeType).toLowerCase().includes(q)
    );
  });

  readonly hasSelection = computed(() => this.selectedIds().size > 0);

  readonly previewMediaFile = computed<MediaFile | null>(() => {
    const att = this.previewAtt();
    if (!att) return null;
    return { url: this.svc.resolveUrl(att.url), name: att.originalName, mimeType: att.mimeType, size: att.size };
  });

  ngOnInit(): void {
    if (this.entityId()) this.load();
  }

  private load(): void {
    this.svc.getByEntity(this.entityType(), this.entityId()).subscribe({
      next: atts => this.attachments.set(atts),
    });
  }

  onFileChange(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.uploadFile(file);
    (event.target as HTMLInputElement).value = '';
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) this.uploadFile(file);
  }

  private uploadFile(file: File): void {
    if (file.size > 50 * 1024 * 1024) {
      this.toast.error('File too large — maximum 50 MB allowed');
      return;
    }
    this.isUploading.set(true);
    this.svc.upload(this.entityType(), this.entityId(), file).subscribe({
      next: att => {
        this.attachments.update(a => [att, ...a]);
        this.isUploading.set(false);
        this.uploaded.emit(att);
        this.toast.success(`Attached: ${file.name}`);
      },
      error: () => {
        this.isUploading.set(false);
        this.toast.error('Upload failed — please try again');
      },
    });
  }

  remove(att: Attachment): void {
    this.svc.delete(att._id).subscribe({
      next: () => {
        this.attachments.update(a => a.filter(x => x._id !== att._id));
        this.selectedIds.update(s => { const n = new Set(s); n.delete(att._id); return n; });
      },
      error: () => this.toast.error('Failed to remove attachment — please try again'),
    });
  }

  toggleSelect(id: string): void {
    this.selectedIds.update(s => {
      const n = new Set(s);
      if (n.has(id)) { n.delete(id); } else { n.add(id); }
      return n;
    });
  }

  bulkDelete(): void {
    const ids = [...this.selectedIds()];
    if (!ids.length) return;
    this.isBulkDeleting.set(true);
    let done = 0;
    for (const id of ids) {
      this.svc.delete(id).subscribe({
        next: () => {
          this.attachments.update(a => a.filter(x => x._id !== id));
          done++;
          if (done === ids.length) {
            this.selectedIds.set(new Set());
            this.isBulkDeleting.set(false);
            this.toast.success(`Deleted ${ids.length} attachment${ids.length > 1 ? 's' : ''}`);
          }
        },
        error: () => { done++; if (done === ids.length) this.isBulkDeleting.set(false); },
      });
    }
  }

  preview(att: Attachment): void {
    this.previewAtt.set(att);
  }

  attIcon(mimeType: string): string {
    if (mimeType.startsWith('audio/')) return '🎵';
    if (mimeType.startsWith('video/')) return '🎬';
    if (mimeType === 'application/pdf') return '📄';
    return '📎';
  }

  attTypeLabel(mimeType: string): string {
    if (mimeType.startsWith('image/')) return 'Image';
    if (mimeType.startsWith('audio/')) return 'Audio';
    if (mimeType.startsWith('video/')) return 'Video';
    if (mimeType === 'application/pdf') return 'PDF';
    return 'File';
  }
}

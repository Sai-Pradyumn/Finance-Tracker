import {
  Component, inject, signal, computed, OnInit, HostListener, AfterViewChecked, ElementRef, ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NotesService, Note } from './notes.service';
import { ToastService } from '../../core/services/toast.service';
import { BookmarkService } from '../../core/services/bookmark.service';
import { AttachmentUploaderComponent } from '../../shared/components/attachment-uploader/attachment-uploader.component';
import { VoiceRecorderComponent } from '../../shared/components/voice-recorder/voice-recorder.component';
import { AttachmentService } from '../attachments/attachment.service';

const NOTE_COLORS = [
  '#FEF08A', // yellow
  '#BBF7D0', // green
  '#BFDBFE', // blue
  '#FED7AA', // orange
  '#F9A8D4', // pink
  '#E9D5FF', // purple
];

@Component({
  selector: 'app-notes',
  standalone: true,
  imports: [AttachmentUploaderComponent, VoiceRecorderComponent, FormsModule],
  template: `
    <div class="space-y-4">

      <!-- Header -->
      <div class="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p style="font-size:0.7rem;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:#FF5C5C;margin-bottom:4px;">Workspace</p>
          <h1 style="font-family:'Syne',sans-serif;font-weight:800;font-size:1.75rem;color:var(--color-text-primary);letter-spacing:-0.03em;line-height:1.1;">
            Sticky Notes
          </h1>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <!-- Search -->
          <div style="position:relative;">
            <svg style="position:absolute;left:9px;top:50%;transform:translateY(-50%);color:var(--color-text-muted);" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
              placeholder="Search notes…"
              style="padding:7px 10px 7px 28px;border-radius:10px;border:1px solid var(--color-border);background:var(--color-surface);font-size:0.8125rem;outline:none;width:160px;color:var(--color-text-primary);"
            />
          </div>

          <!-- Bookmarked filter -->
          <button type="button"
            (click)="showBookmarkedOnly.set(!showBookmarkedOnly())"
            [style.background]="showBookmarkedOnly() ? 'rgba(139,92,246,0.12)' : 'var(--color-surface)'"
            [style.color]="showBookmarkedOnly() ? '#8b5cf6' : 'var(--color-text-muted)'"
            [style.border]="showBookmarkedOnly() ? '1px solid rgba(139,92,246,0.3)' : '1px solid var(--color-border)'"
            style="padding:7px 10px;border-radius:10px;font-size:0.8125rem;font-weight:600;cursor:pointer;transition:all 0.12s;"
            title="Show bookmarked only">
            🔖 Bookmarked
          </button>

          <!-- Color palette for new note -->
          <div class="flex items-center gap-1.5 p-1.5 rounded-xl"
            style="background:var(--color-surface);border:1px solid var(--color-border);">
            @for (color of NOTE_COLORS; track color) {
              <button type="button"
                class="w-5 h-5 rounded-full transition-all"
                [style.background]="color"
                [style.outline]="selectedColor() === color ? '2px solid #FF5C5C' : 'none'"
                [style.outline-offset]="'2px'"
                (click)="selectedColor.set(color)">
              </button>
            }
          </div>
          <!-- Zoom controls -->
          <div class="flex items-center gap-1 rounded-xl overflow-hidden" style="border:1px solid var(--color-border);background:var(--color-surface);">
            <button type="button" (click)="zoomOut()" title="Zoom out (−)" style="padding:7px 10px;border:none;background:none;cursor:pointer;color:var(--color-text-muted);font-size:1rem;line-height:1;transition:color 0.1s;" onmouseenter="this.style.color='#FF5C5C'" onmouseleave="this.style.color=''">−</button>
            <span style="font-size:0.75rem;font-weight:700;color:var(--color-text-secondary);min-width:38px;text-align:center;">{{ zoomLabel() }}</span>
            <button type="button" (click)="zoomIn()" title="Zoom in (+)" style="padding:7px 10px;border:none;background:none;cursor:pointer;color:var(--color-text-muted);font-size:1rem;line-height:1;transition:color 0.1s;" onmouseenter="this.style.color='#FF5C5C'" onmouseleave="this.style.color=''">+</button>
            <button type="button" (click)="resetZoom()" title="Reset zoom" style="padding:7px 8px;border:none;background:none;cursor:pointer;color:var(--color-text-muted);font-size:0.6875rem;font-weight:600;border-left:1px solid var(--color-border);transition:color 0.1s;" onmouseenter="this.style.color='#FF5C5C'" onmouseleave="this.style.color=''">Reset</button>
          </div>

          <button (click)="addNote()"
            class="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-white transition-all"
            style="background:#FF5C5C;box-shadow:0 4px 16px rgba(255,92,92,0.3);">
            <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            New Note
          </button>
        </div>
      </div>

      <!-- Canvas tabs (named canvases) -->
      <div class="flex items-center gap-2 flex-wrap">
        @for (cv of canvases(); track cv.id) {
          <div
            class="canvas-tab"
            [class.canvas-tab--active]="activeCanvasId() === cv.id"
            (click)="switchCanvas(cv.id)"
            (dblclick)="startRenameCanvas(cv.id, cv.name, $event)"
            [title]="'Click to switch · Double-click to rename'">

            @if (editingCanvasId() === cv.id) {
              <!-- Inline rename input -->
              <input
                id="canvas-rename-input"
                type="text"
                [(ngModel)]="editingCanvasName"
                (keydown.enter)="commitCanvasRename()"
                (keydown.escape)="editingCanvasId.set(null)"
                (blur)="commitCanvasRename()"
                (click)="$event.stopPropagation()"
                style="background:transparent;border:none;outline:none;font-size:0.8125rem;font-weight:700;color:inherit;width:80px;max-width:120px;"
              />
            } @else {
              <span style="font-size:0.8125rem;">📋</span>
              <span>{{ cv.name }}</span>
            }

            @if (canvases().length > 1 && editingCanvasId() !== cv.id) {
              <span (click)="deleteCanvas(cv.id, $event)"
                class="canvas-tab__del"
                title="Remove canvas">✕</span>
            }
          </div>
        }
        <button type="button" (click)="addCanvas()"
          style="padding:5px 12px;border-radius:999px;font-size:0.8125rem;font-weight:600;cursor:pointer;border:1px dashed var(--color-border);background:none;color:var(--color-text-muted);transition:all 0.12s;"
          title="Add new canvas">
          + Canvas
        </button>
      </div>

      <!-- Canvas (scrollable + zoomable) -->
      <div
        #canvasWrapper
        class="relative w-full rounded-2xl"
        style="height:calc(100vh - 290px);min-height:450px;overflow:auto;background:var(--color-surface);border:1px solid var(--color-border);"
        (wheel)="onCanvasWheel($event)">

        <!-- Inner canvas (large virtual space) -->
        <div
          #canvas
          class="relative"
          [style.width.px]="canvasWidth"
          [style.height.px]="canvasHeight"
          [style.transform]="'scale(' + zoom() + ')'"
          style="transform-origin:top left;"
          (mouseup)="onCanvasMouseUp()"
          (mousemove)="onCanvasMouseMove($event)">

        <!-- Grid background -->
        <svg class="absolute inset-0 w-full h-full opacity-30 pointer-events-none" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="var(--color-border)" stroke-width="0.5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)"/>
        </svg>

        @if (isLoading()) {
          <div class="absolute inset-0 flex items-center justify-center" style="color:var(--color-text-muted);">
            <span class="w-6 h-6 border-2 rounded-full" style="border-color:var(--color-border);border-top-color:#FF5C5C;animation:spin 0.8s linear infinite;"></span>
          </div>
        }

        @if (!isLoading() && notes().length === 0) {
          <div class="absolute inset-0 flex flex-col items-center justify-center gap-3" style="color:var(--color-text-muted);">
            <div class="text-5xl">📝</div>
            <p class="text-sm font-semibold">No notes yet</p>
            <p class="text-xs">Click "New Note" to create your first sticky note</p>
          </div>
        }

        <!-- Sticky notes -->
        @for (note of filteredNotes(); track note._id) {
          <div
            class="absolute rounded-2xl shadow-lg select-none"
            [style.left.px]="note.posX"
            [style.top.px]="note.posY"
            [style.width.px]="note.width"
            [style.background]="note.color"
            [style.box-shadow]="draggingId() === note._id ? '0 20px 40px rgba(0,0,0,0.2)' : '0 4px 16px rgba(0,0,0,0.1)'"
            [style.z-index]="draggingId() === note._id ? '100' : (note.isPinned ? '10' : '5')"
            [style.transform]="draggingId() === note._id ? 'scale(1.02) rotate(-1deg)' : 'scale(1) rotate(0deg)'"
            style="transition: box-shadow 0.2s ease, transform 0.2s ease; overflow: hidden;">

            <!-- Drag handle header -->
            <div
              class="flex items-center justify-between px-3 py-2 cursor-grab active:cursor-grabbing"
              [style.background]="darken(note.color)"
              (mousedown)="startDrag($event, note)">
              <div class="flex items-center gap-1.5">
                <button type="button"
                  class="w-4 h-4 rounded-full flex items-center justify-center opacity-60 hover:opacity-100 transition-opacity"
                  [style.background]="note.isPinned ? '#FF5C5C' : 'rgba(0,0,0,0.15)'"
                  (click)="togglePin(note); $event.stopPropagation()"
                  [title]="note.isPinned ? 'Unpin' : 'Pin'">
                  <span style="font-size:8px;">📌</span>
                </button>
                <!-- Color dots -->
                @for (color of NOTE_COLORS; track color) {
                  <button type="button"
                    class="w-3 h-3 rounded-full opacity-60 hover:opacity-100 transition-opacity"
                    [style.background]="color"
                    [style.outline]="note.color === color ? '1.5px solid rgba(0,0,0,0.3)' : 'none'"
                    (click)="changeColor(note, color); $event.stopPropagation()">
                  </button>
                }
              </div>
              <div class="flex items-center gap-1">
                <!-- Bookmark -->
                <button type="button"
                  class="w-5 h-5 rounded-full flex items-center justify-center opacity-50 hover:opacity-100 transition-opacity"
                  [style.background]="bookmarkSvc.isBookmarked('note', note._id) ? 'rgba(139,92,246,0.2)' : 'rgba(0,0,0,0.12)'"
                  [style.opacity]="bookmarkSvc.isBookmarked('note', note._id) ? '1' : ''"
                  [title]="bookmarkSvc.isBookmarked('note', note._id) ? 'Remove bookmark' : 'Bookmark this note'"
                  (click)="toggleBookmark(note); $event.stopPropagation()">
                  <span style="font-size:7px;">🔖</span>
                </button>
                <!-- Attach / Voice toggle -->
                <button type="button"
                  class="w-5 h-5 rounded-full flex items-center justify-center opacity-50 hover:opacity-100 transition-opacity"
                  style="background:rgba(0,0,0,0.12);"
                  [title]="expandedNoteId() === note._id ? 'Close panel' : 'Attachments & Voice'"
                  (click)="toggleExpand(note._id); $event.stopPropagation()">
                  <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48"/>
                  </svg>
                </button>
                <button type="button"
                  class="w-5 h-5 rounded-full flex items-center justify-center opacity-50 hover:opacity-100 transition-opacity"
                  style="background:rgba(0,0,0,0.15);"
                  (click)="deleteNote(note._id); $event.stopPropagation()">
                  <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>
            </div>

            <!-- Rich Text Toolbar (visible when this note is focused) -->
            @if (focusedNoteId() === note._id) {
              <div class="note-toolbar" (mousedown)="$event.preventDefault()">
                <button type="button" class="note-tb-btn" (click)="fmt('bold')" title="Bold (Ctrl+B)"><b>B</b></button>
                <button type="button" class="note-tb-btn note-tb-btn--italic" (click)="fmt('italic')" title="Italic (Ctrl+I)"><i>I</i></button>
                <button type="button" class="note-tb-btn" (click)="fmt('underline')" title="Underline"><u>U</u></button>
                <div class="note-tb-sep"></div>
                <button type="button" class="note-tb-btn" (click)="fmtBlock('h2')" title="Heading">H</button>
                <button type="button" class="note-tb-btn" (click)="fmt('insertUnorderedList')" title="Bullet list">•</button>
                <button type="button" class="note-tb-btn" (click)="fmt('insertOrderedList')" title="Numbered list">1.</button>
                <div class="note-tb-sep"></div>
                <button type="button" class="note-tb-btn" (click)="fmt('removeFormat')" title="Clear formatting">✕</button>
              </div>
            }

            <!-- Rich content editor -->
            <div
              class="note-rich-editor"
              contenteditable="true"
              [attr.data-note-editor]="note._id"
              [attr.data-empty]="!note.content || note.content === '' || note.content === '<br>' ? '' : null"
              (focus)="focusedNoteId.set(note._id)"
              (blur)="onRichBlur(note, $event)"
              (input)="onRichInput(note, $event)"
              (mousedown)="$event.stopPropagation()"
              (keydown)="onRichKeydown($event, note)">
            </div>

            <!-- Expanded attachments/voice panel -->
            @if (expandedNoteId() === note._id) {
              <div class="note-expand-panel" (mousedown)="$event.stopPropagation()">
                @if (voiceNoteId() === note._id) {
                  <!-- Voice recorder inline -->
                  <app-voice-recorder (recorded)="attachVoiceToNote($event, note._id)" />
                  <button type="button" class="note-panel-close-btn" (click)="voiceNoteId.set(null)">Cancel voice</button>
                } @else {
                  <div class="note-panel-actions">
                    <button type="button" class="note-panel-btn" (click)="voiceNoteId.set(note._id)">
                      🎤 Record Voice
                    </button>
                    <button type="button" class="note-panel-btn" (click)="summarizeNote(note)">
                      🤖 AI Summarize
                    </button>
                    <label class="note-panel-btn" style="cursor:pointer;" title="Link to calendar date">
                      📅
                      <input type="date"
                        style="position:absolute;opacity:0;width:0;height:0;"
                        [value]="note.linkedDate ?? ''"
                        (change)="linkNoteToDate(note, $any($event.target).value)">
                    </label>
                    @if (note.linkedDate) {
                      <span style="font-size:0.6875rem;color:rgba(0,0,0,0.5);padding:4px 6px;border-radius:6px;background:rgba(0,0,0,0.05);">
                        📅 {{ note.linkedDate }}
                        <button type="button" style="border:none;background:none;cursor:pointer;color:rgba(0,0,0,0.4);font-size:0.6875rem;" (click)="linkNoteToDate(note, '')">✕</button>
                      </span>
                    }
                  </div>
                  <app-attachment-uploader entityType="note" [entityId]="note._id" />
                }
              </div>
            }

            <!-- Resize handle -->
            <div
              class="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize opacity-30 hover:opacity-60"
              (mousedown)="startResize($event, note)">
              <svg viewBox="0 0 8 8" fill="currentColor" style="color:rgba(0,0,0,0.5);">
                <path d="M0 8L8 0V8H0Z"/>
              </svg>
            </div>
          </div>
        }
        </div>
      </div>

      <p class="text-xs text-center" style="color:var(--color-text-muted);">
        Drag notes to reposition · Resize from corner · Click to edit · Pinch or Ctrl+Scroll to zoom
      </p>
    </div>

    <style>
      @keyframes spin { to { transform: rotate(360deg); } }

      /* Canvas tabs */
      .canvas-tab {
        display: flex; align-items: center; gap: 6px;
        padding: 5px 12px 5px 10px; border-radius: 999px;
        font-size: 0.8125rem; font-weight: 600; cursor: pointer;
        transition: all 0.12s; user-select: none;
        background: var(--color-surface);
        color: var(--color-text-muted);
        border: 1px solid var(--color-border);
      }
      .canvas-tab:hover { border-color: rgba(255,92,92,0.3); color: var(--color-text-secondary); }
      .canvas-tab--active {
        background: rgba(255,92,92,0.1) !important;
        color: #FF5C5C !important;
        border: 1.5px solid rgba(255,92,92,0.35) !important;
      }
      .canvas-tab__del {
        font-size: 0.5625rem; opacity: 0.45; margin-left: 2px; cursor: pointer;
        width: 14px; height: 14px; border-radius: 50%;
        display: inline-flex; align-items: center; justify-content: center;
        transition: opacity 0.1s, background 0.1s;
      }
      .canvas-tab__del:hover { opacity: 1; background: rgba(239,68,68,0.15); color: #ef4444; }

      /* ── Rich Text Editor ── */
      .note-toolbar {
        display: flex; align-items: center; gap: 2px;
        padding: 4px 8px; border-bottom: 1px solid rgba(0,0,0,0.08);
        background: rgba(255,255,255,0.6);
        flex-wrap: wrap;
      }
      .note-tb-btn {
        min-width: 22px; height: 22px; padding: 0 4px;
        border: none; background: none; cursor: pointer;
        border-radius: 4px; font-size: 0.75rem; font-weight: 700;
        color: rgba(0,0,0,0.55); line-height: 1;
        display: flex; align-items: center; justify-content: center;
        transition: background 0.1s, color 0.1s;
      }
      .note-tb-btn:hover { background: rgba(0,0,0,0.1); color: rgba(0,0,0,0.8); }
      .note-tb-btn--italic { font-style: italic; }
      .note-tb-sep { width: 1px; height: 14px; background: rgba(0,0,0,0.15); margin: 0 2px; }

      .note-rich-editor {
        padding: 10px 12px; min-height: 90px; max-height: 280px; overflow-y: auto;
        outline: none; font-size: 0.875rem; line-height: 1.6; color: #1f2937;
        font-family: inherit; word-break: break-word;
      }
      .note-rich-editor:empty::before,
      .note-rich-editor[data-empty]::before {
        content: 'Write something…';
        color: rgba(0,0,0,0.35); pointer-events: none;
      }
      .note-rich-editor h1 { font-size: 1.1rem; font-weight: 800; margin: 4px 0 2px; }
      .note-rich-editor h2 { font-size: 0.95rem; font-weight: 700; margin: 4px 0 2px; }
      .note-rich-editor ul { padding-left: 16px; list-style: disc; }
      .note-rich-editor ol { padding-left: 16px; list-style: decimal; }
      .note-rich-editor li { margin-bottom: 2px; }
      .note-rich-editor strong, .note-rich-editor b { font-weight: 700; }
      .note-rich-editor em, .note-rich-editor i { font-style: italic; }
      .note-rich-editor u { text-decoration: underline; }
      .note-rich-editor img { max-width: 100%; border-radius: 6px; margin: 4px 0; }

      .note-expand-panel {
        padding: 10px;
        border-top: 1px solid rgba(0,0,0,0.08);
        background: rgba(255,255,255,0.5);
        display: flex; flex-direction: column; gap: 8px;
      }
      .note-panel-actions { display: flex; gap: 6px; flex-wrap: wrap; }
      .note-panel-btn {
        font-size: 0.6875rem; font-weight: 600;
        padding: 5px 10px; border-radius: 8px; border: none; cursor: pointer;
        background: rgba(0,0,0,0.08); color: #1f2937;
        transition: background 0.12s;
      }
      .note-panel-btn:hover { background: rgba(0,0,0,0.14); }
      .note-panel-close-btn {
        font-size: 0.6875rem; color: rgba(0,0,0,0.45);
        border: none; background: none; cursor: pointer; text-align: left; padding: 0;
      }
      .note-panel-close-btn:hover { color: rgba(0,0,0,0.7); }
    </style>
  `,
})
export class NotesComponent implements OnInit, AfterViewChecked {
  private readonly notesService = inject(NotesService);
  private readonly toast = inject(ToastService);
  private readonly attSvc = inject(AttachmentService);
  readonly bookmarkSvc = inject(BookmarkService);

  readonly NOTE_COLORS  = NOTE_COLORS;
  readonly notes        = signal<Note[]>([]);
  readonly isLoading    = signal(false);
  readonly selectedColor = signal(NOTE_COLORS[0]);
  readonly draggingId   = signal<string | null>(null);
  readonly expandedNoteId = signal<string | null>(null);
  readonly voiceNoteId    = signal<string | null>(null);
  readonly focusedNoteId  = signal<string | null>(null);
  readonly searchQuery    = signal('');
  readonly showBookmarkedOnly = signal(false);

  // Zoom
  readonly zoom = signal(1);
  readonly zoomLabel = computed(() => Math.round(this.zoom() * 100) + '%');
  readonly ZOOM_STEP = 0.1;
  readonly ZOOM_MIN  = 0.3;
  readonly ZOOM_MAX  = 2.0;

  // Multi-canvas
  private readonly CANVASES_KEY = 'ft_note_canvases';
  readonly canvases = signal<{ id: string; name: string }[]>(this.loadCanvases());
  readonly activeCanvasId = signal<string>(this.loadActiveCanvasId());

  // Canvas rename
  readonly editingCanvasId = signal<string | null>(null);
  editingCanvasName = '';

  // Canvas virtual dimensions
  readonly canvasWidth  = 3000;
  readonly canvasHeight = 2000;

  readonly filteredNotes = computed(() => {
    const q = this.searchQuery().toLowerCase();
    const cvId = this.activeCanvasId();
    let result = this.notes().filter(n => (n.canvasId ?? 'default') === cvId);
    if (this.showBookmarkedOnly()) {
      result = result.filter(n => this.bookmarkSvc.isBookmarked('note', n._id));
    }
    if (q) {
      result = result.filter(n => {
        const text = n.content.replace(/<[^>]+>/g, '').toLowerCase();
        return text.includes(q);
      });
    }
    return result;
  });

  @ViewChild('canvasWrapper') canvasWrapperRef?: ElementRef<HTMLDivElement>;

  private dragOffsetX = 0;
  private dragOffsetY = 0;
  private resizingId: string | null = null;
  private resizeStartX = 0;
  private resizeStartWidth = 0;
  private initializedEditors = new Set<string>();

  // ── Canvas / Zoom helpers ────────────────────────────────────────────────

  private loadCanvases(): { id: string; name: string }[] {
    try {
      const stored = localStorage.getItem(this.CANVASES_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}
    return [{ id: 'default', name: 'Canvas 1' }];
  }

  private saveCanvases(cvs: { id: string; name: string }[]): void {
    try { localStorage.setItem(this.CANVASES_KEY, JSON.stringify(cvs)); } catch {}
  }

  private loadActiveCanvasId(): string {
    return localStorage.getItem('ft_note_active_canvas') ?? 'default';
  }

  switchCanvas(id: string): void {
    this.activeCanvasId.set(id);
    try { localStorage.setItem('ft_note_active_canvas', id); } catch {}
  }

  addCanvas(): void {
    const name = `Canvas ${this.canvases().length + 1}`;
    const id = 'canvas_' + Date.now();
    const updated = [...this.canvases(), { id, name }];
    this.canvases.set(updated);
    this.saveCanvases(updated);
    this.switchCanvas(id);
  }

  deleteCanvas(id: string, event: Event): void {
    event.stopPropagation();
    if (this.canvases().length <= 1) return;
    const updated = this.canvases().filter(c => c.id !== id);
    this.canvases.set(updated);
    this.saveCanvases(updated);
    if (this.activeCanvasId() === id) this.switchCanvas(updated[0].id);
  }

  startRenameCanvas(id: string, currentName: string, event: Event): void {
    event.stopPropagation();
    this.editingCanvasId.set(id);
    this.editingCanvasName = currentName;
    // Focus the input on next tick
    setTimeout(() => {
      const input = document.getElementById('canvas-rename-input') as HTMLInputElement | null;
      if (input) { input.focus(); input.select(); }
    }, 0);
  }

  commitCanvasRename(): void {
    const id = this.editingCanvasId();
    const name = this.editingCanvasName.trim();
    if (!id) return;
    if (name) {
      const updated = this.canvases().map(c => c.id === id ? { ...c, name } : c);
      this.canvases.set(updated);
      this.saveCanvases(updated);
    }
    this.editingCanvasId.set(null);
  }

  zoomIn(): void  { this.zoom.update(z => Math.min(this.ZOOM_MAX, +(z + this.ZOOM_STEP).toFixed(1))); }
  zoomOut(): void { this.zoom.update(z => Math.max(this.ZOOM_MIN, +(z - this.ZOOM_STEP).toFixed(1))); }
  resetZoom(): void { this.zoom.set(1); }

  onCanvasWheel(event: WheelEvent): void {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      if (event.deltaY < 0) this.zoomIn();
      else this.zoomOut();
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === '=') { event.preventDefault(); this.zoomIn(); }
    if ((event.ctrlKey || event.metaKey) && event.key === '-') { event.preventDefault(); this.zoomOut(); }
    if ((event.ctrlKey || event.metaKey) && event.key === '0') { event.preventDefault(); this.resetZoom(); }
  }

  ngOnInit(): void {
    this.isLoading.set(true);
    this.notesService.getAll().subscribe({
      next: (notes) => { this.notes.set(notes); this.isLoading.set(false); },
      error: () => { this.toast.error('Failed to load notes'); this.isLoading.set(false); },
    });
  }

  ngAfterViewChecked(): void {
    // Initialise contenteditable divs with saved HTML content (only once per note)
    for (const note of this.notes()) {
      if (!this.initializedEditors.has(note._id) && note.content) {
        const el = document.querySelector(`[data-note-editor="${note._id}"]`) as HTMLElement | null;
        if (el) {
          el.innerHTML = note.content;
          this.initializedEditors.add(note._id);
        }
      }
    }
  }

  fmt(cmd: string): void { document.execCommand(cmd, false); }
  fmtBlock(tag: string): void { document.execCommand('formatBlock', false, tag); }

  onRichInput(note: Note, event: Event): void {
    const el = event.target as HTMLElement;
    note.content = el.innerHTML;
    el.removeAttribute('data-empty');
    if (!el.innerHTML || el.innerHTML === '<br>') el.setAttribute('data-empty', '');
  }

  onRichBlur(note: Note, event: FocusEvent): void {
    const el = event.target as HTMLElement;
    note.content = el.innerHTML;
    this.focusedNoteId.set(null);
    this.notesService.update(note._id, { content: note.content }).subscribe();
  }

  onRichKeydown(event: KeyboardEvent, note: Note): void {
    // Ctrl+B/I handled by browser natively via execCommand
    if ((event.ctrlKey || event.metaKey) && event.key === 's') {
      event.preventDefault();
      const el = event.target as HTMLElement;
      note.content = el.innerHTML;
      this.notesService.update(note._id, { content: note.content }).subscribe({
        next: () => this.toast.success('Note saved'),
      });
    }
  }

  addNote(): void {
    // Place note in the center of the currently visible canvas viewport
    const wrapper = this.canvasWrapperRef?.nativeElement;
    const z = this.zoom();
    let centerX = 300;
    let centerY = 200;
    if (wrapper) {
      centerX = (wrapper.scrollLeft + wrapper.clientWidth  / 2) / z;
      centerY = (wrapper.scrollTop  + wrapper.clientHeight / 2) / z;
    }
    // Small jitter so stacked notes don't pile on exactly the same spot
    const jitter = () => Math.floor((Math.random() - 0.5) * 60);
    const posX = Math.max(8, Math.floor(centerX - 110 + jitter()));
    const posY = Math.max(8, Math.floor(centerY -  80 + jitter()));

    this.notesService.create({
      content: '',
      color: this.selectedColor(),
      posX,
      posY,
      width: 220,
      isPinned: false,
      canvasId: this.activeCanvasId(),
    }).subscribe({
      next: (note) => this.notes.update(list => [...list, note]),
      error: () => this.toast.error('Failed to create note'),
    });
  }

  deleteNote(id: string): void {
    this.notesService.delete(id).subscribe({
      next: () => this.notes.update(list => list.filter(n => n._id !== id)),
      error: () => this.toast.error('Failed to delete note'),
    });
  }

  saveContent(note: Note): void {
    this.notesService.update(note._id, { content: note.content }).subscribe();
  }

  togglePin(note: Note): void {
    const updated = { ...note, isPinned: !note.isPinned };
    this.notes.update(list => list.map(n => n._id === note._id ? updated : n));
    this.notesService.update(note._id, { isPinned: updated.isPinned }).subscribe();
  }

  changeColor(note: Note, color: string): void {
    this.notes.update(list => list.map(n => n._id === note._id ? { ...n, color } : n));
    this.notesService.update(note._id, { color }).subscribe();
  }

  private mouseToCanvas(event: MouseEvent): { x: number; y: number } {
    const el = this.canvasWrapperRef?.nativeElement;
    if (!el) return { x: event.clientX, y: event.clientY };
    const rect = el.getBoundingClientRect();
    const z = this.zoom();
    return {
      x: (event.clientX - rect.left + el.scrollLeft) / z,
      y: (event.clientY - rect.top  + el.scrollTop)  / z,
    };
  }

  startDrag(event: MouseEvent, note: Note): void {
    if (note.isPinned) return;
    event.preventDefault();
    this.draggingId.set(note._id);
    const { x, y } = this.mouseToCanvas(event);
    this.dragOffsetX = x - note.posX;
    this.dragOffsetY = y - note.posY;
  }

  startResize(event: MouseEvent, note: Note): void {
    event.preventDefault();
    event.stopPropagation();
    this.resizingId = note._id;
    const { x } = this.mouseToCanvas(event);
    this.resizeStartX = x;
    this.resizeStartWidth = note.width;
  }

  @HostListener('document:mouseup')
  onCanvasMouseUp(): void {
    if (this.draggingId()) {
      const note = this.notes().find(n => n._id === this.draggingId());
      if (note) this.notesService.update(note._id, { posX: note.posX, posY: note.posY }).subscribe();
      this.draggingId.set(null);
    }
    if (this.resizingId) {
      const note = this.notes().find(n => n._id === this.resizingId);
      if (note) this.notesService.update(note._id, { width: note.width }).subscribe();
      this.resizingId = null;
    }
  }

  @HostListener('document:mousemove', ['$event'])
  onCanvasMouseMove(event: MouseEvent): void {
    if (this.draggingId()) {
      const id = this.draggingId()!;
      const { x, y } = this.mouseToCanvas(event);
      const newX = Math.max(0, x - this.dragOffsetX);
      const newY = Math.max(0, y - this.dragOffsetY);
      this.notes.update(list => list.map(n => n._id === id ? { ...n, posX: newX, posY: newY } : n));
    }
    if (this.resizingId) {
      const { x } = this.mouseToCanvas(event);
      const delta = x - this.resizeStartX;
      const newWidth = Math.max(160, Math.min(500, this.resizeStartWidth + delta));
      this.notes.update(list => list.map(n => n._id === this.resizingId ? { ...n, width: newWidth } : n));
    }
  }

  linkNoteToDate(note: Note, date: string): void {
    const linkedDate = date || undefined;
    this.notes.update(list => list.map(n => n._id === note._id ? { ...n, linkedDate } : n));
    this.notesService.update(note._id, { linkedDate }).subscribe({
      next: () => this.toast.success(date ? `📅 Linked to ${date}` : 'Calendar link removed'),
    });
  }

  summarizeNote(note: Note): void {
    const text = note.content.replace(/<[^>]+>/g, '').trim();
    if (!text) { this.toast.info('Note is empty — nothing to summarize'); return; }
    this.toast.info('🤖 AI Summarizer — connect your AI Copilot to enable this feature');
  }

  toggleBookmark(note: Note): void {
    const text = note.content.replace(/<[^>]+>/g, '').slice(0, 40) || 'Untitled Note';
    this.bookmarkSvc.toggle({ id: note._id, type: 'note', label: text });
    const msg = this.bookmarkSvc.isBookmarked('note', note._id) ? 'Note bookmarked' : 'Bookmark removed';
    this.toast.success(msg);
  }

  toggleExpand(id: string): void {
    if (this.expandedNoteId() === id) {
      this.expandedNoteId.set(null);
      this.voiceNoteId.set(null);
    } else {
      this.expandedNoteId.set(id);
      this.voiceNoteId.set(null);
    }
  }

  attachVoiceToNote(file: File, noteId: string): void {
    this.attSvc.upload('note', noteId, file).subscribe({
      next: () => {
        this.voiceNoteId.set(null);
        this.toast.success('🎤 Voice note attached');
      },
      error: () => this.toast.error('Failed to attach voice note'),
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
}

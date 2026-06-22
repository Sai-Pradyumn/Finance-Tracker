import { Component, inject, computed, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { BookmarkService, Bookmark, BookmarkType, BookmarkFolder } from '../../core/services/bookmark.service';

const FOLDER_COLORS = ['#FF5C5C','#10b981','#8b5cf6','#f59e0b','#3b82f6','#ec4899','#14b8a6','#f97316'];

@Component({
  selector: 'app-bookmarks',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  template: `
    <div class="bm-page">

      <!-- Header -->
      <div class="bm-header">
        <div>
          <h1 class="bm-title">🔖 Bookmarks</h1>
          <p class="bm-sub">{{ bookmarkSvc.count() }} saved item{{ bookmarkSvc.count() !== 1 ? 's' : '' }}</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button class="bm-action-btn" (click)="showNewFolder.set(!showNewFolder())">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/>
              <line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>
            </svg>
            New Folder
          </button>
          @if (bookmarkSvc.count() > 0) {
            <button class="bm-action-btn bm-action-btn--danger" (click)="confirmClear()">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a1 1 0 011-1h4a1 1 0 011 1v2"/>
              </svg>
              Clear All
            </button>
          }
        </div>
      </div>

      <!-- New Folder Panel -->
      @if (showNewFolder()) {
        <div class="bm-new-folder">
          <input class="bm-input" [(value)]="newFolderName" (input)="newFolderName = $any($event.target).value"
            placeholder="Folder name…" maxlength="30" (keydown.enter)="createFolder()" />
          <div style="display:flex;gap:6px;">
            @for (c of folderColors; track c) {
              <button type="button" class="bm-color-dot" [style.background]="c"
                [attr.aria-label]="'Use color ' + c"
                [class.bm-color-dot--active]="newFolderColor === c"
                (click)="newFolderColor = c"></button>
            }
          </div>
          <button class="bm-action-btn" [disabled]="!newFolderName.trim()" (click)="createFolder()">Create</button>
          <button class="bm-action-btn" (click)="showNewFolder.set(false)">Cancel</button>
        </div>
      }

      <!-- Folder list -->
      @if (bookmarkSvc.folders().length > 0) {
        <div class="bm-folders">
          <button class="bm-folder-chip" [class.bm-folder-chip--active]="activeFolder() === null && activeFilter() === null"
            (click)="activeFolder.set(null); activeFilter.set(null)">
            All
            <span class="bm-tab-count">{{ bookmarkSvc.count() }}</span>
          </button>
          @for (f of bookmarkSvc.folders(); track f.name) {
            <div class="bm-folder-chip-wrap">
              <button class="bm-folder-chip" [class.bm-folder-chip--active]="activeFolder() === f.name"
                [style.--fc]="f.color" (click)="activeFolder.set(f.name); activeFilter.set(null)">
                <span class="bm-folder-dot" [style.background]="f.color"></span>
                {{ f.name }}
                <span class="bm-tab-count">{{ countByFolder()[f.name] ?? 0 }}</span>
              </button>
              <button class="bm-folder-del" (click)="deleteFolder(f)" title="Delete folder">
                <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          }
        </div>
      }

      <!-- Type Filter Tabs -->
      @if (bookmarkSvc.count() > 0) {
        <div class="bm-tabs">
          <button class="bm-tab" [class.bm-tab--active]="activeFilter() === null && activeFolder() === null"
            (click)="activeFilter.set(null); activeFolder.set(null)">
            All <span class="bm-tab-count">{{ bookmarkSvc.count() }}</span>
          </button>
          @for (type of availableTypes(); track type) {
            <button class="bm-tab" [class.bm-tab--active]="activeFilter() === type"
              (click)="activeFilter.set(type); activeFolder.set(null)">
              {{ bookmarkSvc.emojiFor(type) }} {{ labelFor(type) }}
              <span class="bm-tab-count">{{ countByType()[type] }}</span>
            </button>
          }
        </div>
      }

      <!-- Search + Tag filter -->
      @if (bookmarkSvc.count() > 0) {
        <div class="bm-search-row">
          <div class="bm-search">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="color:var(--color-text-muted);flex-shrink:0;">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input class="bm-search-input" [value]="searchQuery()" (input)="searchQuery.set($any($event.target).value)"
              placeholder="Search bookmarks…" />
          </div>
          @if (allTags().length > 0) {
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              @for (tag of allTags(); track tag) {
                <button class="bm-tag-btn" [class.bm-tag-btn--active]="activeTag() === tag"
                  (click)="activeTag.set(activeTag() === tag ? null : tag)">
                  #{{ tag }}
                </button>
              }
              @if (activeTag()) {
                <button class="bm-tag-btn bm-tag-btn--clear" (click)="activeTag.set(null)">✕ clear</button>
              }
            </div>
          }
        </div>
      }

      <!-- Items -->
      @if (filteredBookmarks().length === 0) {
        <div class="bm-empty">
          <div class="bm-empty-icon">🔖</div>
          <h3 class="bm-empty-title">No bookmarks yet</h3>
          <p class="bm-empty-desc">
            Bookmark expenses, income, notes, and more by clicking the
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline;vertical-align:middle;margin:0 2px;">
              <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/>
            </svg>
            icon on any item.
          </p>
        </div>
      } @else {
        <div class="bm-grid">
          @for (item of filteredBookmarks(); track item.id + item.type) {
            <div class="bm-card" [style.--type-color]="bookmarkSvc.colorFor(item.type)">
              <div class="bm-card__stripe"></div>
              <div class="bm-card__body">
                <div class="bm-card__top">
                  <span class="bm-card__emoji">{{ bookmarkSvc.emojiFor(item.type) }}</span>
                  <span class="bm-card__type" [style.color]="bookmarkSvc.colorFor(item.type)">{{ labelFor(item.type) }}</span>
                  @if (item.folder) {
                    <span class="bm-card__folder" [style.background]="folderColor(item.folder) + '20'" [style.color]="folderColor(item.folder)">
                      {{ item.folder }}
                    </span>
                  }
                  <button class="bm-remove-btn" (click)="remove(item)" title="Remove bookmark">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                  </button>
                </div>
                <div class="bm-card__label">{{ item.label }}</div>
                <div class="bm-card__meta">
                  @if (item.amount != null) {
                    <span class="bm-card__amount" [style.color]="bookmarkSvc.colorFor(item.type)">
                      ₹{{ item.amount | number }}
                    </span>
                  }
                  @if (item.date) {
                    <span class="bm-card__date">{{ item.date | date:'mediumDate' }}</span>
                  }
                </div>

                <!-- Tags -->
                <div class="bm-card__tags">
                  @for (tag of (item.tags ?? []); track tag) {
                    <span class="bm-tag-chip">
                      #{{ tag }}
                      <button class="bm-tag-chip-rm" (click)="removeTag(item, tag)">✕</button>
                    </span>
                  }
                  @if (editingTagId() === item.id + item.type) {
                    <input class="bm-tag-input" #tagInput [value]="newTag()"
                      (input)="newTag.set($any($event.target).value)"
                      (keydown.enter)="addTag(item)"
                      (keydown.escape)="editingTagId.set(null)"
                      (blur)="editingTagId.set(null)"
                      placeholder="tag…" maxlength="20" />
                  } @else {
                    <button class="bm-add-tag-btn" (click)="editingTagId.set(item.id + item.type); newTag.set('')" title="Add tag">
                      + tag
                    </button>
                  }
                </div>

                <!-- Folder assign -->
                @if (bookmarkSvc.folders().length > 0) {
                  <div class="bm-card__folder-assign">
                    <select class="bm-folder-select" [value]="item.folder ?? ''"
                      (change)="assignFolder(item, $any($event.target).value)">
                      <option value="">No folder</option>
                      @for (f of bookmarkSvc.folders(); track f.name) {
                        <option [value]="f.name">{{ f.name }}</option>
                      }
                    </select>
                  </div>
                }

                <div class="bm-card__saved">Saved {{ formatRelative(item.ts) }}</div>
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .bm-page { padding: 24px 28px; max-width: 1100px; margin: 0 auto; }

    .bm-header {
      display: flex; align-items: flex-start;
      justify-content: space-between; margin-bottom: 20px;
    }
    .bm-title {
      font-size: 1.625rem; font-weight: 700;
      color: var(--color-text-primary);
      letter-spacing: -0.03em; margin: 0 0 4px;
    }
    .bm-sub { font-size: 0.875rem; color: var(--color-text-muted); margin: 0; }

    .bm-action-btn {
      display: flex; align-items: center; gap: 6px;
      padding: 7px 13px; border-radius: 9px;
      border: 1.5px solid var(--color-border);
      background: none; color: var(--color-text-secondary);
      font-size: 0.8125rem; font-weight: 500;
      cursor: pointer; transition: all 0.15s;
    }
    .bm-action-btn:hover { border-color: #FF5C5C; color: #FF5C5C; background: rgba(255,92,92,0.06); }
    .bm-action-btn--danger:hover { border-color: #EF4444; color: #EF4444; background: rgba(239,68,68,0.06); }
    .bm-action-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    /* New Folder Panel */
    .bm-new-folder {
      display: flex; align-items: center; gap: 10px;
      flex-wrap: wrap; padding: 14px 16px;
      background: var(--color-surface);
      border: 1.5px solid var(--color-border);
      border-radius: 12px; margin-bottom: 16px;
    }
    .bm-input {
      flex: 1; min-width: 160px;
      padding: 7px 12px; border-radius: 8px;
      border: 1.5px solid var(--color-border);
      background: var(--color-bg);
      color: var(--color-text-primary);
      font-size: 0.875rem;
      outline: none;
      transition: border-color 0.15s;
    }
    .bm-input:focus { border-color: rgba(255,92,92,0.5); }
    .bm-color-dot {
      width: 20px; height: 20px; border-radius: 50%;
      border: 2px solid transparent; cursor: pointer;
      transition: transform 0.12s;
    }
    .bm-color-dot:hover { transform: scale(1.2); }
    .bm-color-dot--active { border-color: var(--color-text-primary) !important; transform: scale(1.15); }

    /* Folders row */
    .bm-folders {
      display: flex; gap: 6px; flex-wrap: wrap;
      margin-bottom: 14px; align-items: center;
    }
    .bm-folder-chip-wrap { position: relative; display: flex; align-items: center; }
    .bm-folder-chip {
      display: flex; align-items: center; gap: 6px;
      padding: 5px 11px; border-radius: 8px;
      border: 1.5px solid var(--color-border);
      background: none; color: var(--color-text-secondary);
      font-size: 0.8rem; font-weight: 500;
      cursor: pointer; transition: all 0.15s;
    }
    .bm-folder-chip:hover { border-color: var(--fc, #f59e0b); color: var(--fc, #f59e0b); }
    .bm-folder-chip--active {
      background: color-mix(in srgb, var(--fc, #f59e0b) 12%, transparent);
      border-color: var(--fc, #f59e0b);
      color: var(--fc, #f59e0b); font-weight: 600;
    }
    .bm-folder-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
    .bm-folder-del {
      position: absolute; right: -7px; top: -7px;
      width: 16px; height: 16px; border-radius: 50%;
      background: #EF4444; color: #fff;
      border: none; cursor: pointer; display: none;
      align-items: center; justify-content: center;
      font-size: 0.5rem;
    }
    .bm-folder-chip-wrap:hover .bm-folder-del { display: flex; }

    /* Tabs */
    .bm-tabs {
      display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 14px;
    }
    .bm-tab {
      display: flex; align-items: center; gap: 6px;
      padding: 6px 12px; border-radius: 8px;
      border: 1.5px solid var(--color-border);
      background: none; color: var(--color-text-secondary);
      font-size: 0.8125rem; font-weight: 500;
      cursor: pointer; transition: all 0.15s;
    }
    .bm-tab:hover { border-color: #f59e0b; color: #f59e0b; }
    .bm-tab--active {
      border-color: #f59e0b;
      background: rgba(245,158,11,0.1);
      color: #f59e0b; font-weight: 600;
    }
    .bm-tab-count {
      font-size: 0.6875rem; padding: 1px 5px;
      border-radius: 999px; background: var(--color-bg-secondary);
      color: var(--color-text-muted); font-weight: 600;
    }
    .bm-tab--active .bm-tab-count {
      background: rgba(245,158,11,0.2); color: #f59e0b;
    }

    /* Search row */
    .bm-search-row {
      display: flex; gap: 10px; align-items: flex-start;
      flex-wrap: wrap; margin-bottom: 18px;
    }
    .bm-search {
      display: flex; align-items: center; gap: 8px;
      padding: 8px 12px; border-radius: 10px;
      border: 1.5px solid var(--color-border);
      background: var(--color-surface); min-width: 200px; flex: 1;
    }
    .bm-search-input {
      flex: 1; background: none; border: none; outline: none;
      font-size: 0.8125rem; color: var(--color-text-primary);
    }
    .bm-search-input::placeholder { color: var(--color-text-muted); }

    .bm-tag-btn {
      padding: 3px 9px; border-radius: 999px;
      border: 1.5px solid var(--color-border);
      background: none; color: var(--color-text-muted);
      font-size: 0.75rem; font-weight: 500; cursor: pointer;
      transition: all 0.13s;
    }
    .bm-tag-btn:hover { border-color: #8b5cf6; color: #8b5cf6; }
    .bm-tag-btn--active {
      background: rgba(139,92,246,0.12); border-color: #8b5cf6; color: #8b5cf6;
    }
    .bm-tag-btn--clear { color: #EF4444; border-color: rgba(239,68,68,0.3); }
    .bm-tag-btn--clear:hover { background: rgba(239,68,68,0.08); }

    /* Empty */
    .bm-empty {
      display: flex; flex-direction: column; align-items: center;
      justify-content: center; padding: 80px 24px; text-align: center;
    }
    .bm-empty-icon { font-size: 3rem; margin-bottom: 16px; filter: grayscale(0.3); }
    .bm-empty-title {
      font-size: 1.125rem; font-weight: 600;
      color: var(--color-text-primary); margin: 0 0 8px;
    }
    .bm-empty-desc {
      font-size: 0.875rem; color: var(--color-text-muted);
      max-width: 340px; line-height: 1.6; margin: 0;
    }

    /* Grid */
    .bm-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
      gap: 14px;
    }
    .bm-card {
      position: relative; border-radius: 14px;
      border: 1.5px solid var(--color-border);
      background: var(--color-surface); overflow: hidden;
      transition: border-color 0.15s, box-shadow 0.15s, transform 0.15s;
    }
    .bm-card:hover {
      border-color: var(--type-color, #f59e0b);
      box-shadow: 0 4px 18px rgba(0,0,0,0.07);
      transform: translateY(-2px);
    }
    .bm-card__stripe { height: 3px; background: var(--type-color, #f59e0b); opacity: 0.8; }
    .bm-card__body { padding: 14px 16px 16px; }
    .bm-card__top {
      display: flex; align-items: center; gap: 8px; margin-bottom: 10px;
    }
    .bm-card__emoji { font-size: 1.125rem; line-height: 1; }
    .bm-card__type {
      font-size: 0.6875rem; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.07em;
    }
    .bm-card__folder {
      font-size: 0.6rem; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.06em;
      padding: 1px 6px; border-radius: 999px;
    }
    .bm-remove-btn {
      background: none; border: none; cursor: pointer;
      padding: 4px; border-radius: 6px;
      color: var(--color-text-muted); display: flex;
      margin-left: auto; transition: color 0.15s, background 0.15s;
    }
    .bm-remove-btn:hover { color: #EF4444; background: rgba(239,68,68,0.08); }

    .bm-card__label {
      font-size: 0.9375rem; font-weight: 600;
      color: var(--color-text-primary); letter-spacing: -0.01em;
      margin-bottom: 8px; overflow: hidden;
      text-overflow: ellipsis; white-space: nowrap;
    }
    .bm-card__meta {
      display: flex; align-items: center; gap: 10px; margin-bottom: 10px;
    }
    .bm-card__amount { font-size: 1rem; font-weight: 700; letter-spacing: -0.02em; }
    .bm-card__date { font-size: 0.75rem; color: var(--color-text-muted); font-weight: 500; }

    /* Tags */
    .bm-card__tags {
      display: flex; flex-wrap: wrap; gap: 4px;
      margin-bottom: 8px; align-items: center;
    }
    .bm-tag-chip {
      display: inline-flex; align-items: center; gap: 3px;
      padding: 2px 7px; border-radius: 999px;
      background: rgba(139,92,246,0.1); color: #8b5cf6;
      font-size: 0.6875rem; font-weight: 600;
    }
    .bm-tag-chip-rm {
      background: none; border: none; cursor: pointer;
      color: inherit; opacity: 0.6; padding: 0;
      font-size: 0.6rem; line-height: 1;
    }
    .bm-tag-chip-rm:hover { opacity: 1; }
    .bm-tag-input {
      width: 70px; padding: 2px 7px; border-radius: 999px;
      border: 1.5px solid #8b5cf6;
      background: rgba(139,92,246,0.06);
      color: #8b5cf6; font-size: 0.6875rem; outline: none;
    }
    .bm-add-tag-btn {
      padding: 2px 7px; border-radius: 999px;
      border: 1px dashed var(--color-border);
      background: none; color: var(--color-text-muted);
      font-size: 0.6875rem; cursor: pointer;
      transition: all 0.12s;
    }
    .bm-add-tag-btn:hover { border-color: #8b5cf6; color: #8b5cf6; }

    /* Folder select */
    .bm-card__folder-assign { margin-bottom: 8px; }
    .bm-folder-select {
      width: 100%; padding: 4px 8px; border-radius: 7px;
      border: 1.5px solid var(--color-border);
      background: var(--color-bg);
      color: var(--color-text-secondary);
      font-size: 0.75rem; outline: none; cursor: pointer;
    }
    .bm-folder-select:focus { border-color: rgba(255,92,92,0.4); }

    .bm-card__saved { font-size: 0.6875rem; color: var(--color-text-muted); font-weight: 500; }
  `],
})
export class BookmarksComponent {
  readonly bookmarkSvc = inject(BookmarkService);

  readonly activeFilter = signal<BookmarkType | null>(null);
  readonly activeFolder = signal<string | null>(null);
  readonly activeTag = signal<string | null>(null);
  readonly searchQuery = signal('');
  readonly showNewFolder = signal(false);
  readonly editingTagId = signal<string | null>(null);
  readonly newTag = signal('');

  newFolderName = '';
  newFolderColor = FOLDER_COLORS[0];
  readonly folderColors = FOLDER_COLORS;

  readonly countByType = computed(() => {
    const counts: Record<string, number> = {};
    for (const b of this.bookmarkSvc.bookmarks()) {
      counts[b.type] = (counts[b.type] ?? 0) + 1;
    }
    return counts;
  });

  readonly countByFolder = computed(() => {
    const counts: Record<string, number> = {};
    for (const b of this.bookmarkSvc.bookmarks()) {
      if (b.folder) counts[b.folder] = (counts[b.folder] ?? 0) + 1;
    }
    return counts;
  });

  readonly availableTypes = computed(() =>
    Object.keys(this.countByType()) as BookmarkType[]
  );

  readonly allTags = computed(() => {
    const tags = new Set<string>();
    for (const b of this.bookmarkSvc.bookmarks()) {
      for (const t of b.tags ?? []) tags.add(t);
    }
    return [...tags].sort();
  });

  readonly filteredBookmarks = computed(() => {
    let items = this.bookmarkSvc.bookmarks();
    const f = this.activeFilter();
    const folder = this.activeFolder();
    const tag = this.activeTag();
    const q = this.searchQuery().toLowerCase().trim();

    if (f) items = items.filter(b => b.type === f);
    if (folder) items = items.filter(b => b.folder === folder);
    if (tag) items = items.filter(b => b.tags?.includes(tag));
    if (q) items = items.filter(b => b.label.toLowerCase().includes(q));
    return items;
  });

  remove(item: Bookmark): void {
    this.bookmarkSvc.remove(item.type, item.id);
    if (this.activeFilter() && !this.countByType()[this.activeFilter()!]) {
      this.activeFilter.set(null);
    }
  }

  confirmClear(): void {
    if (confirm('Remove all bookmarks? This cannot be undone.')) {
      this.bookmarkSvc.clear();
      this.activeFilter.set(null);
      this.activeFolder.set(null);
      this.activeTag.set(null);
    }
  }

  createFolder(): void {
    const name = this.newFolderName.trim();
    if (!name) return;
    this.bookmarkSvc.addFolder(name, this.newFolderColor);
    this.newFolderName = '';
    this.newFolderColor = FOLDER_COLORS[0];
    this.showNewFolder.set(false);
  }

  deleteFolder(f: BookmarkFolder): void {
    if (confirm(`Delete folder "${f.name}"? Bookmarks inside will be unfoldered.`)) {
      if (this.activeFolder() === f.name) this.activeFolder.set(null);
      this.bookmarkSvc.removeFolder(f.name);
    }
  }

  assignFolder(item: Bookmark, folder: string): void {
    this.bookmarkSvc.updateBookmark(item.type, item.id, { folder: folder || undefined });
  }

  addTag(item: Bookmark): void {
    const tag = this.newTag().trim().toLowerCase().replace(/\s+/g, '-');
    if (!tag) { this.editingTagId.set(null); return; }
    const existing = item.tags ?? [];
    if (!existing.includes(tag)) {
      this.bookmarkSvc.updateBookmark(item.type, item.id, { tags: [...existing, tag] });
    }
    this.newTag.set('');
    this.editingTagId.set(null);
  }

  removeTag(item: Bookmark, tag: string): void {
    this.bookmarkSvc.updateBookmark(item.type, item.id, {
      tags: (item.tags ?? []).filter(t => t !== tag),
    });
  }

  folderColor(name: string): string {
    return this.bookmarkSvc.folders().find(f => f.name === name)?.color ?? '#f59e0b';
  }

  labelFor(type: BookmarkType): string {
    const map: Record<BookmarkType, string> = {
      expense: 'Expense', income: 'Income', transfer: 'Transfer',
      subscription: 'Subscription', goal: 'Goal', debt: 'Debt', note: 'Note',
    };
    return map[type];
  }

  formatRelative(ts: number): string {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }
}

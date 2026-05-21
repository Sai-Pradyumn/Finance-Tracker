import { Injectable, signal, computed } from '@angular/core';

export type BookmarkType = 'expense' | 'income' | 'transfer' | 'subscription' | 'goal' | 'debt' | 'note';

export interface Bookmark {
  id: string;
  type: BookmarkType;
  label: string;
  amount?: number;
  currency?: string;
  date?: string;
  ts: number;
  folder?: string;
  tags?: string[];
}

export interface BookmarkFolder {
  name: string;
  color: string;
  ts: number;
}

const STORAGE_KEY = 'ft_bookmarks';
const FOLDERS_KEY = 'ft_bookmark_folders';

const TYPE_EMOJI: Record<BookmarkType, string> = {
  expense: '💸',
  income: '💰',
  transfer: '🔄',
  subscription: '🔁',
  goal: '🎯',
  debt: '📋',
  note: '📝',
};
const TYPE_COLOR: Record<BookmarkType, string> = {
  expense: '#EF4444',
  income: '#10b981',
  transfer: '#8b5cf6',
  subscription: '#f59e0b',
  goal: '#3b82f6',
  debt: '#6b7280',
  note: '#8b5cf6',
};

@Injectable({ providedIn: 'root' })
export class BookmarkService {
  readonly bookmarks = signal<Bookmark[]>(this.loadBookmarks());
  readonly folders = signal<BookmarkFolder[]>(this.loadFolders());
  readonly count = computed(() => this.bookmarks().length);

  private loadBookmarks(): Bookmark[] {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'); }
    catch { return []; }
  }

  private loadFolders(): BookmarkFolder[] {
    try { return JSON.parse(localStorage.getItem(FOLDERS_KEY) ?? '[]'); }
    catch { return []; }
  }

  private save(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.bookmarks()));
  }

  private saveFolders(): void {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(this.folders()));
  }

  isBookmarked(type: BookmarkType, id: string): boolean {
    return this.bookmarks().some(b => b.type === type && b.id === id);
  }

  toggle(item: Omit<Bookmark, 'ts'>): void {
    if (this.isBookmarked(item.type, item.id)) {
      this.bookmarks.update(bs => bs.filter(b => !(b.type === item.type && b.id === item.id)));
    } else {
      this.bookmarks.update(bs => [{ ...item, ts: Date.now() }, ...bs]);
    }
    this.save();
  }

  remove(type: BookmarkType, id: string): void {
    this.bookmarks.update(bs => bs.filter(b => !(b.type === type && b.id === id)));
    this.save();
  }

  clear(): void {
    this.bookmarks.set([]);
    localStorage.removeItem(STORAGE_KEY);
  }

  updateBookmark(type: BookmarkType, id: string, patch: Partial<Pick<Bookmark, 'folder' | 'tags'>>): void {
    this.bookmarks.update(bs => bs.map(b =>
      b.type === type && b.id === id ? { ...b, ...patch } : b
    ));
    this.save();
  }

  addFolder(name: string, color: string): void {
    if (this.folders().some(f => f.name === name)) return;
    this.folders.update(fs => [...fs, { name, color, ts: Date.now() }]);
    this.saveFolders();
  }

  removeFolder(name: string): void {
    this.folders.update(fs => fs.filter(f => f.name !== name));
    this.bookmarks.update(bs => bs.map(b => b.folder === name ? { ...b, folder: undefined } : b));
    this.save();
    this.saveFolders();
  }

  renameFolder(oldName: string, newName: string): void {
    this.folders.update(fs => fs.map(f => f.name === oldName ? { ...f, name: newName } : f));
    this.bookmarks.update(bs => bs.map(b => b.folder === oldName ? { ...b, folder: newName } : b));
    this.save();
    this.saveFolders();
  }

  emojiFor(type: BookmarkType): string { return TYPE_EMOJI[type]; }
  colorFor(type: BookmarkType): string { return TYPE_COLOR[type]; }
}

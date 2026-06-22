import {
  Component, inject, signal, computed, HostListener, output, ElementRef, ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { debounceTime, distinctUntilChanged, Subject, switchMap, catchError, of } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { CurrencyPipe, DatePipe, TitleCasePipe } from '@angular/common';

interface SearchResult {
  _id: string;
  _type: 'expense' | 'income' | 'goal' | 'budget';
  _route: string;
  title?: string;
  name?: string;
  amount?: number;
  transactionDate?: string;
}
interface SearchResp { results: SearchResult[]; total: number; query: string; }
interface ApiResp<T> { success: boolean; data: T; }

const TYPE_EMOJI: Record<string, string> = {
  expense: '💸', income: '💰', goal: '⭐', budget: '🎯',
};
const TYPE_COLOR: Record<string, string> = {
  expense: '#EF4444', income: '#10b981', goal: '#f59e0b', budget: '#8b5cf6',
};

@Component({
  selector: 'app-global-search',
  standalone: true,
  imports: [FormsModule, CurrencyPipe, DatePipe, TitleCasePipe],
  template: `
    <!-- Trigger button -->
    <button class="gs-trigger" (click)="open()" title="Global Search (⌘K)">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
      </svg>
      <span class="gs-trigger__label">Search data…</span>
      <kbd class="gs-trigger__kbd">⌘K</kbd>
    </button>

    <!-- Modal -->
    @if (isOpen()) {
      <div class="gs-overlay" (click)="close()">
        <div class="gs-panel" (click)="$event.stopPropagation()">

          <!-- Search input -->
          <div class="gs-input-row">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="gs-input-icon">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input
              #searchInput
              type="text"
              class="gs-input"
              placeholder="Search expenses, income, goals…"
              [(ngModel)]="query"
              (ngModelChange)="onQueryChange($event)"
              autocomplete="off"
            />
            @if (isLoading()) {
              <div class="gs-spinner"></div>
            }
            <kbd class="gs-kbd-esc" (click)="close()">Esc</kbd>
          </div>

          <!-- Results -->
          <div class="gs-results">
            @if (query().length < 2) {
              <div class="gs-hint">
                <div class="gs-hint__row">
                  <span class="gs-hint__emoji">💸</span><span>Search expenses by name or tag</span>
                </div>
                <div class="gs-hint__row">
                  <span class="gs-hint__emoji">💰</span><span>Find income entries</span>
                </div>
                <div class="gs-hint__row">
                  <span class="gs-hint__emoji">⭐</span><span>Look up goals &amp; budgets</span>
                </div>
              </div>
            } @else if (isLoading()) {
              <div class="gs-loading">
                @for (i of [1,2,3]; track i) {
                  <div class="gs-skeleton"></div>
                }
              </div>
            } @else if (results().length === 0) {
              <div class="gs-empty">
                <span class="gs-empty__icon">🔍</span>
                <p>No results for "<strong>{{ query() }}</strong>"</p>
              </div>
            } @else {
              <div class="gs-count">{{ results().length }} result{{ results().length !== 1 ? 's' : '' }}</div>
              @for (item of results(); track item._id + item._type; let i = $index) {
                <div class="gs-item"
                  [class.gs-item--active]="activeIdx() === i"
                  (mouseenter)="activeIdx.set(i)"
                  (click)="navigate(item)">
                  <span class="gs-item__emoji">{{ typeEmoji(item._type) }}</span>
                  <div class="gs-item__body">
                    <span class="gs-item__label">{{ item.title ?? item.name }}</span>
                    <span class="gs-item__type" [style.color]="typeColor(item._type)">{{ item._type | titlecase }}</span>
                  </div>
                  @if (item.amount != null) {
                    <span class="gs-item__amount" [style.color]="typeColor(item._type)">
                      {{ item.amount | currency:'USD':'symbol':'1.0-0' }}
                    </span>
                  }
                  @if (item.transactionDate) {
                    <span class="gs-item__date">{{ item.transactionDate | date:'MMM d' }}</span>
                  }
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="gs-item__arrow">
                    <polyline points="9 18 15 12 9 6"/>
                  </svg>
                </div>
              }
            }
          </div>

          <!-- Footer -->
          <div class="gs-footer">
            <span class="gs-footer__hint"><kbd>↑↓</kbd> navigate</span>
            <span class="gs-footer__hint"><kbd>↵</kbd> open</span>
            <span class="gs-footer__hint"><kbd>Esc</kbd> close</span>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    /* Trigger */
    .gs-trigger {
      display: flex; align-items: center; gap: 8px;
      padding: 7px 12px; border-radius: 10px;
      border: 1.5px solid rgba(255,80,80,0.18);
      background: var(--color-surface);
      color: var(--color-text-muted);
      font-size: 0.8125rem; font-weight: 500;
      cursor: pointer; transition: all 0.15s;
      width: 100%;
    }
    .gs-trigger:hover { border-color: rgba(255,92,92,0.4); color: var(--color-text-primary); }
    .gs-trigger__label { flex: 1; text-align: left; }
    .gs-trigger__kbd {
      font-size: 0.625rem; padding: 1px 5px; border-radius: 4px;
      border: 1px solid var(--color-border); background: var(--color-bg);
      font-family: 'Inter', sans-serif;
    }

    /* Overlay */
    .gs-overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,0.55);
      display: flex; align-items: flex-start; justify-content: center;
      padding-top: 80px; z-index: 9999;
      backdrop-filter: blur(3px);
      animation: gsIn 0.15s ease;
    }
    @keyframes gsIn { from { opacity: 0; } to { opacity: 1; } }

    .gs-panel {
      width: 540px; max-width: 94vw;
      background: var(--color-surface);
      border-radius: 18px;
      border: 1.5px solid rgba(255,80,80,0.2);
      box-shadow: 0 28px 80px rgba(0,0,0,0.25);
      overflow: hidden;
      animation: panelIn 0.18s cubic-bezier(0.34,1.56,0.64,1);
    }
    @keyframes panelIn { from { transform: scale(0.94) translateY(-12px); opacity: 0; } to { transform: none; opacity: 1; } }

    /* Input */
    .gs-input-row {
      display: flex; align-items: center; gap: 10px;
      padding: 14px 16px;
      border-bottom: 1px solid var(--color-border);
    }
    .gs-input-icon { color: var(--color-text-muted); flex-shrink: 0; }
    .gs-input {
      flex: 1; background: none; border: none; outline: none;
      font-size: 1rem; font-weight: 500; color: var(--color-text-primary);
      font-family: 'Inter', sans-serif;
    }
    .gs-input::placeholder { color: var(--color-text-muted); }
    .gs-spinner {
      width: 16px; height: 16px; border: 2px solid var(--color-border);
      border-top-color: #FF5C5C; border-radius: 50%;
      animation: spin 0.7s linear infinite; flex-shrink: 0;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .gs-kbd-esc {
      font-size: 0.6875rem; padding: 2px 6px; border-radius: 5px;
      border: 1px solid var(--color-border); background: var(--color-bg-secondary);
      color: var(--color-text-muted); cursor: pointer;
      font-family: 'Inter', sans-serif;
    }

    /* Results area */
    .gs-results { max-height: 360px; overflow-y: auto; }

    .gs-hint { padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; }
    .gs-hint__row { display: flex; align-items: center; gap: 10px; font-size: 0.8125rem; color: var(--color-text-muted); }
    .gs-hint__emoji { width: 20px; text-align: center; }

    .gs-loading { padding: 12px 16px; display: flex; flex-direction: column; gap: 8px; }
    .gs-skeleton { height: 40px; border-radius: 8px; background: var(--color-bg-secondary); animation: pulse 1.2s ease infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }

    .gs-empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 36px 24px; }
    .gs-empty__icon { font-size: 2rem; }
    .gs-empty p { font-size: 0.875rem; color: var(--color-text-muted); margin: 0; }

    .gs-count { font-size: 0.6875rem; font-weight: 700; color: var(--color-text-muted); text-transform: uppercase; letter-spacing: 0.07em; padding: 10px 18px 4px; }

    .gs-item {
      display: flex; align-items: center; gap: 10px;
      padding: 10px 18px; cursor: pointer;
      transition: background 0.1s;
    }
    .gs-item--active { background: var(--color-bg-secondary); }
    .gs-item__emoji { font-size: 1rem; flex-shrink: 0; }
    .gs-item__body { flex: 1; min-width: 0; }
    .gs-item__label { display: block; font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .gs-item__type { font-size: 0.6875rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; }
    .gs-item__amount { font-size: 0.875rem; font-weight: 700; flex-shrink: 0; }
    .gs-item__date { font-size: 0.6875rem; color: var(--color-text-muted); flex-shrink: 0; }
    .gs-item__arrow { color: var(--color-text-muted); opacity: 0; transition: opacity 0.12s; flex-shrink: 0; }
    .gs-item--active .gs-item__arrow { opacity: 1; }

    /* Footer */
    .gs-footer {
      display: flex; gap: 14px; align-items: center;
      padding: 10px 18px;
      border-top: 1px solid var(--color-border);
      background: var(--color-bg-secondary);
    }
    .gs-footer__hint { display: flex; align-items: center; gap: 5px; font-size: 0.6875rem; color: var(--color-text-muted); }
    kbd {
      font-size: 0.625rem; padding: 1px 4px; border-radius: 3px;
      border: 1px solid var(--color-border); background: var(--color-bg);
      font-family: 'Inter', sans-serif;
    }
  `],
})
export class GlobalSearchComponent {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly closed = output<void>();

  readonly isOpen    = signal(false);
  readonly query     = signal('');
  readonly results   = signal<SearchResult[]>([]);
  readonly isLoading = signal(false);
  readonly activeIdx = signal(0);

  @ViewChild('searchInput') searchInputRef?: ElementRef<HTMLInputElement>;

  private readonly search$ = new Subject<string>();

  constructor() {
    this.search$.pipe(
      debounceTime(280),
      distinctUntilChanged(),
      switchMap(q => {
        if (q.length < 2) { this.isLoading.set(false); return of(null); }
        this.isLoading.set(true);
        return this.http.get<ApiResp<SearchResp>>(
          `${environment.apiUrl}/search?q=${encodeURIComponent(q)}&limit=6`
        ).pipe(catchError(() => of(null)));
      })
    ).subscribe(r => {
      this.isLoading.set(false);
      if (r) { this.results.set(r.data.results); this.activeIdx.set(0); }
    });
  }

  open(): void {
    this.isOpen.set(true);
    this.query.set('');
    this.results.set([]);
    setTimeout(() => this.searchInputRef?.nativeElement.focus(), 50);
  }

  close(): void {
    this.isOpen.set(false);
    this.closed.emit();
  }

  onQueryChange(q: string): void {
    this.query.set(q);
    this.search$.next(q);
  }

  navigate(item: SearchResult): void {
    void this.router.navigate([item._route]);
    this.close();
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
      e.preventDefault();
      if (this.isOpen()) { this.close(); } else { this.open(); }
    }
    if (!this.isOpen()) return;
    if (e.key === 'Escape') { this.close(); return; }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.activeIdx.update(i => Math.min(i + 1, this.results().length - 1));
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.activeIdx.update(i => Math.max(i - 1, 0));
    }
    if (e.key === 'Enter' && this.results().length > 0) {
      const item = this.results()[this.activeIdx()];
      if (item) this.navigate(item);
    }
  }

  typeEmoji(type: string): string { return TYPE_EMOJI[type] ?? '📄'; }
  typeColor(type: string): string { return TYPE_COLOR[type] ?? '#6b7280'; }
}

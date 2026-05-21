import { Component, inject, input, computed } from '@angular/core';
import { BookmarkService, BookmarkType } from '../../../core/services/bookmark.service';

@Component({
  selector: 'app-bookmark-btn',
  standalone: true,
  template: `
    <button
      type="button"
      class="bm-btn"
      [class.bm-btn--active]="isBookmarked()"
      [title]="isBookmarked() ? 'Remove bookmark' : 'Bookmark this item'"
      (click)="$event.stopPropagation(); toggle()"
    >
      <svg width="14" height="14" viewBox="0 0 24 24"
        [attr.fill]="isBookmarked() ? '#f59e0b' : 'none'"
        [attr.stroke]="isBookmarked() ? '#f59e0b' : 'currentColor'"
        stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/>
      </svg>
    </button>
  `,
  styles: [`
    .bm-btn {
      background: none;
      border: none;
      cursor: pointer;
      padding: 4px;
      border-radius: 6px;
      color: var(--color-text-muted);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: color 0.15s, background 0.15s, transform 0.15s;
      flex-shrink: 0;
    }
    .bm-btn:hover {
      color: #f59e0b;
      background: rgba(245, 158, 11, 0.1);
      transform: scale(1.1);
    }
    .bm-btn--active { color: #f59e0b; }
    .bm-btn--active:hover { background: rgba(245, 158, 11, 0.12); }
  `],
})
export class BookmarkBtnComponent {
  private readonly bookmarkSvc = inject(BookmarkService);

  readonly itemId   = input.required<string>();
  readonly itemType = input.required<BookmarkType>();
  readonly label    = input.required<string>();
  readonly amount   = input<number>();
  readonly currency = input<string>();
  readonly date     = input<string>();

  readonly isBookmarked = computed(() =>
    this.bookmarkSvc.isBookmarked(this.itemType(), this.itemId())
  );

  toggle(): void {
    this.bookmarkSvc.toggle({
      id:       this.itemId(),
      type:     this.itemType(),
      label:    this.label(),
      amount:   this.amount(),
      currency: this.currency(),
      date:     this.date(),
    });
  }
}

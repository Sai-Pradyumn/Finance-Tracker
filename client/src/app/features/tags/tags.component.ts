import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { ExpenseService } from '../expenses/services/expense.service';
import { DrillDownService, DrillRow } from '../../core/services/drill-down.service';
import { ProgressBarComponent } from '../../shared/components/progress-bar/progress-bar.component';
import { CurrencyFormatPipe } from '../../shared/pipes/currency-format.pipe';
import { TooltipDirective } from '../../shared/directives/tooltip.directive';
import { ClickableDirective } from '../../shared/directives/clickable.directive';
import { Expense, getCategoryById } from '../../shared/types/index';
import { environment } from '../../../environments/environment';

const TXN_SORTS = [{ value: 'amount', label: 'Amount' }, { value: 'transactionDate', label: 'Date' }];

interface TagStat { tag: string; total: number; count: number; avgAmount: number; percentage: number; }
interface TagData { tags: TagStat[]; totalTagged: number; totalUntagged: number; }
interface ApiResp<T> { success: boolean; data: T; }

@Component({
  selector: 'app-tags',
  standalone: true,
  imports: [RouterLink, ProgressBarComponent, CurrencyFormatPipe, TooltipDirective, ClickableDirective],
  template: `
    <div class="tg-page">

      <!-- Header -->
      <div class="tg-header">
        <div>
          <p class="tg-eyebrow">Analytics</p>
          <h1 class="tg-title">Tag Analytics</h1>
          <p class="tg-sub">Spending breakdown by tags over the last 6 months</p>
        </div>
        <a routerLink="/expenses" class="tg-link-btn">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Add Tags
        </a>
      </div>

      @if (isLoading()) {
        <div class="tg-skeleton-grid">
          @for (i of [1,2,3,4,5,6]; track i) { <div class="tg-skeleton"></div> }
        </div>
      } @else if (!data()) {
        <div class="tg-empty">
          <div class="tg-empty-icon">🏷️</div>
          <p>No tagged expenses yet</p>
          <a routerLink="/expenses" class="tg-link-btn" style="margin-top:12px;">Start Tagging</a>
        </div>
      } @else {

        <!-- Summary row -->
        <div class="tg-summary">
          <div class="tg-stat-card">
            <span class="tg-stat-value">{{ data()!.tags.length }}</span>
            <span class="tg-stat-label">Unique tags</span>
          </div>
          <div class="tg-stat-card">
            <span class="tg-stat-value">{{ data()!.totalTagged }}</span>
            <span class="tg-stat-label">Tagged expenses</span>
          </div>
          <div class="tg-stat-card">
            <span class="tg-stat-value">{{ data()!.totalUntagged }}</span>
            <span class="tg-stat-label">Untagged expenses</span>
          </div>
          <div class="tg-stat-card">
            <span class="tg-stat-value">{{ tagCoveragePercent() }}%</span>
            <span class="tg-stat-label">Tagged coverage</span>
          </div>
        </div>

        <!-- Tag cloud -->
        @if (data()!.tags.length > 0) {
          <div class="tg-section">
            <h2 class="tg-section-title">Tag Cloud</h2>
            <div class="tg-cloud">
              @for (tag of data()!.tags; track tag.tag) {
                <span class="tg-cloud-item" ftClickable
                  [style.fontSize.px]="cloudSize(tag.percentage)"
                  [style.opacity]="0.5 + tag.percentage / 100 * 0.5"
                  (click)="selectedTag.set(selectedTag() === tag.tag ? null : tag.tag)"
                  [attr.aria-label]="'Filter by tag ' + tag.tag"
                  [attr.aria-pressed]="selectedTag() === tag.tag"
                  [class.tg-cloud-item--active]="selectedTag() === tag.tag">
                  #{{ tag.tag }}
                </span>
              }
            </div>
          </div>

          <!-- Bar chart -->
          <div class="tg-section">
            <h2 class="tg-section-title">Spending by Tag</h2>
            <div class="tg-bars">
              @for (tag of displayTags(); track tag.tag) {
                <div class="tg-bar-row" style="cursor: pointer;" ftClickable (click)="openTagDrill(tag.tag)" ftTip="See every expense with this tag" [attr.aria-label]="'See every expense tagged ' + tag.tag">
                  <div class="tg-bar-label">
                    <span class="tg-bar-tag">#{{ tag.tag }}</span>
                    <span class="tg-bar-count">{{ tag.count }} tx</span>
                  </div>
                  <app-progress-bar [percentage]="tag.percentage" [color]="tagColor(tag.tag)" [showLabel]="false"></app-progress-bar>
                  <div class="tg-bar-amounts">
                    <span class="tg-bar-total">{{ tag.total | currencyFormat }}</span>
                    <span class="tg-bar-avg">avg {{ tag.avgAmount | currencyFormat }}</span>
                  </div>
                </div>
              }
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .tg-page { padding: 24px 28px; max-width: 900px; margin: 0 auto; }
    .tg-eyebrow { font-size: 0.75rem; font-weight: 600; color: #FF5C5C; letter-spacing: 0.07em; text-transform: uppercase; margin: 0 0 4px; }
    .tg-title { font-family: 'Syne', sans-serif; font-weight: 800; font-size: 1.875rem; color: var(--color-text-primary); letter-spacing: -0.03em; margin: 0 0 6px; }
    .tg-sub { font-size: 0.875rem; color: var(--color-text-muted); margin: 0; }
    .tg-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 24px; }

    .tg-link-btn {
      display: flex; align-items: center; gap: 6px;
      padding: 8px 14px; border-radius: 10px;
      border: 1.5px solid var(--color-border);
      background: none; color: var(--color-text-secondary);
      font-size: 0.8125rem; font-weight: 500;
      text-decoration: none; transition: all 0.15s;
    }
    .tg-link-btn:hover { border-color: #FF5C5C; color: #FF5C5C; }

    /* Skeleton */
    .tg-skeleton-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; margin-bottom: 24px; }
    .tg-skeleton { height: 80px; border-radius: 14px; background: var(--color-bg-secondary); animation: pulse 1.2s ease infinite; }
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }

    /* Empty */
    .tg-empty { display: flex; flex-direction: column; align-items: center; padding: 80px 24px; }
    .tg-empty-icon { font-size: 3rem; margin-bottom: 12px; }
    .tg-empty p { color: var(--color-text-muted); font-size: 0.875rem; }

    /* Summary */
    .tg-summary {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 12px; margin-bottom: 28px;
    }
    .tg-stat-card {
      display: flex; flex-direction: column; gap: 4px;
      padding: 16px 18px; border-radius: 14px;
      border: 1.5px solid var(--color-border);
      background: var(--color-surface);
    }
    .tg-stat-value { font-size: 1.5rem; font-weight: 800; color: var(--color-text-primary); letter-spacing: -0.03em; }
    .tg-stat-label { font-size: 0.75rem; font-weight: 500; color: var(--color-text-muted); }

    /* Section */
    .tg-section { margin-bottom: 28px; }
    .tg-section-title { font-size: 0.875rem; font-weight: 700; color: var(--color-text-secondary); text-transform: uppercase; letter-spacing: 0.06em; margin: 0 0 14px; }

    /* Cloud */
    .tg-cloud { display: flex; flex-wrap: wrap; gap: 10px 14px; padding: 20px; border-radius: 16px; border: 1.5px solid var(--color-border); background: var(--color-surface); }
    .tg-cloud-item { cursor: pointer; font-weight: 600; color: var(--color-text-secondary); transition: color 0.15s, transform 0.15s; user-select: none; }
    .tg-cloud-item:hover { color: #FF5C5C; transform: scale(1.08); }
    .tg-cloud-item--active { color: #FF5C5C; font-weight: 800; }

    /* Bars */
    .tg-bars { display: flex; flex-direction: column; gap: 10px; }
    .tg-bar-row { display: grid; grid-template-columns: 160px 1fr 130px; align-items: center; gap: 12px; padding: 4px 6px; border-radius: 8px; transition: background 0.15s; }
    .tg-bar-row:hover { background: var(--color-bg-secondary); }
    .tg-bar-label { display: flex; align-items: center; gap: 6px; min-width: 0; }
    .tg-bar-tag { font-size: 0.875rem; font-weight: 600; color: var(--color-text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .tg-bar-count { font-size: 0.6875rem; color: var(--color-text-muted); flex-shrink: 0; }
    .tg-bar-amounts { display: flex; flex-direction: column; align-items: flex-end; }
    .tg-bar-total { font-size: 0.875rem; font-weight: 700; color: var(--color-text-primary); }
    .tg-bar-avg { font-size: 0.6875rem; color: var(--color-text-muted); }
  `],
})
export class TagsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly expenseService = inject(ExpenseService);
  private readonly drill = inject(DrillDownService);

  readonly data      = signal<TagData | null>(null);
  readonly isLoading = signal(true);
  readonly selectedTag = signal<string | null>(null);

  readonly displayTags = computed(() => {
    const sel = this.selectedTag();
    const all = this.data()?.tags ?? [];
    return sel ? all.filter(t => t.tag === sel) : all.slice(0, 15);
  });

  readonly tagCoveragePercent = computed(() => {
    const d = this.data();
    if (!d) return 0;
    const total = d.totalTagged + d.totalUntagged;
    return total > 0 ? Math.round((d.totalTagged / total) * 100) : 0;
  });

  ngOnInit(): void {
    this.http.get<ApiResp<TagData>>(`${environment.apiUrl}/analytics/tags`).subscribe({
      next: r => { this.data.set(r.data); this.isLoading.set(false); },
      error: () => this.isLoading.set(false),
    });
  }

  // ── Drill-down: a tag → every expense carrying it (last 6 months) ───────────
  private expenseRow = (e: Expense): DrillRow => {
    const cat = getCategoryById(e.categoryId);
    return {
      _id: e._id, title: e.title, amount: e.amount, date: e.transactionDate,
      subtitle: cat?.name ?? e.categoryId, glyph: cat?.icon ?? '📦', tone: '#FF5C5C',
    };
  };

  private fetchExpenses = (params: Record<string, string | number | boolean | undefined>) =>
    this.expenseService.list(params).pipe(
      map(res => ({ items: res.items.map(this.expenseRow), pagination: res.pagination, summary: res.summary }))
    );

  openTagDrill(tag: string): void {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 6, 1).toISOString();
    this.drill.open({
      title: `#${tag} · expenses`,
      subtitle: 'Last 6 months',
      tone: 'coral',
      totalLabel: 'Total tagged',
      hasPeriod: true,
      initialParams: { tags: tag, startDate: start, endDate: now.toISOString() },
      sorts: TXN_SORTS,
      defaultSort: 'amount',
      fetch: this.fetchExpenses,
      fullView: { route: '/expenses', queryParams: { tags: tag } },
      emptyText: 'No expenses with this tag',
    });
  }

  cloudSize(pct: number): number { return 12 + Math.round(pct / 100 * 20); }

  tagColor(tag: string): string {
    const colors = ['#FF5C5C','#10b981','#8b5cf6','#f59e0b','#3b82f6','#ec4899','#14b8a6','#f97316'];
    let h = 0;
    for (let i = 0; i < tag.length; i++) h = tag.charCodeAt(i) + (h << 5) - h;
    return colors[Math.abs(h) % colors.length];
  }
}

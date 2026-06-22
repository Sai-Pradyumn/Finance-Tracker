import { Component, computed, DestroyRef, HostListener, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, switchMap, map, catchError } from 'rxjs';
import { signal } from '@angular/core';
import { DrillDownService, DrillRow } from '../../../core/services/drill-down.service';
import { createListQuery } from '../../../core/services/list-query.controller';
import { ListResult, ListSummary, PaginationMeta } from '../../types/index';
import { CurrencyFormatPipe } from '../../pipes/currency-format.pipe';
import { ListToolbarComponent } from '../list-toolbar/list-toolbar.component';
import { TotalsBarComponent } from '../totals-bar/totals-bar.component';
import { EmptyStateComponent } from '../empty-state/empty-state.component';
import { SkeletonComponent } from '../skeleton/skeleton.component';

const EMPTY_SUMMARY: ListSummary = { sum: 0, count: 0, avg: 0, min: 0, max: 0 };
const EMPTY_PAGE: PaginationMeta = { total: 0, page: 1, limit: 20, pages: 0 };

/**
 * Single app-shell overlay that renders any drill-down opened via
 * DrillDownService. Hosts its own ListQueryController (no URL sync) so the
 * overlay has the full Module Completeness toolset: period, search, sort,
 * totals across all pages, pagination — plus an "open full view" escape hatch.
 */
@Component({
  selector: 'app-drill-down-host',
  standalone: true,
  imports: [DatePipe, CurrencyFormatPipe, ListToolbarComponent, TotalsBarComponent, EmptyStateComponent, SkeletonComponent],
  template: `
    @if (svc.config(); as cfg) {
      <div class="ft-modal-backdrop" role="dialog" aria-modal="true" [attr.aria-label]="cfg.title"
           (click)="onBackdrop($event)">
        <div class="ft-modal" style="max-width:46rem;width:100%;" (click)="$event.stopPropagation()">

          <!-- Header -->
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-bottom:1rem;">
            <div style="min-width:0;">
              <h2 class="font-display" style="font-size:1.125rem;font-weight:700;letter-spacing:-0.02em;margin:0;color:var(--color-text-primary);">{{ cfg.title }}</h2>
              @if (cfg.subtitle) {
                <p style="font-size:0.8125rem;color:var(--color-text-muted);margin-top:0.2rem;">{{ cfg.subtitle }}</p>
              }
            </div>
            <button type="button" aria-label="Close" class="btn-icon" (click)="svc.close()">&times;</button>
          </div>

          <!-- Toolbar -->
          <app-list-toolbar [lq]="lq" [sorts]="cfg.sorts ?? []" [showPeriod]="showPeriod()" [accent]="accent()"
                            [searchPlaceholder]="'Search ' + cfg.title.toLowerCase() + '…'" />

          <!-- Totals -->
          <div style="margin:0.75rem 0;">
            <app-totals-bar [summary]="summary()" [loading]="loading()"
                            [totalLabel]="cfg.totalLabel ?? 'Total'" [tone]="cfg.tone ?? 'coral'" />
          </div>

          <!-- Rows -->
          <div style="max-height:48vh;overflow:auto;display:flex;flex-direction:column;gap:0.4rem;">
            @if (loading() && !rows().length) {
              <app-skeleton variant="list" [count]="5" />
            } @else if (!rows().length) {
              <app-empty-state icon="🔍" [title]="cfg.emptyText ?? 'Nothing here'"
                               description="No records match this selection." variant="compact" />
            } @else {
              @for (row of rows(); track row._id) {
                <button type="button" class="ft-list-row" style="width:100%;text-align:left;cursor:pointer;"
                        (click)="onRow(row)">
                  <span class="ft-list-icon" aria-hidden="true">{{ row.glyph ?? '•' }}</span>
                  <span style="flex:1;min-width:0;">
                    <span style="display:block;font-weight:600;color:var(--color-text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{{ row.title }}</span>
                    @if (row.subtitle || row.date) {
                      <span style="display:block;font-size:0.78rem;color:var(--color-text-muted);">
                        {{ row.subtitle }}@if (row.subtitle && row.date) { · }@if (row.date) { {{ row.date | date:'mediumDate' }} }
                      </span>
                    }
                  </span>
                  @if (row.amount !== undefined) {
                    <span style="font-weight:700;font-family:'JetBrains Mono',monospace;" [style.color]="row.tone ?? 'var(--color-text-primary)'">
                      {{ row.amount | currencyFormat }}
                    </span>
                  }
                </button>
              }
            }
          </div>

          <!-- Footer: pagination + full view -->
          <div style="display:flex;flex-wrap:wrap;gap:0.75rem;align-items:center;justify-content:space-between;margin-top:1rem;padding-top:0.875rem;border-top:1px solid var(--color-border);">
            <div style="display:flex;align-items:center;gap:0.5rem;font-size:0.8125rem;color:var(--color-text-muted);">
              @if (pagination().pages > 1) {
                <button type="button" class="btn btn-ghost btn-sm" [disabled]="lq.page() <= 1" (click)="lq.prevPage()">‹ Prev</button>
                <span>Page {{ lq.page() }} of {{ pagination().pages }}</span>
                <button type="button" class="btn btn-ghost btn-sm" [disabled]="lq.page() >= pagination().pages" (click)="lq.nextPage()">Next ›</button>
              } @else {
                <span>{{ pagination().total }} record{{ pagination().total === 1 ? '' : 's' }}</span>
              }
            </div>
            @if (cfg.fullView) {
              <button type="button" class="btn btn-secondary btn-sm" (click)="openFull(cfg.fullView)">
                {{ cfg.fullView.label ?? 'Open full view' }} →
              </button>
            }
          </div>
        </div>
      </div>
    }
  `,
})
export class DrillDownHostComponent {
  readonly svc = inject(DrillDownService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly lq = createListQuery({ defaultSort: 'createdAt', hasPeriod: true, syncUrl: false });

  readonly rows = signal<DrillRow[]>([]);
  readonly summary = signal<ListSummary>({ ...EMPTY_SUMMARY });
  readonly pagination = signal<PaginationMeta>({ ...EMPTY_PAGE });
  readonly loading = signal(false);
  private lastOpen = 0;

  readonly showPeriod = computed(() => {
    const c = this.svc.config();
    if (!c) return false;
    return c.hasPeriod ?? !!(c.initialParams?.['startDate'] || c.initialParams?.['endDate']);
  });

  readonly accent = computed(() => {
    const tone = this.svc.config()?.tone ?? 'coral';
    const map: Record<string, string> = { coral: '#FF5C5C', teal: '#0D9488', violet: '#7C3AED', gold: '#D97706', neutral: '#64748B' };
    return map[tone] ?? '#FF5C5C';
  });

  constructor() {
    // Re-seed the controller each time a drill-down is opened.
    toObservable(this.svc.opened).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(n => {
      if (n === this.lastOpen) return;
      this.lastOpen = n;
      const cfg = this.svc.config();
      if (cfg) this.seed(cfg);
    });

    // Fetch whenever the open config or the query params change.
    toObservable(computed(() => {
      const cfg = this.svc.config();
      return cfg ? { cfg, params: this.lq.params() } : null;
    })).pipe(
      switchMap(r => {
        if (!r) return of<ListResult<DrillRow> | null>(null);
        this.loading.set(true);
        return r.cfg.fetch(r.params).pipe(
          catchError(() => of<ListResult<DrillRow>>({ items: [], pagination: { ...EMPTY_PAGE }, summary: { ...EMPTY_SUMMARY } }))
        );
      }),
      map(res => res),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(res => {
      if (res) {
        this.rows.set(res.items);
        this.summary.set(res.summary);
        this.pagination.set(res.pagination);
      }
      this.loading.set(false);
    });
  }

  private seed(cfg: { defaultSort?: string; hasPeriod?: boolean; initialParams?: Record<string, string | number | boolean | undefined> }): void {
    this.lq.clearAll();
    if (cfg.defaultSort) this.lq.sortBy.set(cfg.defaultSort);
    const ip = cfg.initialParams ?? {};
    const skip = new Set(['startDate', 'endDate', 'sortBy', 'sortOrder', 'page', 'limit', 'search']);
    if (ip['startDate'] || ip['endDate']) {
      this.lq.setCustomRange(ip['startDate'] ? String(ip['startDate']) : undefined, ip['endDate'] ? String(ip['endDate']) : undefined);
    } else if (cfg.hasPeriod === false) {
      this.lq.setPreset('all');
    }
    for (const [k, v] of Object.entries(ip)) {
      if (!skip.has(k) && v !== undefined && v !== '') this.lq.setFilter(k, String(v));
    }
    if (ip['search']) this.lq.setSearch(String(ip['search']));
    if (ip['sortBy']) this.lq.sortBy.set(String(ip['sortBy']));
    if (ip['sortOrder'] === 'asc' || ip['sortOrder'] === 'desc') this.lq.setSortOrder(ip['sortOrder']);
  }

  onRow(row: DrillRow): void {
    const cfg = this.svc.config();
    if (cfg?.onRowClick) cfg.onRowClick(row);
  }

  openFull(full: { route: string | unknown[]; queryParams?: Record<string, string | number | boolean | null> }): void {
    this.svc.close();
    const commands = Array.isArray(full.route) ? full.route : [full.route];
    this.router.navigate(commands as unknown[], full.queryParams ? { queryParams: full.queryParams } : undefined);
  }

  onBackdrop(e: MouseEvent): void {
    if (e.target === e.currentTarget) this.svc.close();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.svc.config()) this.svc.close();
  }
}

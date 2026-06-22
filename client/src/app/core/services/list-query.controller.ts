import { inject, signal, computed, effect, Signal, untracked } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { RawQuery } from './list-query.util';

/**
 * Reactive controller behind the "Module Completeness Standard": one place that
 * owns a list view's period, search, sort, filters and paging as signals,
 * exposes a `params` object for the data fetch, and (optionally) mirrors the
 * whole state to the URL so a view is shareable and survives refresh.
 *
 * Create one per list component:
 *   private lq = createListQuery({ defaultSort: 'transactionDate', filterKeys: ['categoryId'] });
 */

export type PeriodPreset =
  | 'all' | 'today' | 'week' | 'month' | 'lastMonth' | 'quarter' | 'ytd' | 'year' | 'custom';

export interface ListQueryOptions {
  /** initial/default sort field */
  defaultSort: string;
  defaultOrder?: 'asc' | 'desc';
  /** default period preset (default 'month' — current month) */
  defaultPeriod?: PeriodPreset;
  /** page size (default 20) */
  pageSize?: number;
  /** does this list have a period/date dimension? (default true) */
  hasPeriod?: boolean;
  /** module-specific filter param names (for URL sync, chips, clear-all) */
  filterKeys?: string[];
  /** resolve a human-friendly chip label for an active filter (key,value) */
  labelFor?: (key: string, value: string) => string;
  /** mirror state to the URL query string (default true) */
  syncUrl?: boolean;
}

export interface PeriodOption { value: PeriodPreset; label: string; }

export const PERIOD_OPTIONS: PeriodOption[] = [
  { value: 'month', label: 'This month' },
  { value: 'lastMonth', label: 'Last month' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'quarter', label: 'This quarter' },
  { value: 'ytd', label: 'Year to date' },
  { value: 'year', label: 'This year' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom range' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function iso(d: Date): string { return d.toISOString(); }
function startOfDay(d: Date): Date { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function endOfDay(d: Date): Date { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; }

export interface DateRange { startDate?: string; endDate?: string; }

export class ListQueryController {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly search = signal('');
  readonly sortBy: ReturnType<typeof signal<string>>;
  readonly sortOrder = signal<'asc' | 'desc'>('desc');
  readonly page = signal(1);
  readonly limit: ReturnType<typeof signal<number>>;
  readonly preset = signal<PeriodPreset>('month');
  /** month anchor used when preset === 'month' */
  readonly anchorYear = signal(new Date().getFullYear());
  readonly anchorMonth = signal(new Date().getMonth()); // 0-11
  readonly customStart = signal<string | undefined>(undefined);
  readonly customEnd = signal<string | undefined>(undefined);
  readonly filters = signal<Record<string, string>>({});

  readonly hasPeriod: boolean;
  private readonly filterKeys: string[];
  private readonly defaults: { sort: string; order: 'asc' | 'desc'; period: PeriodPreset; limit: number };

  constructor(private readonly opts: ListQueryOptions) {
    this.hasPeriod = opts.hasPeriod ?? true;
    this.filterKeys = opts.filterKeys ?? [];
    this.defaults = {
      sort: opts.defaultSort,
      order: opts.defaultOrder ?? 'desc',
      period: opts.defaultPeriod ?? 'month',
      limit: opts.pageSize ?? 20,
    };
    this.sortBy = signal(this.defaults.sort);
    this.limit = signal(this.defaults.limit);
    this.sortOrder.set(this.defaults.order);
    this.preset.set(this.defaults.period);

    this.hydrateFromUrl();

    if (opts.syncUrl !== false) {
      effect(() => {
        const params = this.urlParams();
        untracked(() => {
          this.router.navigate([], {
            relativeTo: this.route,
            queryParams: params,
            queryParamsHandling: 'merge',
            replaceUrl: true,
          });
        });
      });
    }
  }

  /** Resolved date range for the active period. */
  readonly range: Signal<DateRange> = computed(() => {
    if (!this.hasPeriod) return {};
    const now = new Date();
    switch (this.preset()) {
      case 'all': return {};
      case 'today': return { startDate: iso(startOfDay(now)), endDate: iso(endOfDay(now)) };
      case 'week': {
        const day = (now.getDay() + 6) % 7; // Monday=0
        const start = startOfDay(new Date(now)); start.setDate(now.getDate() - day);
        const end = endOfDay(new Date(start)); end.setDate(start.getDate() + 6);
        return { startDate: iso(start), endDate: iso(end) };
      }
      case 'month': {
        const y = this.anchorYear(), m = this.anchorMonth();
        return { startDate: iso(new Date(y, m, 1, 0, 0, 0, 0)), endDate: iso(new Date(y, m + 1, 0, 23, 59, 59, 999)) };
      }
      case 'lastMonth': {
        const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return { startDate: iso(new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0)), endDate: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999)) };
      }
      case 'quarter': {
        const q = Math.floor(now.getMonth() / 3);
        return { startDate: iso(new Date(now.getFullYear(), q * 3, 1, 0, 0, 0, 0)), endDate: iso(new Date(now.getFullYear(), q * 3 + 3, 0, 23, 59, 59, 999)) };
      }
      case 'ytd': return { startDate: iso(new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0)), endDate: iso(endOfDay(now)) };
      case 'year': return { startDate: iso(new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0)), endDate: iso(new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999)) };
      case 'custom': return { startDate: this.customStart(), endDate: this.customEnd() };
    }
  });

  /** Human label for the active period (drives the month navigator readout). */
  readonly periodLabel = computed(() => {
    switch (this.preset()) {
      case 'month': return `${MONTHS[this.anchorMonth()]} ${this.anchorYear()}`;
      case 'custom': {
        const s = this.customStart()?.slice(0, 10) ?? '…';
        const e = this.customEnd()?.slice(0, 10) ?? '…';
        return `${s} → ${e}`;
      }
      default: return PERIOD_OPTIONS.find(p => p.value === this.preset())?.label ?? 'All time';
    }
  });

  /** Query object passed to the data layer (EntityStore / ApiService). */
  readonly params = computed<RawQuery>(() => {
    const r = this.range();
    const out: RawQuery = {
      page: this.page(),
      limit: this.limit(),
      sortBy: this.sortBy(),
      sortOrder: this.sortOrder(),
    };
    const s = this.search().trim();
    if (s) out['search'] = s;
    if (r.startDate) out['startDate'] = r.startDate;
    if (r.endDate) out['endDate'] = r.endDate;
    for (const [k, v] of Object.entries(this.filters())) {
      if (v !== undefined && v !== '') out[k] = v;
    }
    return out;
  });

  /** Active filter/search chips for the toolbar. */
  readonly chips = computed(() => {
    const list: { key: string; label: string }[] = [];
    const s = this.search().trim();
    if (s) list.push({ key: '__search', label: `“${s}”` });
    for (const [k, v] of Object.entries(this.filters())) {
      if (v !== undefined && v !== '') {
        list.push({ key: k, label: this.opts.labelFor ? this.opts.labelFor(k, v) : `${k}: ${v}` });
      }
    }
    return list;
  });

  readonly hasActiveFilters = computed(() => this.chips().length > 0);

  // ── Mutators ────────────────────────────────────────────────────────────
  setSearch(v: string): void { this.search.set(v ?? ''); this.page.set(1); }

  setSort(field: string): void {
    if (this.sortBy() === field) {
      this.sortOrder.update(o => (o === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortBy.set(field);
      this.sortOrder.set('desc');
    }
    this.page.set(1);
  }

  setSortOrder(order: 'asc' | 'desc'): void { this.sortOrder.set(order); this.page.set(1); }

  setPreset(p: PeriodPreset): void {
    if (p === 'month') { const now = new Date(); this.anchorYear.set(now.getFullYear()); this.anchorMonth.set(now.getMonth()); }
    this.preset.set(p);
    this.page.set(1);
  }

  shiftMonth(delta: number): void {
    this.preset.set('month');
    const total = this.anchorYear() * 12 + this.anchorMonth() + delta;
    this.anchorYear.set(Math.floor(total / 12));
    this.anchorMonth.set(((total % 12) + 12) % 12);
    this.page.set(1);
  }
  prevMonth(): void { this.shiftMonth(-1); }
  nextMonth(): void { this.shiftMonth(1); }
  thisMonth(): void { this.setPreset('month'); }

  setCustomRange(start?: string, end?: string): void {
    this.customStart.set(start || undefined);
    this.customEnd.set(end || undefined);
    this.preset.set('custom');
    this.page.set(1);
  }

  setFilter(key: string, value: string | number | null | undefined): void {
    this.filters.update(f => {
      const next = { ...f };
      if (value === undefined || value === null || value === '') delete next[key];
      else next[key] = String(value);
      return next;
    });
    this.page.set(1);
  }

  getFilter(key: string): string | undefined { return this.filters()[key]; }

  removeChip(key: string): void {
    if (key === '__search') this.setSearch('');
    else this.setFilter(key, undefined);
  }

  clearFilters(): void { this.filters.set({}); this.search.set(''); this.page.set(1); }

  clearAll(): void {
    this.search.set('');
    this.filters.set({});
    this.sortBy.set(this.defaults.sort);
    this.sortOrder.set(this.defaults.order);
    this.setPreset(this.defaults.period);
    this.limit.set(this.defaults.limit);
    this.page.set(1);
  }

  setPage(p: number): void { this.page.set(Math.max(1, p)); }
  nextPage(): void { this.page.update(p => p + 1); }
  prevPage(): void { this.page.update(p => Math.max(1, p - 1)); }
  setLimit(l: number): void { this.limit.set(l); this.page.set(1); }

  // ── URL persistence ───────────────────────────────────────────────────────
  private urlParams(): Record<string, string | null> {
    const p: Record<string, string | null> = {
      q: this.search().trim() || null,
      sort: this.sortBy() !== this.defaults.sort ? this.sortBy() : null,
      order: this.sortOrder() !== this.defaults.order ? this.sortOrder() : null,
      page: this.page() > 1 ? String(this.page()) : null,
      period: this.preset() !== this.defaults.period ? this.preset() : null,
      ym: this.preset() === 'month' ? `${this.anchorYear()}-${String(this.anchorMonth() + 1).padStart(2, '0')}` : null,
      from: this.preset() === 'custom' ? (this.customStart() ?? null) : null,
      to: this.preset() === 'custom' ? (this.customEnd() ?? null) : null,
    };
    const f = this.filters();
    for (const k of this.filterKeys) p[k] = f[k] ?? null;
    return p;
  }

  private hydrateFromUrl(): void {
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('q')) this.search.set(qp.get('q')!);
    if (qp.get('sort')) this.sortBy.set(qp.get('sort')!);
    if (qp.get('order') === 'asc' || qp.get('order') === 'desc') this.sortOrder.set(qp.get('order') as 'asc' | 'desc');
    if (qp.get('page')) this.page.set(Math.max(1, parseInt(qp.get('page')!, 10) || 1));
    const period = qp.get('period') as PeriodPreset | null;
    if (period) this.preset.set(period);
    const ym = qp.get('ym');
    if (ym && /^\d{4}-\d{2}$/.test(ym)) {
      const [y, m] = ym.split('-').map(Number);
      this.anchorYear.set(y); this.anchorMonth.set(m - 1);
      if (!period) this.preset.set('month');
    }
    if (qp.get('from') || qp.get('to')) {
      this.customStart.set(qp.get('from') ?? undefined);
      this.customEnd.set(qp.get('to') ?? undefined);
      if (!period) this.preset.set('custom');
    }
    const f: Record<string, string> = {};
    for (const k of this.filterKeys) { const v = qp.get(k); if (v) f[k] = v; }
    if (Object.keys(f).length) this.filters.set(f);
  }
}

export function createListQuery(opts: ListQueryOptions): ListQueryController {
  return new ListQueryController(opts);
}

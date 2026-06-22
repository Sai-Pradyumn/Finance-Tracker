import { ListResult, ListSummary, PaginationMeta } from '../../shared/types/index';

/**
 * Client-side mirror of the server's list-query machinery. Used in local/hybrid
 * storage modes so an offline list filters, sorts, paginates and totals exactly
 * like the server does — same param names, same semantics.
 */

export type LocalFilterType = 'string' | 'boolean' | 'csv' | 'number' | 'arrayNonEmpty';

export interface LocalFilterField {
  param: string;
  field?: string;
  type?: LocalFilterType;
}

export interface LocalListConfig {
  dateField?: string;
  searchFields?: string[];
  amountField?: string;
  filters?: LocalFilterField[];
  sortable?: string[];
  defaultSort?: string;
}

export type RawQuery = Record<string, string | number | boolean | undefined>;

type Row = Record<string, unknown>;

const EMPTY_SUMMARY: ListSummary = { sum: 0, count: 0, avg: 0, min: 0, max: 0 };

function str(query: RawQuery, key: string): string | undefined {
  const v = query[key];
  return v === undefined || v === null ? undefined : String(v);
}

function computeSummary(rows: Row[], amountField?: string): ListSummary {
  if (!amountField || rows.length === 0) {
    return amountField ? { ...EMPTY_SUMMARY } : { ...EMPTY_SUMMARY, count: rows.length };
  }
  let sum = 0, min = Infinity, max = -Infinity;
  for (const r of rows) {
    const n = Number(r[amountField]) || 0;
    sum += n;
    if (n < min) min = n;
    if (n > max) max = n;
  }
  return {
    sum,
    count: rows.length,
    avg: rows.length ? sum / rows.length : 0,
    min: min === Infinity ? 0 : min,
    max: max === -Infinity ? 0 : max,
  };
}

function compare(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  const na = Number(a), nb = Number(b);
  if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  const da = Date.parse(String(a)), db = Date.parse(String(b));
  if (!Number.isNaN(da) && !Number.isNaN(db)) return da - db;
  return String(a).localeCompare(String(b));
}

export function applyListQuery<T extends object>(
  source: T[],
  query: RawQuery,
  config: LocalListConfig
): ListResult<T> {
  let rows = (source as Row[]).filter(r => r['isDeleted'] !== true);

  // ── Filters ───────────────────────────────────────────────────────────────
  for (const f of config.filters ?? []) {
    const raw = str(query, f.param);
    if (raw === undefined || raw === '') continue;
    const field = f.field ?? f.param;
    rows = rows.filter(r => {
      const val = r[field];
      switch (f.type) {
        case 'boolean': return Boolean(val) === (raw === 'true');
        case 'csv': {
          const set = raw.split(',').map(s => s.trim()).filter(Boolean);
          return Array.isArray(val) ? val.some(v => set.includes(String(v))) : set.includes(String(val));
        }
        case 'number': return Number(val) === Number(raw);
        case 'arrayNonEmpty': {
          const nonEmpty = Array.isArray(val) && val.length > 0;
          return raw === 'true' ? nonEmpty : !nonEmpty;
        }
        default: return String(val) === raw;
      }
    });
  }

  // ── Amount range ──────────────────────────────────────────────────────────
  const amountField = config.amountField;
  if (amountField) {
    const min = str(query, 'minAmount');
    const max = str(query, 'maxAmount');
    if (min !== undefined && min !== '') rows = rows.filter(r => Number(r[amountField]) >= Number(min));
    if (max !== undefined && max !== '') rows = rows.filter(r => Number(r[amountField]) <= Number(max));
  }

  // ── Date range ────────────────────────────────────────────────────────────
  if (config.dateField) {
    const sd = str(query, 'startDate');
    const ed = str(query, 'endDate');
    const df = config.dateField;
    if (sd) { const t = Date.parse(sd); rows = rows.filter(r => Date.parse(String(r[df])) >= t); }
    if (ed) { const t = Date.parse(ed); rows = rows.filter(r => Date.parse(String(r[df])) <= t); }
  }

  // ── Deep search ───────────────────────────────────────────────────────────
  const term = str(query, 'search')?.trim().toLowerCase();
  if (term) {
    const num = Number(term);
    rows = rows.filter(r => {
      const inText = (config.searchFields ?? []).some(field => {
        const val = r[field];
        if (Array.isArray(val)) return val.some(v => String(v).toLowerCase().includes(term));
        return val != null && String(val).toLowerCase().includes(term);
      });
      const inAmount = !!amountField && !Number.isNaN(num) && Number(r[amountField]) === num;
      return inText || inAmount;
    });
  }

  // ── Summary over the FULL filtered set ────────────────────────────────────
  const summary = computeSummary(rows, amountField);

  // ── Sort ──────────────────────────────────────────────────────────────────
  const requested = str(query, 'sortBy');
  const sortField = requested && config.sortable?.includes(requested) ? requested : (config.defaultSort ?? 'createdAt');
  const dir = str(query, 'sortOrder') === 'asc' ? 1 : -1;
  rows = [...rows].sort((a, b) => compare(a[sortField], b[sortField]) * dir);

  // ── Pagination ────────────────────────────────────────────────────────────
  const page = Math.max(1, parseInt(str(query, 'page') ?? '1', 10) || 1);
  const limit = Math.max(1, parseInt(str(query, 'limit') ?? '20', 10) || 20);
  const total = rows.length;
  const start = (page - 1) * limit;
  const pagination: PaginationMeta = { total, page, limit, pages: Math.ceil(total / limit) || 0 };

  return { items: rows.slice(start, start + limit) as T[], pagination, summary };
}

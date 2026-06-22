import { Model, Types } from 'mongoose';
import { escapeRegex } from './regex.utils';
import { PAGINATION_DEFAULTS } from '../constants/index';

/**
 * Shared list-query machinery powering the "Module Completeness Standard":
 * every list endpoint accepts the same rich query contract (period, search,
 * multi-field sort, filters, amount range) and returns a `summary` aggregate
 * computed over the WHOLE filtered set — independent of pagination.
 *
 * A module describes its fields once via `ListConfig`; `buildListQuery` turns
 * the raw request query into a Mongo `filter` + `sort` + paging, and
 * `computeListSummary` aggregates the totals across every matching document.
 */

export type ListFilterType = 'string' | 'boolean' | 'csv' | 'number' | 'arrayNonEmpty';

export interface ListFilterField {
  /** query-string param name */
  param: string;
  /** Mongo field name (defaults to `param`) */
  field?: string;
  /** how to interpret the raw value (defaults to `string` equality) */
  type?: ListFilterType;
}

export interface ListConfig {
  /** date field used for `startDate`/`endDate` range filtering + period views */
  dateField?: string;
  /** text fields matched (case-insensitive regex, OR'd) by the `search` term */
  searchFields?: string[];
  /** numeric field that `search` also matches when the term parses as a number,
   *  and the field used for `minAmount`/`maxAmount` + the summary aggregate */
  amountField?: string;
  /** simple equality / array filters mapped from query params */
  filters?: ListFilterField[];
  /** whitelist of fields the client may sort by */
  sortable?: string[];
  /** default sort field when none/invalid is provided */
  defaultSort?: string;
  /** include soft-deleted docs? default false → adds `isDeleted: { $ne: true }` */
  includeDeleted?: boolean;
}

export interface BuiltListQuery {
  filter: Record<string, unknown>;
  sort: Record<string, 1 | -1>;
  page: number;
  limit: number;
  skip: number;
}

export interface ListSummary {
  /** sum of `amountField` across every matching document */
  sum: number;
  /** number of matching documents (across all pages) */
  count: number;
  /** average of `amountField` */
  avg: number;
  /** smallest `amountField` */
  min: number;
  /** largest `amountField` */
  max: number;
}

export function buildListQuery(
  userId: string,
  rawQuery: Record<string, string | undefined>,
  config: ListConfig
): BuiltListQuery {
  const page = Math.max(1, parseInt(rawQuery['page'] ?? '1', 10) || 1);
  const limit = Math.min(
    PAGINATION_DEFAULTS.MAX_LIMIT,
    Math.max(1, parseInt(rawQuery['limit'] ?? String(PAGINATION_DEFAULTS.LIMIT), 10) || PAGINATION_DEFAULTS.LIMIT)
  );
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
  if (!config.includeDeleted) filter['isDeleted'] = { $ne: true };

  // ── Equality / array filters ──────────────────────────────────────────────
  for (const f of config.filters ?? []) {
    const raw = rawQuery[f.param];
    if (raw === undefined || raw === '') continue;
    const field = f.field ?? f.param;
    switch (f.type) {
      case 'boolean':
        filter[field] = raw === 'true';
        break;
      case 'csv': {
        const values = raw.split(',').map(s => s.trim()).filter(Boolean);
        if (values.length) filter[field] = { $in: values };
        break;
      }
      case 'number': {
        const n = Number(raw);
        if (!Number.isNaN(n)) filter[field] = n;
        break;
      }
      case 'arrayNonEmpty':
        filter[field] = raw === 'true'
          ? { $exists: true, $not: { $size: 0 } }
          : { $size: 0 };
        break;
      default:
        filter[field] = raw;
    }
  }

  // ── Amount range ──────────────────────────────────────────────────────────
  if (config.amountField) {
    const range: Record<string, number> = {};
    const min = Number(rawQuery['minAmount']);
    const max = Number(rawQuery['maxAmount']);
    if (rawQuery['minAmount'] !== undefined && rawQuery['minAmount'] !== '' && !Number.isNaN(min)) range['$gte'] = min;
    if (rawQuery['maxAmount'] !== undefined && rawQuery['maxAmount'] !== '' && !Number.isNaN(max)) range['$lte'] = max;
    if (Object.keys(range).length) filter[config.amountField] = range;
  }

  // ── Date range (period) ───────────────────────────────────────────────────
  if (config.dateField && (rawQuery['startDate'] || rawQuery['endDate'])) {
    const dateFilter: Record<string, Date> = {};
    if (rawQuery['startDate']) dateFilter['$gte'] = new Date(rawQuery['startDate']);
    if (rawQuery['endDate']) dateFilter['$lte'] = new Date(rawQuery['endDate']);
    filter[config.dateField] = dateFilter;
  }

  // ── Deep search across many fields ────────────────────────────────────────
  const term = rawQuery['search']?.trim();
  if (term && (config.searchFields?.length || config.amountField)) {
    const rx = { $regex: escapeRegex(term), $options: 'i' };
    const or: Record<string, unknown>[] = (config.searchFields ?? []).map(field => ({ [field]: rx }));
    const num = Number(term);
    if (config.amountField && !Number.isNaN(num)) or.push({ [config.amountField]: num });
    if (or.length) filter['$or'] = or;
  }

  // ── Sort (whitelisted) ────────────────────────────────────────────────────
  const requested = rawQuery['sortBy'];
  const sortField = requested && (config.sortable?.includes(requested) ?? false)
    ? requested
    : (config.defaultSort ?? 'createdAt');
  const sortDir: 1 | -1 = rawQuery['sortOrder'] === 'asc' ? 1 : -1;

  return { filter, sort: { [sortField]: sortDir }, page, limit, skip };
}

const EMPTY_SUMMARY: ListSummary = { sum: 0, count: 0, avg: 0, min: 0, max: 0 };

export async function computeListSummary<T>(
  model: Model<T>,
  filter: Record<string, unknown>,
  amountField = 'amount'
): Promise<ListSummary> {
  const ref = `$${amountField}`;
  const result = await model.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        sum: { $sum: ref },
        count: { $sum: 1 },
        avg: { $avg: ref },
        min: { $min: ref },
        max: { $max: ref },
      },
    },
  ]);
  const r = result[0] as Partial<ListSummary> | undefined;
  if (!r) return { ...EMPTY_SUMMARY };
  return {
    sum: r.sum ?? 0,
    count: r.count ?? 0,
    avg: r.avg ?? 0,
    min: r.min ?? 0,
    max: r.max ?? 0,
  };
}

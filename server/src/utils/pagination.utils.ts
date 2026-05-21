import { PaginationQuery, PaginationMeta } from '../types/index';
import { PAGINATION_DEFAULTS } from '../constants/index';

export function parsePaginationQuery(query: Record<string, string | undefined>): PaginationQuery {
  const page = Math.max(1, parseInt(query['page'] ?? '1', 10) || 1);
  const limit = Math.min(
    PAGINATION_DEFAULTS.MAX_LIMIT,
    Math.max(1, parseInt(query['limit'] ?? String(PAGINATION_DEFAULTS.LIMIT), 10) || PAGINATION_DEFAULTS.LIMIT)
  );
  const sortBy = query['sortBy'] ?? 'createdAt';
  const sortOrder = (query['sortOrder'] === 'asc' ? 'asc' : 'desc') as 'asc' | 'desc';

  return { page, limit, sortBy, sortOrder };
}

export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  return {
    total,
    page,
    limit,
    pages: Math.ceil(total / limit),
  };
}

export function getSkipCount(page: number, limit: number): number {
  return (page - 1) * limit;
}

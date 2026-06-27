import { describe, it, expect } from 'vitest';
import { applyListQuery, LocalListConfig } from './list-query.util';

interface Txn {
  _id: string;
  title: string;
  notes?: string;
  amount: number;
  category: string;
  date: string;
  tags?: string[];
  isDeleted?: boolean;
}

const CONFIG: LocalListConfig = {
  dateField: 'date',
  amountField: 'amount',
  searchFields: ['title', 'notes', 'tags'],
  filters: [
    { param: 'category' },
    { param: 'tags', type: 'csv' },
  ],
  sortable: ['amount', 'date', 'title'],
  defaultSort: 'date',
};

const ROWS: Txn[] = [
  { _id: '1', title: 'Groceries', amount: 100, category: 'food', date: '2026-06-01', notes: 'weekly run', tags: ['essential'] },
  { _id: '2', title: 'Dinner', amount: 250, category: 'food', date: '2026-06-05', tags: ['treat'] },
  { _id: '3', title: 'Fuel', amount: 150, category: 'transport', date: '2026-06-09' },
  { _id: '4', title: 'Old item', amount: 999, category: 'food', date: '2026-05-20', isDeleted: true },
];

describe('applyListQuery — client drill engine', () => {
  it('excludes soft-deleted rows', () => {
    const res = applyListQuery(ROWS, {}, CONFIG);
    expect(res.items.map(r => r._id)).not.toContain('4');
    expect(res.pagination.total).toBe(3);
  });

  it('computes a summary over the FULL filtered set, independent of the page', () => {
    const res = applyListQuery(ROWS, { limit: 2, page: 1 }, CONFIG);
    expect(res.items).toHaveLength(2);          // page capped at limit
    expect(res.pagination.total).toBe(3);
    expect(res.pagination.pages).toBe(2);
    expect(res.summary.sum).toBe(500);          // 100 + 250 + 150, across all pages
    expect(res.summary.count).toBe(3);
    expect(res.summary.max).toBe(250);
    expect(res.summary.min).toBe(100);
  });

  it('filters by an equality field and reflects it in the summary', () => {
    const res = applyListQuery(ROWS, { category: 'food' }, CONFIG);
    expect(res.items).toHaveLength(2);          // soft-deleted food row excluded
    expect(res.summary.sum).toBe(350);
  });

  it('filters by a CSV (tag) field', () => {
    const res = applyListQuery(ROWS, { tags: 'treat' }, CONFIG);
    expect(res.items.map(r => r._id)).toEqual(['2']);
  });

  it('applies an amount range', () => {
    const res = applyListQuery(ROWS, { minAmount: 120, maxAmount: 200 }, CONFIG);
    expect(res.items.map(r => r._id)).toEqual(['3']);
  });

  it('applies a date range', () => {
    const res = applyListQuery(ROWS, { startDate: '2026-06-01', endDate: '2026-06-06' }, CONFIG);
    expect(res.items.map(r => r._id).sort()).toEqual(['1', '2']);
  });

  it('deep-searches across text fields and tags', () => {
    const byNote = applyListQuery(ROWS, { search: 'weekly' }, CONFIG);
    expect(byNote.items.map(r => r._id)).toEqual(['1']);

    const byTag = applyListQuery(ROWS, { search: 'essential' }, CONFIG);
    expect(byTag.items.map(r => r._id)).toEqual(['1']);
  });

  it('deep-searches by exact numeric amount', () => {
    const res = applyListQuery(ROWS, { search: '150' }, CONFIG);
    expect(res.items.map(r => r._id)).toEqual(['3']);
  });

  it('sorts by amount ascending and descending', () => {
    const asc = applyListQuery(ROWS, { sortBy: 'amount', sortOrder: 'asc' }, CONFIG);
    expect(asc.items.map(r => r.amount)).toEqual([100, 150, 250]);

    const desc = applyListQuery(ROWS, { sortBy: 'amount', sortOrder: 'desc' }, CONFIG);
    expect(desc.items.map(r => r.amount)).toEqual([250, 150, 100]);
  });

  it('ignores a non-whitelisted sort field and falls back to the default field', () => {
    // 'category' is not whitelisted → falls back to default field (date); the
    // requested 'asc' order still applies, so oldest-first.
    const res = applyListQuery(ROWS, { sortBy: 'category', sortOrder: 'asc' }, CONFIG);
    expect(res.items.map(r => r._id)).toEqual(['1', '2', '3']);
  });

  it('paginates correctly', () => {
    const page2 = applyListQuery(ROWS, { sortBy: 'amount', sortOrder: 'asc', limit: 2, page: 2 }, CONFIG);
    expect(page2.items.map(r => r.amount)).toEqual([250]);
    expect(page2.pagination.page).toBe(2);
  });

  it('returns an empty, well-formed result for no matches', () => {
    const res = applyListQuery(ROWS, { category: 'nonexistent' }, CONFIG);
    expect(res.items).toHaveLength(0);
    expect(res.pagination.total).toBe(0);
    expect(res.summary).toEqual({ sum: 0, count: 0, avg: 0, min: 0, max: 0 });
  });
});

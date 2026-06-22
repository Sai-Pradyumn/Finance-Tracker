import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { EntityStoreService } from '../../../core/services/entity-store.service';
import { LocalListConfig } from '../../../core/services/list-query.util';
import { Expense, PaginationMeta, ListResult } from '../../../shared/types/index';

export interface ExpenseQuery {
  page?: number;
  limit?: number;
  categoryId?: string;
  paymentMethod?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  tags?: string;
  minAmount?: number;
  maxAmount?: number;
  hasAttachments?: boolean;
  isRecurring?: boolean;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** Client mirror of the server's EXPENSE_LIST_CONFIG (keeps offline parity). */
export const EXPENSE_LIST_CONFIG: LocalListConfig = {
  dateField: 'transactionDate',
  amountField: 'amount',
  searchFields: ['title', 'notes', 'tags', 'categoryId', 'subCategoryId', 'paymentMethod'],
  filters: [
    { param: 'categoryId' },
    { param: 'subCategoryId' },
    { param: 'paymentMethod' },
    { param: 'isRecurring', type: 'boolean' },
    { param: 'tags', type: 'csv' },
    { param: 'hasAttachments', field: 'attachments', type: 'arrayNonEmpty' },
  ],
  sortable: ['amount', 'transactionDate', 'createdAt', 'updatedAt', 'title', 'categoryId'],
  defaultSort: 'transactionDate',
};

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly api = inject(ApiService);
  private readonly store = inject(EntityStoreService).for<Expense>({
    endpoint: '/expenses',
    store: 'expenses',
    list: EXPENSE_LIST_CONFIG,
  });

  /** Standard list: page of items + paging + full-set summary (totals across all pages). */
  list(query?: ExpenseQuery): Observable<ListResult<Expense>> {
    return this.store.list(query as Record<string, string | number | boolean | undefined>);
  }

  /** Back-compat shape for the current list component (items + pagination only). */
  getExpenses(query?: ExpenseQuery): Observable<{ items: Expense[]; pagination: PaginationMeta }> {
    return this.list(query).pipe(map(r => ({ items: r.items, pagination: r.pagination })));
  }

  getExpenseById(id: string): Observable<Expense> {
    return this.store.getById(id);
  }

  createExpense(data: Partial<Expense>): Observable<Expense> {
    return this.store.create(data);
  }

  updateExpense(id: string, data: Partial<Expense>): Observable<Expense> {
    return this.store.update(id, data);
  }

  deleteExpense(id: string): Observable<void> {
    return this.store.remove(id);
  }

  getAnalytics(query?: { startDate?: string; endDate?: string }): Observable<unknown> {
    return this.api.get('/expenses/analytics', query as Record<string, string | number | boolean | undefined>);
  }
}

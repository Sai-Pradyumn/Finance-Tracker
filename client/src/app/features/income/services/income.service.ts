import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { EntityStoreService } from '../../../core/services/entity-store.service';
import { LocalListConfig } from '../../../core/services/list-query.util';
import { Income, PaginationMeta, ListResult } from '../../../shared/types/index';

export interface IncomeQuery {
  page?: number;
  limit?: number;
  source?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  isRecurring?: boolean;
  minAmount?: number;
  maxAmount?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** Client mirror of the server's INCOME_LIST_CONFIG (offline parity). */
export const INCOME_LIST_CONFIG: LocalListConfig = {
  dateField: 'transactionDate',
  amountField: 'amount',
  searchFields: ['title', 'notes', 'source'],
  filters: [
    { param: 'source' },
    { param: 'isRecurring', type: 'boolean' },
  ],
  sortable: ['amount', 'transactionDate', 'createdAt', 'updatedAt', 'title', 'source'],
  defaultSort: 'transactionDate',
};

@Injectable({ providedIn: 'root' })
export class IncomeService {
  private readonly store = inject(EntityStoreService).for<Income>({
    endpoint: '/income',
    store: 'income',
    list: INCOME_LIST_CONFIG,
  });

  list(query?: IncomeQuery): Observable<ListResult<Income>> {
    return this.store.list(query as Record<string, string | number | boolean | undefined>);
  }

  getIncomes(query?: IncomeQuery): Observable<{ items: Income[]; pagination: PaginationMeta }> {
    return this.list(query).pipe(map(r => ({ items: r.items, pagination: r.pagination })));
  }

  getIncomeById(id: string): Observable<Income> { return this.store.getById(id); }
  createIncome(data: Partial<Income>): Observable<Income> { return this.store.create(data); }
  updateIncome(id: string, data: Partial<Income>): Observable<Income> { return this.store.update(id, data); }
  deleteIncome(id: string): Observable<void> { return this.store.remove(id); }
}

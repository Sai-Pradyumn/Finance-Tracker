import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { EntityStoreService } from '../../../core/services/entity-store.service';
import { LocalListConfig } from '../../../core/services/list-query.util';
import { Transfer, PaginationMeta, ListResult } from '../../../shared/types/index';

export interface TransferQuery {
  page?: number;
  limit?: number;
  transferType?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  minAmount?: number;
  maxAmount?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** Client mirror of the server's TRANSFER_LIST_CONFIG (offline parity). */
export const TRANSFER_LIST_CONFIG: LocalListConfig = {
  dateField: 'transactionDate',
  amountField: 'amount',
  searchFields: ['fromAccount', 'toAccount', 'notes', 'transferType'],
  filters: [{ param: 'transferType' }],
  sortable: ['amount', 'transactionDate', 'createdAt', 'updatedAt', 'fromAccount', 'toAccount'],
  defaultSort: 'transactionDate',
};

@Injectable({ providedIn: 'root' })
export class TransferService {
  private readonly store = inject(EntityStoreService).for<Transfer>({
    endpoint: '/transfers',
    store: 'transfers',
    list: TRANSFER_LIST_CONFIG,
  });

  list(query?: TransferQuery): Observable<ListResult<Transfer>> {
    return this.store.list(query as Record<string, string | number | boolean | undefined>);
  }

  getTransfers(query?: TransferQuery): Observable<{ items: Transfer[]; pagination: PaginationMeta }> {
    return this.list(query).pipe(map(r => ({ items: r.items, pagination: r.pagination })));
  }

  getTransferById(id: string): Observable<Transfer> { return this.store.getById(id); }
  createTransfer(data: Partial<Transfer>): Observable<Transfer> { return this.store.create(data); }
  updateTransfer(id: string, data: Partial<Transfer>): Observable<Transfer> { return this.store.update(id, data); }
  deleteTransfer(id: string): Observable<void> { return this.store.remove(id); }
}

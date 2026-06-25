import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { EntityStoreService } from '../../core/services/entity-store.service';
import { LocalListConfig } from '../../core/services/list-query.util';
import { ListResult } from '../../shared/types/index';

export type InvestmentType = 'fd' | 'rd' | 'sip' | 'ppf' | 'nsc' | 'bond';

export interface Investment {
  _id: string;
  userId?: string;
  type: InvestmentType;
  name: string;
  principal: number;
  rate: number;
  startDate: string;
  maturityDate?: string;
  monthlyAmount?: number;
  tenureMonths?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface InvestmentSummary {
  totalInvested: number;
  totalMaturity: number;
  totalGain: number;
  gainPercent: number;
  count: number;
  maturingSoon: Array<{ _id: string; name: string; type: string; maturityValue: number; maturityDate: string | null }>;
}

/** Client mirror of the server's INVESTMENT_LIST_CONFIG. */
export const INVESTMENT_LIST_CONFIG: LocalListConfig = {
  dateField: 'startDate',
  amountField: 'principal',
  searchFields: ['name', 'notes', 'type'],
  filters: [{ param: 'type' }],
  sortable: ['principal', 'rate', 'startDate', 'maturityDate', 'createdAt', 'name'],
  defaultSort: 'startDate',
};

@Injectable({ providedIn: 'root' })
export class InvestmentService {
  private readonly api = inject(ApiService);
  private readonly store = inject(EntityStoreService).for<Investment>({
    endpoint: '/investments',
    list: INVESTMENT_LIST_CONFIG,
  });

  list(query?: Record<string, string | number | boolean | undefined>): Observable<ListResult<Investment>> {
    return this.store.list(query);
  }

  /** Full portfolio (the tracker computes per-instrument maturity client-side). */
  getAll(): Observable<Investment[]> {
    return this.list({ limit: 500 }).pipe(map(r => r.items));
  }

  getSummary(): Observable<InvestmentSummary> {
    return this.api.get<InvestmentSummary>('/investments/summary');
  }

  create(data: Partial<Investment>): Observable<Investment> { return this.store.create(data); }
  update(id: string, data: Partial<Investment>): Observable<Investment> { return this.store.update(id, data); }
  delete(id: string): Observable<void> { return this.store.remove(id); }
}

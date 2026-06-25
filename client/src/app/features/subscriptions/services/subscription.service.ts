import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { EntityStoreService } from '../../../core/services/entity-store.service';
import { LocalListConfig } from '../../../core/services/list-query.util';
import { Subscription, ListResult } from '../../../shared/types/index';

export interface SubscriptionQuery {
  page?: number;
  limit?: number;
  billingCycle?: string;
  isActive?: boolean;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  minAmount?: number;
  maxAmount?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/** Client mirror of the server's SUBSCRIPTION_LIST_CONFIG. */
export const SUBSCRIPTION_LIST_CONFIG: LocalListConfig = {
  dateField: 'nextBillingDate',
  amountField: 'amount',
  searchFields: ['name', 'categoryId', 'website', 'billingCycle'],
  filters: [
    { param: 'billingCycle' },
    { param: 'isActive', type: 'boolean' },
    { param: 'categoryId' },
  ],
  sortable: ['amount', 'nextBillingDate', 'createdAt', 'updatedAt', 'name', 'billingCycle'],
  defaultSort: 'nextBillingDate',
};

@Injectable({ providedIn: 'root' })
export class SubscriptionService {
  private readonly api = inject(ApiService);
  private readonly store = inject(EntityStoreService).for<Subscription>({
    endpoint: '/subscriptions',
    list: SUBSCRIPTION_LIST_CONFIG,
  });

  list(query?: SubscriptionQuery): Observable<ListResult<Subscription>> {
    return this.store.list(query as Record<string, string | number | boolean | undefined>);
  }

  /** All subscriptions (used by audit/analysis screens). */
  getSubscriptions(): Observable<Subscription[]> {
    return this.list({ limit: 500 }).pipe(map(r => r.items));
  }

  getById(id: string): Observable<Subscription> { return this.store.getById(id); }
  create(data: Partial<Subscription>): Observable<Subscription> { return this.store.create(data); }
  update(id: string, data: Partial<Subscription>): Observable<Subscription> { return this.store.update(id, data); }
  delete(id: string): Observable<void> { return this.store.remove(id); }

  getUpcomingRenewals(days = 30): Observable<Subscription[]> {
    return this.api.get<Subscription[]>('/subscriptions/upcoming', { days });
  }

  getMonthlySpend(): Observable<{ totalMonthly: number; totalYearly: number; items: unknown[] }> {
    return this.api.get<{ totalMonthly: number; totalYearly: number; items: unknown[] }>('/subscriptions/monthly-spend');
  }

  toggleActive(id: string, isActive: boolean): Observable<Subscription> {
    return this.update(id, { isActive });
  }
}

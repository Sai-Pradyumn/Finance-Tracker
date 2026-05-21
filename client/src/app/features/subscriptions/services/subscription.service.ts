import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Subscription } from '../../../shared/types/index';

@Injectable({ providedIn: 'root' })
export class SubscriptionService {
  private readonly api = inject(ApiService);

  getSubscriptions(): Observable<Subscription[]> {
    return this.api.get<Subscription[]>('/subscriptions');
  }

  getById(id: string): Observable<Subscription> {
    return this.api.get<Subscription>(`/subscriptions/${id}`);
  }

  create(data: Partial<Subscription>): Observable<Subscription> {
    return this.api.post<Subscription>('/subscriptions', data);
  }

  update(id: string, data: Partial<Subscription>): Observable<Subscription> {
    return this.api.patch<Subscription>(`/subscriptions/${id}`, data);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`/subscriptions/${id}`);
  }

  getUpcomingRenewals(days = 30): Observable<Subscription[]> {
    return this.api.get<Subscription[]>('/subscriptions/upcoming', { days });
  }

  getMonthlySpend(): Observable<{ totalMonthly: number; totalYearly: number }> {
    return this.api.get<{ totalMonthly: number; totalYearly: number }>('/subscriptions/monthly-spend');
  }

  toggleActive(id: string, isActive: boolean): Observable<Subscription> {
    return this.api.patch<Subscription>(`/subscriptions/${id}`, { isActive });
  }
}

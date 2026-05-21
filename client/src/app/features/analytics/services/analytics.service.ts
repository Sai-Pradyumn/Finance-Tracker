import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { DashboardAnalytics, CashFlowData, SpendingTrend, FinancialScore } from '../../../shared/types/index';

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly api = inject(ApiService);

  getDashboard(): Observable<DashboardAnalytics> {
    return this.api.get<DashboardAnalytics>('/analytics/dashboard');
  }

  getSpendingTrends(period: '7d' | '30d' | '90d' | '1y'): Observable<SpendingTrend[]> {
    return this.api.get<SpendingTrend[]>('/analytics/spending-trends', { period });
  }

  getCashFlow(months = 6): Observable<CashFlowData[]> {
    return this.api.get<CashFlowData[]>('/analytics/cash-flow', { months });
  }

  getFinancialScore(): Observable<FinancialScore> {
    return this.api.get<FinancialScore>('/analytics/financial-score');
  }
}

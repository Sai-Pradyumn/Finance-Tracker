import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Budget, BudgetStatus } from '../../../shared/types/index';

@Injectable({ providedIn: 'root' })
export class BudgetService {
  private readonly api = inject(ApiService);

  getBudgets(year?: number, month?: number): Observable<Budget[]> {
    const query: Record<string, number> = {};
    if (year) query['year'] = year;
    if (month) query['month'] = month;
    return this.api.get<Budget[]>('/budgets', query as Record<string, string | number | boolean | undefined>);
  }

  getBudgetStatus(year: number, month: number): Observable<BudgetStatus[]> {
    return this.api.get<BudgetStatus[]>('/budgets/status', { year, month });
  }

  getBudgetById(id: string): Observable<Budget> {
    return this.api.get<Budget>(`/budgets/${id}`);
  }

  createBudget(data: Partial<Budget>): Observable<Budget> {
    return this.api.post<Budget>('/budgets', data);
  }

  updateBudget(id: string, data: Partial<Budget>): Observable<Budget> {
    return this.api.patch<Budget>(`/budgets/${id}`, data);
  }

  deleteBudget(id: string): Observable<void> {
    return this.api.delete<void>(`/budgets/${id}`);
  }
}

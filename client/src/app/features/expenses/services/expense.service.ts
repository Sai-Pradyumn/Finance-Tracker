import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Expense, PaginationMeta } from '../../../shared/types/index';

export interface ExpenseQuery {
  page?: number;
  limit?: number;
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

@Injectable({ providedIn: 'root' })
export class ExpenseService {
  private readonly api = inject(ApiService);

  getExpenses(query?: ExpenseQuery): Observable<{ items: Expense[]; pagination: PaginationMeta }> {
    return this.api.getPaginated<Expense>('/expenses', query as Record<string, string | number | boolean | undefined>);
  }

  getExpenseById(id: string): Observable<Expense> {
    return this.api.get<Expense>(`/expenses/${id}`);
  }

  createExpense(data: Partial<Expense>): Observable<Expense> {
    return this.api.post<Expense>('/expenses', data);
  }

  updateExpense(id: string, data: Partial<Expense>): Observable<Expense> {
    return this.api.patch<Expense>(`/expenses/${id}`, data);
  }

  deleteExpense(id: string): Observable<void> {
    return this.api.delete<void>(`/expenses/${id}`);
  }

  getAnalytics(query?: { startDate?: string; endDate?: string }): Observable<unknown> {
    return this.api.get('/expenses/analytics', query as Record<string, string | number | boolean | undefined>);
  }
}

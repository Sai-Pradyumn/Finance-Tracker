import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Income, PaginationMeta } from '../../../shared/types/index';

export interface IncomeQuery {
  page?: number;
  limit?: number;
  source?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

@Injectable({ providedIn: 'root' })
export class IncomeService {
  private readonly api = inject(ApiService);

  getIncomes(query?: IncomeQuery): Observable<{ items: Income[]; pagination: PaginationMeta }> {
    return this.api.getPaginated<Income>('/income', query as Record<string, string | number | boolean | undefined>);
  }

  getIncomeById(id: string): Observable<Income> {
    return this.api.get<Income>(`/income/${id}`);
  }

  createIncome(data: Partial<Income>): Observable<Income> {
    return this.api.post<Income>('/income', data);
  }

  updateIncome(id: string, data: Partial<Income>): Observable<Income> {
    return this.api.patch<Income>(`/income/${id}`, data);
  }

  deleteIncome(id: string): Observable<void> {
    return this.api.delete<void>(`/income/${id}`);
  }
}

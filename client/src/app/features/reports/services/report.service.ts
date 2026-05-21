import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { ToastService } from '../../../core/services/toast.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';

export interface MonthlyReport {
  year: number;
  month: number;
  totalIncome: number;
  totalExpenses: number;
  netSavings: number;
  savingsRate: number;
  categoryBreakdown: Array<{
    categoryId: string;
    categoryName: string;
    total: number;
    count: number;
    percentage: number;
  }>;
  previousMonth?: {
    totalIncome: number;
    totalExpenses: number;
    netSavings: number;
  };
}

@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly api = inject(ApiService);
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);

  getMonthlyReport(year: number, month: number): Observable<MonthlyReport> {
    return this.api.get<MonthlyReport>('/reports/monthly', { year, month });
  }

  getYearlyReport(year: number): Observable<unknown> {
    return this.api.get('/reports/yearly', { year });
  }

  exportCSV(startDate: string, endDate: string, type: 'expenses' | 'income' | 'all'): void {
    const rawToken = localStorage.getItem('accessToken');
    const token = rawToken ? rawToken.replace(/^"|"$/g, '') : '';
    const url = `${environment.apiUrl}/reports/export?startDate=${startDate}&endDate=${endDate}&type=${type}`;

    this.http.get(url, {
      headers: { Authorization: `Bearer ${token}` },
      responseType: 'blob',
    }).subscribe({
      next: blob => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `report_${type}_${startDate}_${endDate}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(link.href);
      },
      error: () => this.toast.error('Failed to export CSV. Please try again.'),
    });
  }
}

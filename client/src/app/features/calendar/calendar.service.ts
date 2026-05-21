import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export interface DayItem {
  _id: string;
  title?: string;
  amount: number;
  type: 'expense' | 'income' | 'subscription';
}

export interface DayFinancialData {
  date: string;
  expenses: number;
  income: number;
  subscriptions: number;
  count: number;
  items: DayItem[];
}

export interface CalendarMonthData {
  days: Record<string, DayFinancialData>;
}

@Injectable({ providedIn: 'root' })
export class CalendarService {
  private readonly api = inject(ApiService);

  getMonthData(year: number, month: number): Observable<Record<string, DayFinancialData>> {
    const pad = (n: number) => n.toString().padStart(2, '0');
    const startDate = `${year}-${pad(month)}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${year}-${pad(month)}-${pad(lastDay)}`;

    return forkJoin({
      expenses: this.api.get<unknown[]>('/expenses', { startDate, endDate, limit: '500' }),
      income: this.api.get<unknown[]>('/income', { startDate, endDate, limit: '500' }),
      subscriptions: this.api.get<unknown[]>('/subscriptions', { isActive: 'true', limit: '100' }),
    }).pipe(
      map(({ expenses, income, subscriptions }) => {
        const days: Record<string, DayFinancialData> = {};

        const getDay = (date: string) => {
          if (!days[date]) days[date] = { date, expenses: 0, income: 0, subscriptions: 0, count: 0, items: [] };
          return days[date];
        };

        // Convert server ISO date to local YYYY-MM-DD to avoid UTC offset shifting the day
        const toLocal = (iso: string): string => {
          const d = new Date(iso);
          return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
        };

        const expArr = Array.isArray(expenses) ? expenses : (expenses as { items?: unknown[] }).items ?? [];
        for (const e of expArr) {
          const item = e as { _id?: string; transactionDate?: string; amount?: number; title?: string };
          if (item.transactionDate) {
            const d = toLocal(item.transactionDate);
            const day = getDay(d);
            day.expenses += item.amount ?? 0;
            day.count++;
            day.items.push({ _id: item._id ?? '', title: item.title, amount: item.amount ?? 0, type: 'expense' });
          }
        }

        const incArr = Array.isArray(income) ? income : (income as { items?: unknown[] }).items ?? [];
        for (const i of incArr) {
          const item = i as { _id?: string; transactionDate?: string; amount?: number; title?: string };
          if (item.transactionDate) {
            const d = toLocal(item.transactionDate);
            const day = getDay(d);
            day.income += item.amount ?? 0;
            day.count++;
            day.items.push({ _id: item._id ?? '', title: item.title, amount: item.amount ?? 0, type: 'income' });
          }
        }

        const subArr = Array.isArray(subscriptions) ? subscriptions : (subscriptions as { items?: unknown[] }).items ?? [];
        for (const s of subArr) {
          const item = s as { _id?: string; nextBillingDate?: string; amount?: number; title?: string; name?: string };
          if (item.nextBillingDate) {
            const d = toLocal(item.nextBillingDate);
            if (d >= startDate && d <= endDate) {
              const day = getDay(d);
              day.subscriptions += item.amount ?? 0;
              day.count++;
              day.items.push({ _id: item._id ?? '', title: item.name ?? item.title, amount: item.amount ?? 0, type: 'subscription' });
            }
          }
        }

        return days;
      })
    );
  }
}

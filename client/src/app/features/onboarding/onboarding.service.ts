import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, of, catchError, map } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export interface OnboardingPayload {
  income: number;
  categories: string[];
  budget: number;
  goalTitle: string;
  goalAmount: number;
  goalDeadline: string;
}

/** Maps the wizard's generic category chips to real expense-category ids so the
 *  seeded budgets line up with expenses the user logs later. */
const CATEGORY_MAP: Record<string, string> = {
  food: 'food_dining',
  transport: 'transport',
  housing: 'rent',
  health: 'health',
  shopping: 'shopping',
  entertainment: 'entertainment',
  education: 'education',
  subscriptions: 'subscriptions',
  investments: 'investments',
  // 'savings' is not a spend category — intentionally unmapped
};

@Injectable({ providedIn: 'root' })
export class OnboardingService {
  private readonly api = inject(ApiService);

  /**
   * Persist the wizard results as real starter data (income, budgets, goal) and
   * stamp `onboardingCompletedAt` on the user. Each write is independently
   * fault-tolerant so a single validation hiccup never blocks completion.
   */
  persist(data: OnboardingPayload): Observable<void> {
    const reqs: Observable<unknown>[] = [];
    const soft = <T>(o: Observable<T>) => o.pipe(catchError(() => of(null)));

    if (data.income > 0) {
      reqs.push(soft(this.api.post('/income', {
        title: 'Monthly Income',
        amount: data.income,
        source: 'Salary',
        transactionDate: new Date().toISOString(),
        isRecurring: true,
        recurringInterval: 'monthly',
      })));
    }

    const mapped = data.categories.map(c => CATEGORY_MAP[c]).filter((id): id is string => !!id);
    if (data.budget > 0 && mapped.length > 0) {
      const per = Math.max(1, Math.round(data.budget / mapped.length));
      const now = new Date();
      for (const categoryId of mapped) {
        reqs.push(soft(this.api.post('/budgets', {
          categoryId,
          amount: per,
          period: 'monthly',
          month: now.getMonth() + 1,
          year: now.getFullYear(),
          alertThreshold: 80,
        })));
      }
    }

    if (data.goalTitle.trim() && data.goalAmount > 0) {
      reqs.push(soft(this.api.post('/goals', {
        title: data.goalTitle.trim(),
        targetAmount: data.goalAmount,
        deadline: data.goalDeadline || undefined,
      })));
    }

    // Always stamp completion last so the wizard never re-shows after seeding.
    reqs.push(soft(this.api.patch('/users/profile', { onboardingCompletedAt: new Date().toISOString() })));

    return forkJoin(reqs).pipe(map(() => undefined));
  }
}

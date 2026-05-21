import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { Goal } from '../../../shared/types/index';

@Injectable({ providedIn: 'root' })
export class GoalService {
  private readonly api = inject(ApiService);

  getGoals(): Observable<Goal[]> {
    return this.api.get<Goal[]>('/goals');
  }

  getGoalById(id: string): Observable<Goal> {
    return this.api.get<Goal>(`/goals/${id}`);
  }

  createGoal(data: Partial<Goal>): Observable<Goal> {
    return this.api.post<Goal>('/goals', data);
  }

  updateGoal(id: string, data: Partial<Goal>): Observable<Goal> {
    return this.api.patch<Goal>(`/goals/${id}`, data);
  }

  deleteGoal(id: string): Observable<void> {
    return this.api.delete<void>(`/goals/${id}`);
  }

  contributeToGoal(id: string, amount: number): Observable<Goal> {
    return this.api.post<Goal>(`/goals/${id}/contribute`, { amount });
  }
}

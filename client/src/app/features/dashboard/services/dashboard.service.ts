import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { DashboardAnalytics } from '../../../shared/types/index';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly api = inject(ApiService);

  getDashboardAnalytics(): Observable<DashboardAnalytics> {
    return this.api.get<DashboardAnalytics>('/analytics/dashboard');
  }
}

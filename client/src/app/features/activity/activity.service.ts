import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { ListResult } from '../../shared/types/index';

export type ActivityAction = 'created' | 'updated' | 'deleted';

export interface ActivityLog {
  _id: string;
  action: ActivityAction;
  entityType: string;
  entityId: string;
  title: string;
  amount?: number;
  createdAt: string;
}

export interface ActivityQuery {
  page?: number;
  limit?: number;
  entityType?: string;
  action?: ActivityAction;
}

/** Reads the server-side audit log (create/edit/delete across core entities). */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly api = inject(ApiService);

  list(query: ActivityQuery = {}): Observable<ListResult<ActivityLog>> {
    return this.api.getList<ActivityLog>('/activity', query as Record<string, string | number | boolean | undefined>);
  }
}

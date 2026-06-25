import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export interface PlannedEvent {
  id: string;
  eventId: string;
  targetDate: string;
  customCost: number;
  currentSaved: number;
  monthlyContribution: number;
  notes?: string;
}

export interface LifeEventState {
  plannedEvents: PlannedEvent[];
}

/** Life Event Planner state (planned milestones), persisted to the backend. */
@Injectable({ providedIn: 'root' })
export class LifeEventService {
  private readonly api = inject(ApiService);

  getState(): Observable<LifeEventState> {
    return this.api.get<LifeEventState>('/lifeevents');
  }

  saveState(state: LifeEventState): Observable<LifeEventState> {
    return this.api.post<LifeEventState>('/lifeevents', state);
  }
}

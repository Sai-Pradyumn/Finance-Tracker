import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export type MilestoneType = 'wealth' | 'habit' | 'life' | 'custom';
export type MilestoneRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface Milestone {
  id: string;
  type: MilestoneType;
  icon: string;
  title: string;
  description: string;
  targetValue?: number;
  achievedOn?: string;
  isAchieved: boolean;
  rarity: MilestoneRarity;
  color: string;
}

export interface LifeEvent {
  id: string;
  icon: string;
  title: string;
  date: string;
  note: string;
}

export interface MilestoneState {
  milestones: Milestone[];
  lifeEvents: LifeEvent[];
}

/**
 * Milestones progress + life-events timeline, persisted to the backend as a
 * single per-user state document (replaces the old localStorage store). The
 * preset milestone catalog stays client-side; only the user's progress travels.
 */
@Injectable({ providedIn: 'root' })
export class MilestoneService {
  private readonly api = inject(ApiService);

  getState(): Observable<MilestoneState> {
    return this.api.get<MilestoneState>('/milestones');
  }

  saveState(state: MilestoneState): Observable<MilestoneState> {
    return this.api.post<MilestoneState>('/milestones', state);
  }
}

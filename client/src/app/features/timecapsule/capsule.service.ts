import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export interface CapsulePredictions {
  savingsTarget: number;
  topGoal: string;
  wishToStop: string;
}

export interface Capsule {
  _id: string;
  title: string;
  message: string;
  predictions: CapsulePredictions;
  createdAt: string;
  unlockAt: string;
  unlocked: boolean;
}

export interface CreateCapsuleInput {
  title: string;
  message: string;
  predictions: CapsulePredictions;
  lockMonths: 3 | 6 | 12;
}

/** Time-capsule letters, persisted to the backend (replaces the localStorage store). */
@Injectable({ providedIn: 'root' })
export class CapsuleService {
  private readonly api = inject(ApiService);

  getCapsules(): Observable<Capsule[]> {
    return this.api.get<Capsule[]>('/capsules');
  }

  create(data: CreateCapsuleInput): Observable<Capsule> {
    return this.api.post<Capsule>('/capsules', data);
  }

  /** Persist that a capsule has crossed its unlock date. */
  markUnlocked(id: string): Observable<Capsule> {
    return this.api.patch<Capsule>(`/capsules/${id}`, { unlocked: true });
  }

  remove(id: string): Observable<void> {
    return this.api.delete<void>(`/capsules/${id}`);
  }
}

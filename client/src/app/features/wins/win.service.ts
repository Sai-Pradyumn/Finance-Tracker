import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export type WinCategory = 'bill' | 'salary' | 'subscription' | 'purchase' | 'loan' | 'other';

export interface Win {
  _id: string;
  description: string;
  category: WinCategory;
  originalAmount: number;
  finalAmount: number;
  date: string;
  note?: string;
}

export interface CreateWinInput {
  description: string;
  category: WinCategory;
  originalAmount: number;
  finalAmount: number;
  date: string;
  note?: string;
}

/** Negotiation Wins, persisted to the backend (replaces the old localStorage store). */
@Injectable({ providedIn: 'root' })
export class WinService {
  private readonly api = inject(ApiService);

  getWins(): Observable<Win[]> {
    return this.api.get<Win[]>('/wins');
  }

  create(data: CreateWinInput): Observable<Win> {
    return this.api.post<Win>('/wins', data);
  }

  remove(id: string): Observable<void> {
    return this.api.delete<void>(`/wins/${id}`);
  }
}

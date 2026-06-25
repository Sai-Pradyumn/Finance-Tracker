import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export interface SplitPerson {
  id: string;
  name: string;
  color: string;
}

export interface SplitEntry {
  id: string;
  description: string;
  amount: number;
  paidBy: string;
  splitWith: string[];
  date: string;
  settled: boolean;
}

export interface SplitState {
  people: SplitPerson[];
  entries: SplitEntry[];
}

/** Split & Settle state (people + shared expenses), persisted to the backend. */
@Injectable({ providedIn: 'root' })
export class SplitService {
  private readonly api = inject(ApiService);

  getState(): Observable<SplitState> {
    return this.api.get<SplitState>('/split');
  }

  saveState(state: SplitState): Observable<SplitState> {
    return this.api.post<SplitState>('/split', state);
  }
}

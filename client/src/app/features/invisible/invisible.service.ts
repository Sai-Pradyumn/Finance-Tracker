import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export type InvisibleCategory =
  | 'cashback'
  | 'rewards'
  | 'employer_pf'
  | 'lta'
  | 'gratuity'
  | 'hra_savings'
  | 'tax_refund'
  | 'other';

export interface InvisibleItem {
  id: string;
  category: InvisibleCategory;
  label: string;
  amount: number;
  month: string;
  note?: string;
}

export interface InvisibleState {
  items: InvisibleItem[];
  annualSalary: number;
}

/** Invisible Wealth state (hidden-income items + logged salary), persisted to the backend. */
@Injectable({ providedIn: 'root' })
export class InvisibleService {
  private readonly api = inject(ApiService);

  getState(): Observable<InvisibleState> {
    return this.api.get<InvisibleState>('/invisible');
  }

  saveState(state: InvisibleState): Observable<InvisibleState> {
    return this.api.post<InvisibleState>('/invisible', state);
  }
}

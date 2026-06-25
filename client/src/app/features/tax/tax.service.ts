import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export interface TaxSectionEntry {
  id: string;
  invested: number;
}

export interface TaxState {
  annualIncome: number;
  hraReceived: number;
  rentPaid: number;
  homeLoanInterest: number;
  regime: 'old' | 'new';
  sections80C: TaxSectionEntry[];
  otherSections: TaxSectionEntry[];
}

/** Tax Planning inputs (income, deductions, regime), persisted to the backend. */
@Injectable({ providedIn: 'root' })
export class TaxStateService {
  private readonly api = inject(ApiService);

  getState(): Observable<TaxState> {
    return this.api.get<TaxState>('/tax');
  }

  saveState(state: TaxState): Observable<TaxState> {
    return this.api.post<TaxState>('/tax', state);
  }
}

import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export type DebtType = 'home_loan' | 'car_loan' | 'personal_loan' | 'credit_card' | 'education_loan' | 'other';

export interface Debt {
  _id: string;
  type: DebtType;
  lenderName: string;
  principalAmount: number;
  outstandingAmount: number;
  interestRate: number;
  tenureMonths: number;
  emiAmount: number;
  startDate: string;
  dueDay: number;
  status: 'active' | 'closed';
  notes?: string;
  monthsRemaining: number;
  interestRemaining: number;
  payoffDate: string;
  paidPercent: number;
}

export interface DebtStats {
  totalOutstanding: number;
  totalMonthlyEmi: number;
  totalDebts: number;
  activeDebts: number;
}

export const DEBT_TYPES: { value: DebtType; label: string; icon: string; color: string }[] = [
  { value: 'home_loan',      label: 'Home Loan',        icon: '🏠', color: '#6366F1' },
  { value: 'car_loan',       label: 'Car Loan',         icon: '🚗', color: '#F59E0B' },
  { value: 'personal_loan',  label: 'Personal Loan',    icon: '💼', color: '#EC4899' },
  { value: 'credit_card',    label: 'Credit Card',      icon: '💳', color: '#EF4444' },
  { value: 'education_loan', label: 'Education Loan',   icon: '🎓', color: '#8B5CF6' },
  { value: 'other',          label: 'Other Loan',       icon: '📋', color: '#64748B' },
];

@Injectable({ providedIn: 'root' })
export class DebtService {
  private readonly api = inject(ApiService);

  getAll(): Observable<Debt[]>        { return this.api.get<Debt[]>('/debt'); }
  getStats(): Observable<DebtStats>   { return this.api.get<DebtStats>('/debt/stats'); }
  create(data: Partial<Debt>): Observable<Debt>  { return this.api.post<Debt>('/debt', data); }
  update(id: string, data: Partial<Debt>): Observable<Debt> { return this.api.patch<Debt>(`/debt/${id}`, data); }
  delete(id: string): Observable<void> { return this.api.delete<void>(`/debt/${id}`); }
}

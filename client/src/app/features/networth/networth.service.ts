import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '../../core/services/api.service';

export type AssetCategory =
  | 'cash_savings'
  | 'fixed_deposits'
  | 'investments'
  | 'real_estate'
  | 'vehicle'
  | 'gold'
  | 'other_asset';

export type LiabilityCategory =
  | 'home_loan'
  | 'car_loan'
  | 'personal_loan'
  | 'credit_card'
  | 'education_loan'
  | 'other_liability';

export interface NetworthEntry {
  _id: string;
  type: 'asset' | 'liability';
  category: string;
  name: string;
  value: number;
  note?: string;
  createdAt: string;
}

export interface CategoryGroup {
  label: string;
  total: number;
  entries: NetworthEntry[];
}

export interface NetworthSummary {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  assetsByCategory: Record<string, CategoryGroup>;
  liabilitiesByCategory: Record<string, CategoryGroup>;
  entries: NetworthEntry[];
}

@Injectable({ providedIn: 'root' })
export class NetworthService {
  private readonly api = inject(ApiService);

  getSummary(): Observable<NetworthSummary> {
    return this.api.get<NetworthSummary>('/networth/summary');
  }

  createEntry(data: Partial<NetworthEntry>): Observable<NetworthEntry> {
    return this.api.post<NetworthEntry>('/networth', data);
  }

  updateEntry(id: string, data: Partial<NetworthEntry>): Observable<NetworthEntry> {
    return this.api.patch<NetworthEntry>(`/networth/${id}`, data);
  }

  deleteEntry(id: string): Observable<void> {
    return this.api.delete<void>(`/networth/${id}`);
  }
}

export const ASSET_CATEGORIES: { value: AssetCategory; label: string; icon: string; color: string }[] = [
  { value: 'cash_savings',   label: 'Cash & Savings',      icon: '🏦', color: '#10B981' },
  { value: 'fixed_deposits', label: 'Fixed Deposits',       icon: '📜', color: '#06B6D4' },
  { value: 'investments',    label: 'Investments',          icon: '📈', color: '#8B5CF6' },
  { value: 'real_estate',    label: 'Real Estate',          icon: '🏠', color: '#F59E0B' },
  { value: 'vehicle',        label: 'Vehicles',             icon: '🚗', color: '#6366F1' },
  { value: 'gold',           label: 'Gold & Jewellery',     icon: '💛', color: '#EAB308' },
  { value: 'other_asset',    label: 'Other Assets',         icon: '📦', color: '#64748B' },
];

export const LIABILITY_CATEGORIES: { value: LiabilityCategory; label: string; icon: string; color: string }[] = [
  { value: 'home_loan',       label: 'Home Loan',               icon: '🏠', color: '#EF4444' },
  { value: 'car_loan',        label: 'Car / Vehicle Loan',       icon: '🚗', color: '#F97316' },
  { value: 'personal_loan',   label: 'Personal Loan',            icon: '💳', color: '#EC4899' },
  { value: 'credit_card',     label: 'Credit Card Outstanding',  icon: '💳', color: '#DC2626' },
  { value: 'education_loan',  label: 'Education Loan',           icon: '🎓', color: '#7C3AED' },
  { value: 'other_liability', label: 'Other Liabilities',        icon: '📋', color: '#64748B' },
];

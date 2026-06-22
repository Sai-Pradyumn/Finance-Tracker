import { Types } from 'mongoose';
import { NetworthRepository } from './networth.repository';
import { INetworthEntry } from './networth.model';

const repo = new NetworthRepository();

export interface NetworthSummary {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  assetsByCategory: Record<string, { label: string; total: number; entries: INetworthEntry[] }>;
  liabilitiesByCategory: Record<string, { label: string; total: number; entries: INetworthEntry[] }>;
  entries: INetworthEntry[];
}

const ASSET_LABELS: Record<string, string> = {
  cash_savings: 'Cash & Savings',
  fixed_deposits: 'Fixed Deposits',
  investments: 'Investments',
  real_estate: 'Real Estate',
  vehicle: 'Vehicles',
  gold: 'Gold & Jewellery',
  other_asset: 'Other Assets',
};

const LIABILITY_LABELS: Record<string, string> = {
  home_loan: 'Home Loan',
  car_loan: 'Car / Vehicle Loan',
  personal_loan: 'Personal Loan',
  credit_card: 'Credit Card Outstanding',
  education_loan: 'Education Loan',
  other_liability: 'Other Liabilities',
};

export class NetworthService {
  async getSummary(userId: string): Promise<NetworthSummary> {
    const entries = await repo.findAllByUser(userId);

    const assets = entries.filter(e => e.type === 'asset');
    const liabilities = entries.filter(e => e.type === 'liability');

    const totalAssets = assets.reduce((s, e) => s + e.value, 0);
    const totalLiabilities = liabilities.reduce((s, e) => s + e.value, 0);

    const assetsByCategory: NetworthSummary['assetsByCategory'] = {};
    for (const e of assets) {
      if (!assetsByCategory[e.category]) {
        assetsByCategory[e.category] = { label: ASSET_LABELS[e.category] ?? e.category, total: 0, entries: [] };
      }
      const assetGroup = assetsByCategory[e.category]!;
      assetGroup.total += e.value;
      assetGroup.entries.push(e);
    }

    const liabilitiesByCategory: NetworthSummary['liabilitiesByCategory'] = {};
    for (const e of liabilities) {
      if (!liabilitiesByCategory[e.category]) {
        liabilitiesByCategory[e.category] = { label: LIABILITY_LABELS[e.category] ?? e.category, total: 0, entries: [] };
      }
      const liabGroup = liabilitiesByCategory[e.category]!;
      liabGroup.total += e.value;
      liabGroup.entries.push(e);
    }

    return {
      totalAssets,
      totalLiabilities,
      netWorth: totalAssets - totalLiabilities,
      assetsByCategory,
      liabilitiesByCategory,
      entries,
    };
  }

  async createEntry(userId: string, data: Partial<INetworthEntry>): Promise<INetworthEntry> {
    return repo.create({ ...data, userId: new Types.ObjectId(userId) });
  }

  async updateEntry(id: string, userId: string, data: Partial<INetworthEntry>): Promise<INetworthEntry | null> {
    return repo.update(id, userId, data);
  }

  async deleteEntry(id: string, userId: string): Promise<boolean> {
    return repo.delete(id, userId);
  }
}

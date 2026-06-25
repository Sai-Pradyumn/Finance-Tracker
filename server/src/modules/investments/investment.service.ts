import { Types } from 'mongoose';
import { InvestmentRepository } from './investment.repository';
import { IInvestment } from './investment.model';
import { CreateInvestmentInput, UpdateInvestmentInput } from './investment.validator';

const repo = new InvestmentRepository();

const DAY = 86400000;

/** Projected maturity value for an instrument (mirrors the client math). */
export function projectedMaturity(inv: IInvestment): number {
  const start = new Date(inv.startDate).getTime();
  switch (inv.type) {
    case 'fd': {
      const end = inv.maturityDate ? new Date(inv.maturityDate).getTime() : start + 365 * DAY;
      const years = (end - start) / (365 * DAY);
      return inv.principal * Math.pow(1 + inv.rate / 100, years);
    }
    case 'rd': {
      const n = inv.tenureMonths ?? 12;
      const r = inv.rate / 1200;
      const monthly = inv.monthlyAmount ?? 0;
      return monthly * n * Math.pow(1 + r, n);
    }
    case 'sip': {
      const n = inv.tenureMonths ?? 12;
      const r = inv.rate / 1200;
      const monthly = inv.monthlyAmount ?? 0;
      if (r === 0) return monthly * n;
      return monthly * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
    }
    case 'ppf':
      return inv.principal * Math.pow(1 + (inv.rate || 7.1) / 100, 15);
    case 'nsc':
      return inv.principal * (1 + (inv.rate || 7.7) * 5 / 100);
    case 'bond': {
      const end = inv.maturityDate ? new Date(inv.maturityDate).getTime() : start + 365 * DAY;
      const months = (end - start) / (30 * DAY);
      return inv.principal * (1 + inv.rate * months / 1200);
    }
    default:
      return inv.principal;
  }
}

export interface InvestmentSummary {
  totalInvested: number;
  totalMaturity: number;
  totalGain: number;
  gainPercent: number;
  count: number;
  maturingSoon: Array<{ _id: string; name: string; type: string; maturityValue: number; maturityDate: Date | null }>;
}

export class InvestmentService {
  async getInvestments(userId: string, query: Record<string, string | undefined>) {
    return repo.findAll(userId, query);
  }

  async getById(userId: string, id: string): Promise<IInvestment> {
    const inv = await repo.findById(userId, id);
    if (!inv) {
      const error = new Error('Investment not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return inv;
  }

  async create(userId: string, data: CreateInvestmentInput): Promise<IInvestment> {
    return repo.create({ ...data, userId } as CreateInvestmentInput & { userId: string });
  }

  async update(userId: string, id: string, data: UpdateInvestmentInput): Promise<IInvestment> {
    const inv = await repo.update(userId, id, data);
    if (!inv) {
      const error = new Error('Investment not found');
      error.name = 'NotFoundError';
      throw error;
    }
    return inv;
  }

  async delete(userId: string, id: string): Promise<void> {
    const inv = await repo.softDelete(userId, id);
    if (!inv) {
      const error = new Error('Investment not found');
      error.name = 'NotFoundError';
      throw error;
    }
  }

  /** Portfolio roll-up: invested vs projected maturity, gain, and a maturity calendar. */
  async getSummary(userId: string): Promise<InvestmentSummary> {
    const all = await repo.findAllForUser(userId);
    const totalInvested = all.reduce((s, i) => s + i.principal, 0);
    const totalMaturity = all.reduce((s, i) => s + projectedMaturity(i), 0);
    const totalGain = totalMaturity - totalInvested;

    const now = Date.now();
    const maturingSoon = all
      .map(i => {
        const md = i.maturityDate
          ? new Date(i.maturityDate)
          : i.tenureMonths
            ? new Date(new Date(i.startDate).getTime() + i.tenureMonths * 30 * DAY)
            : null;
        return { inv: i, md };
      })
      .filter(({ md }) => md !== null && md.getTime() >= now && md.getTime() - now <= 90 * DAY)
      .sort((a, b) => (a.md!.getTime() - b.md!.getTime()))
      .map(({ inv, md }) => ({
        _id: String((inv as IInvestment & { _id: Types.ObjectId })._id),
        name: inv.name,
        type: inv.type,
        maturityValue: Math.round(projectedMaturity(inv)),
        maturityDate: md,
      }));

    return {
      totalInvested,
      totalMaturity: Math.round(totalMaturity),
      totalGain: Math.round(totalGain),
      gainPercent: totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0,
      count: all.length,
      maturingSoon,
    };
  }
}

import { Types } from 'mongoose';
import { DebtRepository } from './debt.repository';
import { IDebt } from './debt.model';

const repo = new DebtRepository();

export interface DebtStats {
  totalOutstanding: number;
  totalMonthlyEmi: number;
  totalDebts: number;
  activeDebts: number;
  heaviestDebt: IDebt | null;
  highestRateDebt: IDebt | null;
}

function monthsRemaining(debt: IDebt): number {
  const monthlyRate = debt.interestRate / 100 / 12;
  if (monthlyRate === 0) return Math.ceil(debt.outstandingAmount / debt.emiAmount);
  const n = Math.log(debt.emiAmount / (debt.emiAmount - monthlyRate * debt.outstandingAmount)) / Math.log(1 + monthlyRate);
  return Math.max(0, Math.ceil(isFinite(n) ? n : 0));
}

function interestRemaining(debt: IDebt): number {
  const months = monthsRemaining(debt);
  return Math.max(0, debt.emiAmount * months - debt.outstandingAmount);
}

function payoffDate(debt: IDebt): string {
  const months = monthsRemaining(debt);
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().split('T')[0]!;
}

export class DebtService {
  async getAll(userId: string) {
    const debts = await repo.findAllByUser(userId);
    return debts.map(d => ({
      ...d,
      monthsRemaining: monthsRemaining(d),
      interestRemaining: Math.round(interestRemaining(d)),
      payoffDate: payoffDate(d),
      paidPercent: d.principalAmount > 0
        ? Math.round(((d.principalAmount - d.outstandingAmount) / d.principalAmount) * 100)
        : 0,
    }));
  }

  async getStats(userId: string): Promise<DebtStats> {
    const debts = await repo.findAllByUser(userId);
    const active = debts.filter(d => d.status === 'active');
    return {
      totalOutstanding: active.reduce((s, d) => s + d.outstandingAmount, 0),
      totalMonthlyEmi: active.reduce((s, d) => s + d.emiAmount, 0),
      totalDebts: debts.length,
      activeDebts: active.length,
      heaviestDebt: active.sort((a, b) => b.outstandingAmount - a.outstandingAmount)[0] ?? null,
      highestRateDebt: active.sort((a, b) => b.interestRate - a.interestRate)[0] ?? null,
    };
  }

  async create(userId: string, data: Partial<IDebt>): Promise<IDebt> {
    return repo.create({ ...data, userId: new Types.ObjectId(userId) });
  }

  async update(id: string, userId: string, data: Partial<IDebt>): Promise<IDebt | null> {
    return repo.update(id, userId, data);
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return repo.delete(id, userId);
  }
}

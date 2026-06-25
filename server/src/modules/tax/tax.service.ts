import { TaxRepository } from './tax.repository';
import { SaveTaxStateInput } from './tax.validator';
import { ITaxSectionEntry } from './tax.model';

const repo = new TaxRepository();

export interface TaxState {
  annualIncome: number;
  hraReceived: number;
  rentPaid: number;
  homeLoanInterest: number;
  regime: 'old' | 'new';
  sections80C: ITaxSectionEntry[];
  otherSections: ITaxSectionEntry[];
}

const EMPTY: TaxState = {
  annualIncome: 0,
  hraReceived: 0,
  rentPaid: 0,
  homeLoanInterest: 0,
  regime: 'old',
  sections80C: [],
  otherSections: [],
};

export class TaxService {
  async getState(userId: string): Promise<TaxState> {
    const s = await repo.getState(userId);
    if (!s) return { ...EMPTY };
    return {
      annualIncome: s.annualIncome ?? 0,
      hraReceived: s.hraReceived ?? 0,
      rentPaid: s.rentPaid ?? 0,
      homeLoanInterest: s.homeLoanInterest ?? 0,
      regime: s.regime ?? 'old',
      sections80C: s.sections80C ?? [],
      otherSections: s.otherSections ?? [],
    };
  }

  async saveState(userId: string, data: SaveTaxStateInput): Promise<TaxState> {
    const s = await repo.saveState(userId, data);
    return {
      annualIncome: s.annualIncome ?? 0,
      hraReceived: s.hraReceived ?? 0,
      rentPaid: s.rentPaid ?? 0,
      homeLoanInterest: s.homeLoanInterest ?? 0,
      regime: s.regime ?? 'old',
      sections80C: s.sections80C ?? [],
      otherSections: s.otherSections ?? [],
    };
  }
}

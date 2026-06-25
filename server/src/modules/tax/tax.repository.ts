import { Types } from 'mongoose';
import { TaxStateModel, ITaxState } from './tax.model';
import { SaveTaxStateInput } from './tax.validator';

export class TaxRepository {
  async getState(userId: string): Promise<ITaxState | null> {
    return TaxStateModel.findOne({ userId: new Types.ObjectId(userId) }).lean() as unknown as ITaxState | null;
  }

  async saveState(userId: string, data: SaveTaxStateInput): Promise<ITaxState> {
    const set: Record<string, unknown> = {};
    for (const key of ['annualIncome', 'hraReceived', 'rentPaid', 'homeLoanInterest', 'regime', 'sections80C', 'otherSections'] as const) {
      if (data[key] !== undefined) set[key] = data[key];
    }

    return TaxStateModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      { $set: set },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean() as unknown as ITaxState;
  }
}

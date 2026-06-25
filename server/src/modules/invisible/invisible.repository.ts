import { Types } from 'mongoose';
import { InvisibleStateModel, IInvisibleState } from './invisible.model';
import { SaveInvisibleStateInput } from './invisible.validator';

export class InvisibleRepository {
  async getState(userId: string): Promise<IInvisibleState | null> {
    return InvisibleStateModel.findOne({ userId: new Types.ObjectId(userId) }).lean() as unknown as IInvisibleState | null;
  }

  async saveState(userId: string, data: SaveInvisibleStateInput): Promise<IInvisibleState> {
    const set: Record<string, unknown> = {};
    if (data.items !== undefined) set.items = data.items;
    if (data.annualSalary !== undefined) set.annualSalary = data.annualSalary;

    return InvisibleStateModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      { $set: set },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean() as unknown as IInvisibleState;
  }
}

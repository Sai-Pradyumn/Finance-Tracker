import { Types } from 'mongoose';
import { SplitStateModel, ISplitState } from './split.model';
import { SaveSplitStateInput } from './split.validator';

export class SplitRepository {
  async getState(userId: string): Promise<ISplitState | null> {
    return SplitStateModel.findOne({ userId: new Types.ObjectId(userId) }).lean() as unknown as ISplitState | null;
  }

  async saveState(userId: string, data: SaveSplitStateInput): Promise<ISplitState> {
    return SplitStateModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      {
        $set: {
          people: data.people ?? [],
          entries: data.entries ?? [],
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean() as unknown as ISplitState;
  }
}

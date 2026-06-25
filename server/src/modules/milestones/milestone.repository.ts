import { Types } from 'mongoose';
import { MilestoneStateModel, IMilestoneState } from './milestone.model';
import { SaveMilestoneStateInput } from './milestone.validator';

export class MilestoneRepository {
  async getState(userId: string): Promise<IMilestoneState | null> {
    return MilestoneStateModel.findOne({ userId: new Types.ObjectId(userId) }).lean() as unknown as IMilestoneState | null;
  }

  /** Replace the user's milestones state (creating it on first save). */
  async saveState(userId: string, data: SaveMilestoneStateInput): Promise<IMilestoneState> {
    return MilestoneStateModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      {
        $set: {
          milestones: data.milestones ?? [],
          lifeEvents: data.lifeEvents ?? [],
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean() as unknown as IMilestoneState;
  }
}

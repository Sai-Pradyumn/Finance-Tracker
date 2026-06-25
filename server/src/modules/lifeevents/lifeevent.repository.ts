import { Types } from 'mongoose';
import { LifeEventStateModel, ILifeEventState } from './lifeevent.model';
import { SaveLifeEventStateInput } from './lifeevent.validator';

export class LifeEventRepository {
  async getState(userId: string): Promise<ILifeEventState | null> {
    return LifeEventStateModel.findOne({ userId: new Types.ObjectId(userId) }).lean() as unknown as ILifeEventState | null;
  }

  async saveState(userId: string, data: SaveLifeEventStateInput): Promise<ILifeEventState> {
    return LifeEventStateModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId) },
      { $set: { plannedEvents: data.plannedEvents ?? [] } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean() as unknown as ILifeEventState;
  }
}

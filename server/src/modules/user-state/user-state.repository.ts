import { Types } from 'mongoose';
import { UserStateModel, IUserState } from './user-state.model';

export class UserStateRepository {
  async get(userId: string, key: string): Promise<IUserState | null> {
    return UserStateModel.findOne({ userId: new Types.ObjectId(userId), key }).lean() as unknown as IUserState | null;
  }

  async save(userId: string, key: string, data: unknown): Promise<IUserState> {
    return UserStateModel.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), key },
      { $set: { data } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean() as unknown as IUserState;
  }
}

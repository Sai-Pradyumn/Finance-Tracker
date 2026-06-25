import { Types } from 'mongoose';
import { WinModel, IWin } from './win.model';
import { CreateWinInput, UpdateWinInput } from './win.validator';

export class WinRepository {
  /** All (non-deleted) wins for a user, most recent first. */
  async findAllForUser(userId: string): Promise<IWin[]> {
    return WinModel.find({ userId: new Types.ObjectId(userId), isDeleted: { $ne: true } })
      .sort({ date: -1, createdAt: -1 })
      .lean() as unknown as IWin[];
  }

  async create(data: CreateWinInput & { userId: string }): Promise<IWin> {
    return new WinModel(data).save();
  }

  async update(userId: string, id: string, data: UpdateWinInput): Promise<IWin | null> {
    return WinModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      data,
      { new: true, runValidators: true }
    );
  }

  async softDelete(userId: string, id: string): Promise<IWin | null> {
    return WinModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
  }
}

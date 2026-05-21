import { NetworthEntryModel, INetworthEntry } from './networth.model';
import mongoose from 'mongoose';

export class NetworthRepository {
  async findAllByUser(userId: string): Promise<INetworthEntry[]> {
    return NetworthEntryModel.find({ userId: new mongoose.Types.ObjectId(userId) })
      .sort({ type: 1, category: 1, createdAt: -1 })
      .lean() as unknown as INetworthEntry[];
  }

  async findById(id: string, userId: string): Promise<INetworthEntry | null> {
    return NetworthEntryModel.findOne({
      _id: new mongoose.Types.ObjectId(id),
      userId: new mongoose.Types.ObjectId(userId),
    }).lean() as unknown as INetworthEntry | null;
  }

  async create(data: Partial<INetworthEntry>): Promise<INetworthEntry> {
    const entry = new NetworthEntryModel(data);
    return entry.save();
  }

  async update(id: string, userId: string, data: Partial<INetworthEntry>): Promise<INetworthEntry | null> {
    return NetworthEntryModel.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(id), userId: new mongoose.Types.ObjectId(userId) },
      { $set: data },
      { new: true }
    ).lean() as unknown as INetworthEntry | null;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    const result = await NetworthEntryModel.deleteOne({
      _id: new mongoose.Types.ObjectId(id),
      userId: new mongoose.Types.ObjectId(userId),
    });
    return result.deletedCount === 1;
  }
}

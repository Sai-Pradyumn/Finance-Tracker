import mongoose from 'mongoose';
import { DebtModel, IDebt } from './debt.model';

export class DebtRepository {
  async findAllByUser(userId: string): Promise<IDebt[]> {
    return DebtModel.find({ userId: new mongoose.Types.ObjectId(userId) })
      .sort({ status: 1, createdAt: -1 })
      .lean();
  }

  async findById(id: string, userId: string): Promise<IDebt | null> {
    return DebtModel.findOne({
      _id: new mongoose.Types.ObjectId(id),
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();
  }

  async create(data: Partial<IDebt>): Promise<IDebt> {
    return new DebtModel(data).save();
  }

  async update(id: string, userId: string, data: Partial<IDebt>): Promise<IDebt | null> {
    return DebtModel.findOneAndUpdate(
      { _id: new mongoose.Types.ObjectId(id), userId: new mongoose.Types.ObjectId(userId) },
      { $set: data },
      { new: true }
    ).lean();
  }

  async delete(id: string, userId: string): Promise<boolean> {
    const r = await DebtModel.deleteOne({
      _id: new mongoose.Types.ObjectId(id),
      userId: new mongoose.Types.ObjectId(userId),
    });
    return r.deletedCount === 1;
  }
}

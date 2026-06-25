import { Types } from 'mongoose';
import { CapsuleModel, ICapsule, ICapsulePredictions } from './capsule.model';
import { UpdateCapsuleInput } from './capsule.validator';

export interface CreateCapsuleData {
  userId: string;
  title: string;
  message: string;
  predictions: ICapsulePredictions;
  createdAt: string;
  unlockAt: string;
  unlocked: boolean;
}

export class CapsuleRepository {
  async findAllForUser(userId: string): Promise<ICapsule[]> {
    return CapsuleModel.find({ userId: new Types.ObjectId(userId), isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .lean() as unknown as ICapsule[];
  }

  async create(data: CreateCapsuleData): Promise<ICapsule> {
    return new CapsuleModel(data).save();
  }

  async update(userId: string, id: string, data: UpdateCapsuleInput): Promise<ICapsule | null> {
    return CapsuleModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      data,
      { new: true, runValidators: true }
    );
  }

  async softDelete(userId: string, id: string): Promise<ICapsule | null> {
    return CapsuleModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
  }
}

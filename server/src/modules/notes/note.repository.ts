import { Types } from 'mongoose';
import { NoteModel, INote } from './note.model';

export class NoteRepository {
  async findAll(userId: string): Promise<INote[]> {
    return NoteModel.find({ userId: new Types.ObjectId(userId), isDeleted: { $ne: true } })
      .sort({ isPinned: -1, updatedAt: -1 })
      .lean() as unknown as INote[];
  }

  async findById(userId: string, id: string): Promise<INote | null> {
    return NoteModel.findOne({ _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } });
  }

  async create(userId: string, data: Partial<INote>): Promise<INote> {
    return NoteModel.create({ ...data, userId: new Types.ObjectId(userId) });
  }

  async update(userId: string, id: string, data: Partial<INote>): Promise<INote | null> {
    return NoteModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      data,
      { new: true }
    );
  }

  async softDelete(userId: string, id: string): Promise<INote | null> {
    return NoteModel.findOneAndUpdate(
      { _id: id, userId: new Types.ObjectId(userId), isDeleted: { $ne: true } },
      { isDeleted: true, deletedAt: new Date() },
      { new: true }
    );
  }
}

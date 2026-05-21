import { Attachment, IAttachment, AttachmentEntityType } from './attachment.model';

export class AttachmentRepository {
  async findByEntity(userId: string, entityType: AttachmentEntityType, entityId: string): Promise<IAttachment[]> {
    return Attachment.find({ userId, entityType, entityId })
      .sort({ createdAt: -1 })
      .lean() as unknown as IAttachment[];
  }

  async findById(id: string, userId: string): Promise<IAttachment | null> {
    return Attachment.findOne({ _id: id, userId }).lean() as unknown as IAttachment | null;
  }

  async create(data: Partial<IAttachment>): Promise<IAttachment> {
    const att = new Attachment(data);
    return att.save();
  }

  async delete(id: string, userId: string): Promise<void> {
    await Attachment.deleteOne({ _id: id, userId });
  }

  async findAllByUser(userId: string): Promise<IAttachment[]> {
    return Attachment.find({ userId })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean() as unknown as IAttachment[];
  }

  async countByUser(userId: string): Promise<number> {
    return Attachment.countDocuments({ userId });
  }

  async move(id: string, userId: string, entityType: AttachmentEntityType, entityId: string): Promise<IAttachment | null> {
    return Attachment.findOneAndUpdate(
      { _id: id, userId },
      { entityType, entityId },
      { new: true }
    ).lean() as unknown as IAttachment | null;
  }
}

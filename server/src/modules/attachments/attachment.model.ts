import mongoose, { Document, Schema } from 'mongoose';

export type AttachmentEntityType = 'expense' | 'income' | 'transfer' | 'note' | 'vault' | 'workspace';

export interface IAttachment extends Document {
  userId: mongoose.Types.ObjectId;
  entityType: AttachmentEntityType;
  entityId: string;
  originalName: string;
  storedName: string;
  mimeType: string;
  size: number;
  url: string;
  createdAt: Date;
}

const attachmentSchema = new Schema<IAttachment>(
  {
    userId:       { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    entityType:   { type: String, enum: ['expense', 'income', 'transfer', 'note', 'vault', 'workspace'], required: true },
    entityId:     { type: String, required: true, index: true },
    originalName: { type: String, required: true },
    storedName:   { type: String, required: true },
    mimeType:     { type: String, required: true },
    size:         { type: Number, required: true },
    url:          { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

attachmentSchema.index({ userId: 1, entityType: 1, entityId: 1 });

export const Attachment = mongoose.model<IAttachment>('Attachment', attachmentSchema);

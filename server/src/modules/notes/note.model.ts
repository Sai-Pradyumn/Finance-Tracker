import mongoose, { Document, Schema } from 'mongoose';

export interface INote extends Document {
  userId: mongoose.Types.ObjectId;
  content: string;
  color: string;
  posX: number;
  posY: number;
  width: number;
  isPinned: boolean;
  linkedDate?: string;
  canvasId?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<INote>(
  {
    userId:    { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    content:   { type: String, default: '' },
    color:     { type: String, default: '#FEF08A' },
    posX:      { type: Number, default: 100 },
    posY:      { type: Number, default: 100 },
    width:     { type: Number, default: 220 },
    isPinned:   { type: Boolean, default: false },
    linkedDate: { type: String },
    canvasId:   { type: String, default: 'default' },
    isDeleted:  { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

noteSchema.index({ userId: 1, isDeleted: 1 });

export const NoteModel = mongoose.model<INote>('Note', noteSchema);

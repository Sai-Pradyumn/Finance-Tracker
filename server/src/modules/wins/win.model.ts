import mongoose, { Document, Schema } from 'mongoose';

export type WinCategory = 'bill' | 'salary' | 'subscription' | 'purchase' | 'loan' | 'other';

/**
 * A logged negotiation/savings win: money kept by negotiating a bill down,
 * cancelling a subscription, scoring a discount, etc. The saved amount is
 * derived (originalAmount − finalAmount).
 */
export interface IWin extends Document {
  userId: mongoose.Types.ObjectId;
  description: string;
  category: WinCategory;
  originalAmount: number;
  finalAmount: number;
  date: Date;
  note?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const winSchema = new Schema<IWin>(
  {
    userId:         { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    description:    { type: String, required: true, trim: true, maxlength: 200 },
    category:       { type: String, enum: ['bill', 'salary', 'subscription', 'purchase', 'loan', 'other'], required: true },
    originalAmount: { type: Number, required: true, min: 0 },
    finalAmount:    { type: Number, required: true, min: 0 },
    date:           { type: Date, required: true },
    note:           { type: String, trim: true, maxlength: 300 },
    isDeleted:      { type: Boolean, default: false, index: true },
    deletedAt:      { type: Date },
  },
  { timestamps: true }
);

winSchema.index({ userId: 1, date: -1 });

export const WinModel = mongoose.model<IWin>('Win', winSchema);

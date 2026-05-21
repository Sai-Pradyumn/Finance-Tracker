import mongoose, { Document, Schema } from 'mongoose';

export type AssetCategory =
  | 'cash_savings'
  | 'fixed_deposits'
  | 'investments'
  | 'real_estate'
  | 'vehicle'
  | 'gold'
  | 'other_asset';

export type LiabilityCategory =
  | 'home_loan'
  | 'car_loan'
  | 'personal_loan'
  | 'credit_card'
  | 'education_loan'
  | 'other_liability';

export type EntryType = 'asset' | 'liability';

export interface INetworthEntry extends Document {
  userId: mongoose.Types.ObjectId;
  type: EntryType;
  category: AssetCategory | LiabilityCategory;
  name: string;
  value: number;
  note?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const networthEntrySchema = new Schema<INetworthEntry>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['asset', 'liability'],
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    value: {
      type: Number,
      required: true,
      min: 0,
    },
    note: {
      type: String,
      trim: true,
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

networthEntrySchema.index({ userId: 1, type: 1 });

export const NetworthEntryModel = mongoose.model<INetworthEntry>('NetworthEntry', networthEntrySchema);

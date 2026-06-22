import mongoose, { Document, Schema } from 'mongoose';

export type TransferType = 'own_account' | 'to_person' | 'from_person';

export interface ITransfer extends Document {
  userId: mongoose.Types.ObjectId;
  amount: number;
  fromAccount: string;
  toAccount: string;
  transferType: TransferType;
  transactionDate: Date;
  notes?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const transferSchema = new Schema<ITransfer>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    fromAccount: {
      type: String,
      required: true,
      trim: true,
    },
    toAccount: {
      type: String,
      required: true,
      trim: true,
    },
    transferType: {
      type: String,
      enum: ['own_account', 'to_person', 'from_person'],
      default: 'own_account',
    },
    transactionDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    notes: {
      type: String,
      trim: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

transferSchema.index({ userId: 1, transactionDate: -1 });
transferSchema.index({ userId: 1, amount: -1 });
transferSchema.index({ userId: 1, createdAt: -1 });
transferSchema.index({ userId: 1, transferType: 1 });

export const TransferModel = mongoose.model<ITransfer>('Transfer', transferSchema);

import mongoose, { Document, Schema } from 'mongoose';
import { RecurringInterval } from '../../types/index';

export interface IIncome extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  amount: number;
  source: string;
  transactionDate: Date;
  notes?: string;
  isRecurring: boolean;
  recurringInterval?: RecurringInterval;
  countInTotals: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const incomeSchema = new Schema<IIncome>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    source: {
      type: String,
      required: true,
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
    isRecurring: {
      type: Boolean,
      default: false,
    },
    recurringInterval: {
      type: String,
      enum: ['daily', 'weekly', 'monthly', 'yearly'],
    },
    countInTotals: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

incomeSchema.index({ userId: 1, transactionDate: -1 });
incomeSchema.index({ userId: 1, source: 1 });
incomeSchema.index({ userId: 1, amount: -1 });
incomeSchema.index({ userId: 1, createdAt: -1 });

export const IncomeModel = mongoose.model<IIncome>('Income', incomeSchema);

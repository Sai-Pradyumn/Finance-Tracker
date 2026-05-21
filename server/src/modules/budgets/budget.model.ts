import mongoose, { Document, Schema } from 'mongoose';
import { BudgetPeriod } from '../../types/index';

export interface IBudget extends Document {
  userId: mongoose.Types.ObjectId;
  categoryId: string;
  amount: number;
  period: BudgetPeriod;
  month?: number;
  year: number;
  alertThreshold: number;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const budgetSchema = new Schema<IBudget>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    categoryId: {
      type: String,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    period: {
      type: String,
      enum: ['monthly', 'yearly'],
      required: true,
      default: 'monthly',
    },
    month: {
      type: Number,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
    },
    alertThreshold: {
      type: Number,
      default: 80,
      min: 0,
      max: 100,
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

budgetSchema.index({ userId: 1, categoryId: 1, year: 1, month: 1 }, { unique: true });

export const BudgetModel = mongoose.model<IBudget>('Budget', budgetSchema);

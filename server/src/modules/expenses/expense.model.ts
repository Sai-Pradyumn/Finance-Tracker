import mongoose, { Document, Schema } from 'mongoose';
import { PaymentMethod, RecurringInterval } from '../../types/index';

export interface IExpense extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  amount: number;
  categoryId: string;
  subCategoryId?: string;
  paymentMethod: PaymentMethod;
  transactionDate: Date;
  notes?: string;
  attachments: string[];
  tags: string[];
  isRecurring: boolean;
  recurringInterval?: RecurringInterval;
  countInTotals: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const expenseSchema = new Schema<IExpense>(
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
    categoryId: {
      type: String,
      required: true,
    },
    subCategoryId: {
      type: String,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'credit_card', 'debit_card', 'upi', 'bank_transfer', 'other'],
      default: 'cash',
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
    attachments: {
      type: [String],
      default: [],
    },
    tags: {
      type: [String],
      default: [],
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

expenseSchema.index({ userId: 1, transactionDate: -1 });
expenseSchema.index({ userId: 1, categoryId: 1 });
expenseSchema.index({ userId: 1, amount: -1 });
expenseSchema.index({ userId: 1, createdAt: -1 });

export const ExpenseModel = mongoose.model<IExpense>('Expense', expenseSchema);

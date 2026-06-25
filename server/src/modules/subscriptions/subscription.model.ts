import mongoose, { Document, Schema } from 'mongoose';
import { BillingCycle } from '../../types/index';

export interface ISubscription extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  nextBillingDate: Date;
  categoryId: string;
  icon?: string;
  website?: string;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionSchema = new Schema<ISubscription>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    billingCycle: {
      type: String,
      enum: ['monthly', 'quarterly', 'yearly'],
      required: true,
    },
    nextBillingDate: {
      type: Date,
      required: true,
    },
    categoryId: {
      type: String,
      required: true,
    },
    icon: {
      type: String,
    },
    website: {
      type: String,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

subscriptionSchema.index({ userId: 1, isActive: 1 });
subscriptionSchema.index({ userId: 1, nextBillingDate: 1 });
subscriptionSchema.index({ userId: 1, amount: -1 });
subscriptionSchema.index({ userId: 1, isDeleted: 1 });

export const SubscriptionModel = mongoose.model<ISubscription>('Subscription', subscriptionSchema);

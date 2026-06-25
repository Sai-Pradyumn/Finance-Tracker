import mongoose, { Document, Schema } from 'mongoose';

/**
 * A single contribution toward a goal — the durable "contribution log" that
 * powers the goal → contributions drill-down. Each `addContribution` writes one
 * of these and bumps the parent goal's `currentAmount`, so the ledger of
 * contributions reconciles with progress over time.
 */
export interface IGoalContribution extends Document {
  userId: mongoose.Types.ObjectId;
  goalId: mongoose.Types.ObjectId;
  amount: number;
  note?: string;
  date: Date;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const goalContributionSchema = new Schema<IGoalContribution>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    goalId: {
      type: Schema.Types.ObjectId,
      ref: 'Goal',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    note: {
      type: String,
      trim: true,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
  },
  { timestamps: true }
);

goalContributionSchema.index({ userId: 1, goalId: 1, date: -1 });
goalContributionSchema.index({ userId: 1, amount: -1 });

export const GoalContributionModel = mongoose.model<IGoalContribution>(
  'GoalContribution',
  goalContributionSchema
);

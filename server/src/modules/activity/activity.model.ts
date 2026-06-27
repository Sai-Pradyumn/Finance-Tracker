import mongoose, { Document, Schema } from 'mongoose';

export type ActivityAction = 'created' | 'updated' | 'deleted';

/**
 * Lightweight audit-log entry: one row per create/update/delete of a core
 * entity (expense, income, transfer, …). Written fire-and-forget from the
 * entity services and read back as the user's Activity feed. Kept deliberately
 * denormalized (title/amount snapshotted) so the feed renders without joins
 * even after the underlying record changes or is removed.
 */
export interface IActivity extends Document {
  userId: mongoose.Types.ObjectId;
  action: ActivityAction;
  entityType: string;
  entityId: string;
  title: string;
  amount?: number;
  createdAt: Date;
  updatedAt: Date;
}

const activitySchema = new Schema<IActivity>(
  {
    userId:     { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action:     { type: String, enum: ['created', 'updated', 'deleted'], required: true },
    entityType: { type: String, required: true },
    entityId:   { type: String, default: '' },
    title:      { type: String, default: '', maxlength: 200 },
    amount:     { type: Number },
  },
  { timestamps: true }
);

activitySchema.index({ userId: 1, createdAt: -1 });
activitySchema.index({ userId: 1, entityType: 1, createdAt: -1 });

export const ActivityModel = mongoose.model<IActivity>('Activity', activitySchema);

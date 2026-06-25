import mongoose, { Document, Schema } from 'mongoose';

/**
 * Generic per-user state blob keyed by a feature name (e.g. 'gamification',
 * 'challenges'). For client-owned gamification/journal state whose shape lives
 * on the client and is always read/written whole — durable without forcing a
 * bespoke schema per feature. One document per (user, key).
 */
export interface IUserState extends Document {
  userId: mongoose.Types.ObjectId;
  key: string;
  data: unknown;
  createdAt: Date;
  updatedAt: Date;
}

const userStateSchema = new Schema<IUserState>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    key:    { type: String, required: true, maxlength: 40 },
    data:   { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

userStateSchema.index({ userId: 1, key: 1 }, { unique: true });

export const UserStateModel = mongoose.model<IUserState>('UserState', userStateSchema);

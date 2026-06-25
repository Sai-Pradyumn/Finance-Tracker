import mongoose, { Document, Schema } from 'mongoose';

export interface ICapsulePredictions {
  savingsTarget: number;
  topGoal: string;
  wishToStop: string;
}

/**
 * A "letter to your future self": a message + financial predictions sealed until
 * an unlock date. The lock window is computed server-side from `lockMonths` so a
 * capsule can't be back-dated open. `createdAt`/`unlockAt` are stored as plain
 * 'YYYY-MM-DD' strings (the client compares them lexically against today).
 */
export interface ICapsule extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  message: string;
  predictions: ICapsulePredictions;
  createdAt: string;
  unlockAt: string;
  unlocked: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
}

const predictionsSchema = new Schema<ICapsulePredictions>(
  {
    savingsTarget: { type: Number, default: 0, min: 0 },
    topGoal:       { type: String, default: '', trim: true },
    wishToStop:    { type: String, default: '', trim: true },
  },
  { _id: false }
);

const capsuleSchema = new Schema<ICapsule>({
  userId:      { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title:       { type: String, required: true, trim: true, maxlength: 120 },
  message:     { type: String, required: true, trim: true, maxlength: 5000 },
  predictions: { type: predictionsSchema, default: () => ({}) },
  createdAt:   { type: String, required: true },
  unlockAt:    { type: String, required: true },
  unlocked:    { type: Boolean, default: false },
  isDeleted:   { type: Boolean, default: false, index: true },
  deletedAt:   { type: Date },
});

capsuleSchema.index({ userId: 1, createdAt: -1 });

export const CapsuleModel = mongoose.model<ICapsule>('Capsule', capsuleSchema);

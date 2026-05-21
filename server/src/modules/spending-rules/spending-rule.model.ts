import mongoose, { Document, Schema } from 'mongoose';

export interface ISpendingRuleAction {
  categoryId?: string;
  tags?: string[];
}

export interface ISpendingRule extends Document {
  userId: mongoose.Types.ObjectId;
  name: string;
  pattern: string;
  matchField: 'title' | 'notes' | 'both';
  isRegex: boolean;
  action: ISpendingRuleAction;
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const spendingRuleSchema = new Schema<ISpendingRule>(
  {
    userId:     { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name:       { type: String, required: true, trim: true },
    pattern:    { type: String, required: true, trim: true },
    matchField: { type: String, enum: ['title', 'notes', 'both'], default: 'title' },
    isRegex:    { type: Boolean, default: false },
    action: {
      categoryId: { type: String },
      tags:       { type: [String], default: [] },
    },
    priority: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

spendingRuleSchema.index({ userId: 1, priority: -1 });

export const SpendingRule = mongoose.model<ISpendingRule>('SpendingRule', spendingRuleSchema);

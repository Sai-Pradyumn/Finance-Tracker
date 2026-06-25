import mongoose, { Document, Schema } from 'mongoose';

export type InvestmentType = 'fd' | 'rd' | 'sip' | 'ppf' | 'nsc' | 'bond';

/**
 * A fixed-income / recurring investment instrument (FD, RD, SIP, PPF, NSC,
 * bond). Maturity value and current value are derived (per-type math lives on
 * the client + the portfolio summary); the document stores the raw inputs.
 */
export interface IInvestment extends Document {
  userId: mongoose.Types.ObjectId;
  type: InvestmentType;
  name: string;
  principal: number;
  rate: number;
  startDate: Date;
  maturityDate?: Date;
  monthlyAmount?: number;
  tenureMonths?: number;
  notes?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const investmentSchema = new Schema<IInvestment>(
  {
    userId:        { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type:          { type: String, enum: ['fd', 'rd', 'sip', 'ppf', 'nsc', 'bond'], required: true },
    name:          { type: String, required: true, trim: true },
    principal:     { type: Number, required: true, min: 0 },
    rate:          { type: Number, required: true, min: 0, max: 100 },
    startDate:     { type: Date, required: true },
    maturityDate:  { type: Date },
    monthlyAmount: { type: Number, min: 0 },
    tenureMonths:  { type: Number, min: 1 },
    notes:         { type: String, trim: true },
    isDeleted:     { type: Boolean, default: false, index: true },
    deletedAt:     { type: Date },
  },
  { timestamps: true }
);

investmentSchema.index({ userId: 1, type: 1 });
investmentSchema.index({ userId: 1, maturityDate: 1 });
investmentSchema.index({ userId: 1, principal: -1 });

export const InvestmentModel = mongoose.model<IInvestment>('Investment', investmentSchema);

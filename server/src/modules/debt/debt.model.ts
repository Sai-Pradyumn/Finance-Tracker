import mongoose, { Document, Schema } from 'mongoose';

export type DebtType = 'home_loan' | 'car_loan' | 'personal_loan' | 'credit_card' | 'education_loan' | 'other';
export type DebtStatus = 'active' | 'closed';

export interface IDebt extends Document {
  userId: mongoose.Types.ObjectId;
  type: DebtType;
  lenderName: string;
  principalAmount: number;
  outstandingAmount: number;
  interestRate: number;
  tenureMonths: number;
  emiAmount: number;
  startDate: Date;
  dueDay: number;
  status: DebtStatus;
  notes?: string;
  isDeleted: boolean;
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const debtSchema = new Schema<IDebt>(
  {
    userId:            { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type:              { type: String, enum: ['home_loan','car_loan','personal_loan','credit_card','education_loan','other'], required: true },
    lenderName:        { type: String, required: true, trim: true },
    principalAmount:   { type: Number, required: true, min: 0 },
    outstandingAmount: { type: Number, required: true, min: 0 },
    interestRate:      { type: Number, required: true, min: 0, max: 100 },
    tenureMonths:      { type: Number, required: true, min: 1 },
    emiAmount:         { type: Number, required: true, min: 0 },
    startDate:         { type: Date, required: true },
    dueDay:            { type: Number, required: true, min: 1, max: 28 },
    status:            { type: String, enum: ['active', 'closed'], default: 'active' },
    notes:             { type: String, trim: true },
    isDeleted:         { type: Boolean, default: false, index: true },
    deletedAt:         { type: Date },
  },
  { timestamps: true }
);

debtSchema.index({ userId: 1, status: 1 });

export const DebtModel = mongoose.model<IDebt>('Debt', debtSchema);

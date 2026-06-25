import mongoose, { Document, Schema } from 'mongoose';

export type InvisibleCategory =
  | 'cashback'
  | 'rewards'
  | 'employer_pf'
  | 'lta'
  | 'gratuity'
  | 'hra_savings'
  | 'tax_refund'
  | 'other';

export const INVISIBLE_CATEGORIES: InvisibleCategory[] = [
  'cashback',
  'rewards',
  'employer_pf',
  'lta',
  'gratuity',
  'hra_savings',
  'tax_refund',
  'other',
];

export interface IInvisibleItem {
  id: string;
  category: InvisibleCategory;
  label: string;
  amount: number;
  month: string;
  note?: string;
}

/**
 * Per-user Invisible Wealth state — the hidden income most people never count
 * (cashback, employer PF, LTA, gratuity accrual, HRA tax saved, refunds…), plus
 * the user's logged annual salary used to compute their "real" income. All the
 * breakdowns and yearly/monthly rollups are derived on the client, so the
 * durable state is just the item list + the salary, stored one document per user.
 */
export interface IInvisibleState extends Document {
  userId: mongoose.Types.ObjectId;
  items: IInvisibleItem[];
  annualSalary: number;
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema<IInvisibleItem>(
  {
    id:       { type: String, required: true },
    category: { type: String, enum: INVISIBLE_CATEGORIES, required: true },
    label:    { type: String, required: true, trim: true, maxlength: 200 },
    amount:   { type: Number, required: true, min: 0 },
    month:    { type: String, required: true },
    note:     { type: String, trim: true, maxlength: 300 },
  },
  { _id: false }
);

const invisibleStateSchema = new Schema<IInvisibleState>(
  {
    userId:       { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    items:        { type: [itemSchema], default: [] },
    annualSalary: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export const InvisibleStateModel = mongoose.model<IInvisibleState>('InvisibleState', invisibleStateSchema);

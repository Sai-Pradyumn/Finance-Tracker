import mongoose, { Document, Schema } from 'mongoose';

export interface ITaxSectionEntry {
  id: string;
  invested: number;
}

/**
 * Per-user Tax Planning state — the inputs that drive the (entirely client-side)
 * liability, deduction and regime-comparison computations: gross income, HRA /
 * rent / home-loan figures, the chosen regime, and the amount declared against
 * each 80C and other-section instrument. Stored one document per user.
 */
export interface ITaxState extends Document {
  userId: mongoose.Types.ObjectId;
  annualIncome: number;
  hraReceived: number;
  rentPaid: number;
  homeLoanInterest: number;
  regime: 'old' | 'new';
  sections80C: ITaxSectionEntry[];
  otherSections: ITaxSectionEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const sectionEntrySchema = new Schema<ITaxSectionEntry>(
  {
    id:       { type: String, required: true },
    invested: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const taxStateSchema = new Schema<ITaxState>(
  {
    userId:           { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    annualIncome:     { type: Number, default: 0, min: 0 },
    hraReceived:      { type: Number, default: 0, min: 0 },
    rentPaid:         { type: Number, default: 0, min: 0 },
    homeLoanInterest: { type: Number, default: 0, min: 0 },
    regime:           { type: String, enum: ['old', 'new'], default: 'old' },
    sections80C:      { type: [sectionEntrySchema], default: [] },
    otherSections:    { type: [sectionEntrySchema], default: [] },
  },
  { timestamps: true }
);

export const TaxStateModel = mongoose.model<ITaxState>('TaxState', taxStateSchema);

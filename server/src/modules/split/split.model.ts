import mongoose, { Document, Schema } from 'mongoose';

export interface ISplitPerson {
  id: string;
  name: string;
  color: string;
}

export interface ISplitEntry {
  id: string;
  description: string;
  amount: number;
  paidBy: string;
  splitWith: string[];
  date: string;
  settled: boolean;
}

/**
 * Per-user Split & Settle state — the people you split with and the shared
 * expenses between them. Balances and minimize-transactions settle-up are
 * derived on the client, so the durable state is just these two lists, stored
 * as one document per user (keyed by the client-supplied person/entry ids).
 */
export interface ISplitState extends Document {
  userId: mongoose.Types.ObjectId;
  people: ISplitPerson[];
  entries: ISplitEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const personSchema = new Schema<ISplitPerson>(
  {
    id:    { type: String, required: true },
    name:  { type: String, required: true, trim: true, maxlength: 60 },
    color: { type: String, default: '#EC4899' },
  },
  { _id: false }
);

const entrySchema = new Schema<ISplitEntry>(
  {
    id:          { type: String, required: true },
    description: { type: String, required: true, trim: true, maxlength: 200 },
    amount:      { type: Number, required: true, min: 0 },
    paidBy:      { type: String, required: true },
    splitWith:   { type: [String], default: [] },
    date:        { type: String, required: true },
    settled:     { type: Boolean, default: false },
  },
  { _id: false }
);

const splitStateSchema = new Schema<ISplitState>(
  {
    userId:  { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    people:  { type: [personSchema], default: [] },
    entries: { type: [entrySchema], default: [] },
  },
  { timestamps: true }
);

export const SplitStateModel = mongoose.model<ISplitState>('SplitState', splitStateSchema);

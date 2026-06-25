import mongoose, { Document, Schema } from 'mongoose';

/**
 * Per-user milestones state. Milestone *definitions* (the preset catalog) live
 * on the client; what's durable here is the user's progress — which presets are
 * achieved, any custom milestones they added, and their life-events timeline.
 * Stored as a single document per user (the data is a small, bounded set that's
 * always read/written whole), keyed by the client-supplied ids.
 */
export interface IMilestoneItem {
  id: string;
  type?: 'wealth' | 'habit' | 'life' | 'custom';
  icon?: string;
  title: string;
  description?: string;
  targetValue?: number;
  achievedOn?: string;
  isAchieved?: boolean;
  rarity?: string;
  color?: string;
}

export interface ILifeEvent {
  id: string;
  icon?: string;
  title: string;
  date: string;
  note?: string;
}

export interface IMilestoneState extends Document {
  userId: mongoose.Types.ObjectId;
  milestones: IMilestoneItem[];
  lifeEvents: ILifeEvent[];
  createdAt: Date;
  updatedAt: Date;
}

const milestoneItemSchema = new Schema<IMilestoneItem>(
  {
    id:          { type: String, required: true },
    type:        { type: String, enum: ['wealth', 'habit', 'life', 'custom'], default: 'custom' },
    icon:        { type: String },
    title:       { type: String, required: true },
    description: { type: String },
    targetValue: { type: Number },
    achievedOn:  { type: String },
    isAchieved:  { type: Boolean, default: false },
    rarity:      { type: String, default: 'common' },
    color:       { type: String },
  },
  { _id: false }
);

const lifeEventSchema = new Schema<ILifeEvent>(
  {
    id:    { type: String, required: true },
    icon:  { type: String },
    title: { type: String, required: true },
    date:  { type: String, required: true },
    note:  { type: String },
  },
  { _id: false }
);

const milestoneStateSchema = new Schema<IMilestoneState>(
  {
    userId:     { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    milestones: { type: [milestoneItemSchema], default: [] },
    lifeEvents: { type: [lifeEventSchema], default: [] },
  },
  { timestamps: true }
);

export const MilestoneStateModel = mongoose.model<IMilestoneState>('MilestoneState', milestoneStateSchema);

import mongoose, { Document, Schema } from 'mongoose';

export interface IPlannedEvent {
  id: string;
  eventId: string;
  targetDate: string;
  customCost: number;
  currentSaved: number;
  monthlyContribution: number;
  notes?: string;
}

/**
 * Per-user Life Event Planner state — the big milestones a user is saving
 * towards (wedding, home, baby, retirement…), each with a target date, target
 * cost, amount saved and monthly contribution. Readiness/on-track calculations
 * are derived on the client, so the durable state is just this list, stored one
 * document per user.
 */
export interface ILifeEventState extends Document {
  userId: mongoose.Types.ObjectId;
  plannedEvents: IPlannedEvent[];
  createdAt: Date;
  updatedAt: Date;
}

const plannedEventSchema = new Schema<IPlannedEvent>(
  {
    id:                  { type: String, required: true },
    eventId:             { type: String, required: true, maxlength: 60 },
    targetDate:          { type: String, required: true, maxlength: 40 },
    customCost:          { type: Number, required: true, min: 0 },
    currentSaved:        { type: Number, default: 0, min: 0 },
    monthlyContribution: { type: Number, default: 0, min: 0 },
    notes:               { type: String, trim: true, maxlength: 300 },
  },
  { _id: false }
);

const lifeEventStateSchema = new Schema<ILifeEventState>(
  {
    userId:        { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    plannedEvents: { type: [plannedEventSchema], default: [] },
  },
  { timestamps: true }
);

export const LifeEventStateModel = mongoose.model<ILifeEventState>('LifeEventState', lifeEventStateSchema);

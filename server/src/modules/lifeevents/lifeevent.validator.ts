import { z } from 'zod';

const plannedEventSchema = z.object({
  id: z.string().min(1).max(120),
  eventId: z.string().min(1).max(60),
  targetDate: z.string().min(1).max(40),
  customCost: z.coerce.number().min(0).max(10_000_000_000),
  currentSaved: z.coerce.number().min(0).max(10_000_000_000).optional().default(0),
  monthlyContribution: z.coerce.number().min(0).max(10_000_000_000).optional().default(0),
  notes: z.string().max(300).optional(),
});

export const saveLifeEventStateSchema = z.object({
  plannedEvents: z.array(plannedEventSchema).max(100).optional(),
});

export type SaveLifeEventStateInput = z.infer<typeof saveLifeEventStateSchema>;

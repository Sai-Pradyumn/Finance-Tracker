import { z } from 'zod';

const milestoneItemSchema = z.object({
  id: z.string().min(1).max(120),
  type: z.enum(['wealth', 'habit', 'life', 'custom']).optional(),
  icon: z.string().max(16).optional(),
  title: z.string().min(1).max(160),
  description: z.string().max(400).optional(),
  targetValue: z.coerce.number().optional(),
  achievedOn: z.string().max(40).optional(),
  isAchieved: z.boolean().optional(),
  rarity: z.string().max(20).optional(),
  color: z.string().max(40).optional(),
});

const lifeEventSchema = z.object({
  id: z.string().min(1).max(120),
  icon: z.string().max(16).optional(),
  title: z.string().min(1).max(160),
  date: z.string().min(1).max(40),
  note: z.string().max(400).optional(),
});

export const saveMilestoneStateSchema = z.object({
  milestones: z.array(milestoneItemSchema).max(300).optional(),
  lifeEvents: z.array(lifeEventSchema).max(300).optional(),
});

export type SaveMilestoneStateInput = z.infer<typeof saveMilestoneStateSchema>;

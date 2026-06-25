import { z } from 'zod';

export const createGoalSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200).trim(),
  targetAmount: z.coerce.number().positive('Target amount must be positive'),
  deadline: z.coerce.date().optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
});

export const updateGoalSchema = createGoalSchema.partial();

export const contributeSchema = z.object({
  amount: z.coerce.number().positive('Contribution amount must be positive'),
  note: z.string().max(300).trim().optional(),
});

export type CreateGoalInput = z.infer<typeof createGoalSchema>;
export type UpdateGoalInput = z.infer<typeof updateGoalSchema>;
export type ContributeInput = z.infer<typeof contributeSchema>;

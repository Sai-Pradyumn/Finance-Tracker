import { z } from 'zod';

export const createCapsuleSchema = z.object({
  title: z.string().min(1, 'Title is required').max(120).trim(),
  message: z.string().min(1, 'Write your letter').max(5000).trim(),
  predictions: z.object({
    savingsTarget: z.coerce.number().min(0).default(0),
    topGoal: z.string().min(1, 'Enter your top financial goal').max(200).trim(),
    wishToStop: z.string().max(200).trim().optional().default(''),
  }),
  lockMonths: z.coerce.number().refine((v) => v === 3 || v === 6 || v === 12, {
    message: 'Lock duration must be 3, 6, or 12 months',
  }),
});

export const updateCapsuleSchema = z.object({
  unlocked: z.boolean().optional(),
});

export type CreateCapsuleInput = z.infer<typeof createCapsuleSchema>;
export type UpdateCapsuleInput = z.infer<typeof updateCapsuleSchema>;

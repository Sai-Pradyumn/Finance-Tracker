import { z } from 'zod';

export const createWinSchema = z
  .object({
    description: z.string().min(1, 'Description is required').max(200).trim(),
    category: z.enum(['bill', 'salary', 'subscription', 'purchase', 'loan', 'other']),
    originalAmount: z.coerce.number().min(0),
    finalAmount: z.coerce.number().min(0),
    date: z.coerce.date(),
    note: z.string().max(300).trim().optional(),
  })
  .refine((d) => d.finalAmount < d.originalAmount, {
    message: 'Negotiated amount must be less than the original amount',
    path: ['finalAmount'],
  });

export const updateWinSchema = z
  .object({
    description: z.string().min(1).max(200).trim().optional(),
    category: z.enum(['bill', 'salary', 'subscription', 'purchase', 'loan', 'other']).optional(),
    originalAmount: z.coerce.number().min(0).optional(),
    finalAmount: z.coerce.number().min(0).optional(),
    date: z.coerce.date().optional(),
    note: z.string().max(300).trim().optional(),
  });

export type CreateWinInput = z.infer<typeof createWinSchema>;
export type UpdateWinInput = z.infer<typeof updateWinSchema>;

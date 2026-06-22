import { z } from 'zod';

export const createIncomeSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200).trim(),
  amount: z.coerce.number().min(0, 'Amount must be non-negative'),
  source: z.string().min(1, 'Source is required'),
  transactionDate: z.coerce.date().default(() => new Date()),
  notes: z.string().max(1000).optional(),
  isRecurring: z.boolean().default(false),
  recurringInterval: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
  countInTotals: z.boolean().default(true),
});

export const updateIncomeSchema = createIncomeSchema.partial();

export const incomeQuerySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  source: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  search: z.string().optional(),
  isRecurring: z.string().optional(),
  minAmount: z.string().optional(),
  maxAmount: z.string().optional(),
});

export type CreateIncomeInput = z.infer<typeof createIncomeSchema>;
export type UpdateIncomeInput = z.infer<typeof updateIncomeSchema>;
export type IncomeQuery = z.infer<typeof incomeQuerySchema>;

import { z } from 'zod';

export const createTransferSchema = z.object({
  amount: z.coerce.number().min(0.01, 'Amount must be greater than 0'),
  fromAccount: z.string().min(1, 'From account is required').max(200).trim(),
  toAccount: z.string().min(1, 'To account is required').max(200).trim(),
  transferType: z.enum(['own_account', 'to_person', 'from_person']).default('own_account'),
  transactionDate: z.coerce.date().default(() => new Date()),
  notes: z.string().max(1000).optional(),
});

export const updateTransferSchema = createTransferSchema.partial();

export const transferQuerySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  transferType: z.enum(['own_account', 'to_person', 'from_person']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  search: z.string().optional(),
  minAmount: z.string().optional(),
  maxAmount: z.string().optional(),
});

export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type UpdateTransferInput = z.infer<typeof updateTransferSchema>;
export type TransferQuery = z.infer<typeof transferQuerySchema>;

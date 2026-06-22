import { z } from 'zod';

export const createExpenseSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200).trim(),
  amount: z.coerce.number().min(0, 'Amount must be non-negative'),
  categoryId: z.string().min(1, 'Category is required'),
  subCategoryId: z.string().optional(),
  paymentMethod: z.enum(['cash', 'credit_card', 'debit_card', 'upi', 'bank_transfer', 'other']).default('cash'),
  transactionDate: z.coerce.date().default(() => new Date()),
  notes: z.string().max(1000).optional(),
  attachments: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  isRecurring: z.boolean().default(false),
  recurringInterval: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
  countInTotals: z.boolean().default(true),
});

export const updateExpenseSchema = createExpenseSchema.partial();

export const expenseQuerySchema = z.object({
  page: z.string().optional(),
  limit: z.string().optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  categoryId: z.string().optional(),
  subCategoryId: z.string().optional(),
  paymentMethod: z.enum(['cash', 'credit_card', 'debit_card', 'upi', 'bank_transfer', 'other']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  search: z.string().optional(),
  isRecurring: z.string().optional(),
  tags: z.string().optional(),
  minAmount: z.string().optional(),
  maxAmount: z.string().optional(),
  hasAttachments: z.string().optional(),
});

export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.infer<typeof updateExpenseSchema>;
export type ExpenseQuery = z.infer<typeof expenseQuerySchema>;

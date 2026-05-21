import { z } from 'zod';

export const createSubscriptionSchema = z.object({
  name: z.string().min(1, 'Name is required').max(200).trim(),
  amount: z.coerce.number().min(0, 'Amount must be non-negative'),
  billingCycle: z.enum(['monthly', 'quarterly', 'yearly']),
  nextBillingDate: z.coerce.date(),
  categoryId: z.string().min(1, 'Category is required'),
  icon: z.string().optional(),
  website: z.string().url().optional(),
  isActive: z.boolean().default(true),
});

export const updateSubscriptionSchema = createSubscriptionSchema.partial();

export type CreateSubscriptionInput = z.infer<typeof createSubscriptionSchema>;
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;

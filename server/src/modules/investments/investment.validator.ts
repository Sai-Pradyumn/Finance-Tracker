import { z } from 'zod';

export const createInvestmentSchema = z.object({
  type: z.enum(['fd', 'rd', 'sip', 'ppf', 'nsc', 'bond']),
  name: z.string().min(1, 'Name is required').max(120).trim(),
  principal: z.coerce.number().min(0, 'Principal must be non-negative'),
  rate: z.coerce.number().min(0).max(100),
  startDate: z.coerce.date(),
  maturityDate: z.coerce.date().optional(),
  monthlyAmount: z.coerce.number().min(0).optional(),
  tenureMonths: z.coerce.number().min(1).max(1200).optional(),
  notes: z.string().max(300).trim().optional(),
});

export const updateInvestmentSchema = createInvestmentSchema.partial();

export type CreateInvestmentInput = z.infer<typeof createInvestmentSchema>;
export type UpdateInvestmentInput = z.infer<typeof updateInvestmentSchema>;

import { z } from 'zod';

export const createDebtSchema = z.object({
  type: z.enum(['home_loan','car_loan','personal_loan','credit_card','education_loan','other']),
  lenderName: z.string().min(1).max(100),
  principalAmount: z.coerce.number().min(0),
  outstandingAmount: z.coerce.number().min(0),
  interestRate: z.coerce.number().min(0).max(100),
  tenureMonths: z.coerce.number().int().min(1),
  emiAmount: z.coerce.number().min(0),
  startDate: z.string().min(1),
  dueDay: z.coerce.number().int().min(1).max(28),
  notes: z.string().max(500).optional(),
});

export const updateDebtSchema = z.object({
  lenderName: z.string().min(1).max(100).optional(),
  outstandingAmount: z.coerce.number().min(0).optional(),
  interestRate: z.coerce.number().min(0).max(100).optional(),
  emiAmount: z.coerce.number().min(0).optional(),
  dueDay: z.coerce.number().int().min(1).max(28).optional(),
  status: z.enum(['active', 'closed']).optional(),
  notes: z.string().max(500).optional(),
});

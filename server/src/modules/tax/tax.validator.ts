import { z } from 'zod';

const sectionEntrySchema = z.object({
  id: z.string().min(1).max(60),
  invested: z.coerce.number().min(0).max(100_000_000),
});

export const saveTaxStateSchema = z.object({
  annualIncome: z.coerce.number().min(0).max(1_000_000_000).optional(),
  hraReceived: z.coerce.number().min(0).max(1_000_000_000).optional(),
  rentPaid: z.coerce.number().min(0).max(1_000_000_000).optional(),
  homeLoanInterest: z.coerce.number().min(0).max(1_000_000_000).optional(),
  regime: z.enum(['old', 'new']).optional(),
  sections80C: z.array(sectionEntrySchema).max(50).optional(),
  otherSections: z.array(sectionEntrySchema).max(50).optional(),
});

export type SaveTaxStateInput = z.infer<typeof saveTaxStateSchema>;

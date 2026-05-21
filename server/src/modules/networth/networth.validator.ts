import { z } from 'zod';

export const createNetworthEntrySchema = z.object({
  type: z.enum(['asset', 'liability']),
  category: z.string().min(1),
  name: z.string().min(1).max(100),
  value: z.coerce.number().min(0),
  note: z.string().max(300).optional(),
});

export const updateNetworthEntrySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  value: z.coerce.number().min(0).optional(),
  note: z.string().max(300).optional(),
});

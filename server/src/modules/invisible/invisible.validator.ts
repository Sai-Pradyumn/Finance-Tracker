import { z } from 'zod';
import { INVISIBLE_CATEGORIES } from './invisible.model';

const itemSchema = z.object({
  id: z.string().min(1).max(120),
  category: z.enum(INVISIBLE_CATEGORIES as [string, ...string[]]),
  label: z.string().min(1).max(200),
  amount: z.coerce.number().min(0),
  month: z.string().min(1).max(40),
  note: z.string().max(300).optional(),
});

export const saveInvisibleStateSchema = z.object({
  items: z.array(itemSchema).max(2000).optional(),
  annualSalary: z.coerce.number().min(0).max(1_000_000_000).optional(),
});

export type SaveInvisibleStateInput = z.infer<typeof saveInvisibleStateSchema>;

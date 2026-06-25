import { z } from 'zod';

const personSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(60),
  color: z.string().max(40).optional(),
});

const entrySchema = z.object({
  id: z.string().min(1).max(120),
  description: z.string().min(1).max(200),
  amount: z.coerce.number().min(0),
  paidBy: z.string().min(1).max(120),
  splitWith: z.array(z.string().max(120)).max(100).default([]),
  date: z.string().min(1).max(40),
  settled: z.boolean().optional().default(false),
});

export const saveSplitStateSchema = z.object({
  people: z.array(personSchema).max(200).optional(),
  entries: z.array(entrySchema).max(1000).optional(),
});

export type SaveSplitStateInput = z.infer<typeof saveSplitStateSchema>;

import { z } from 'zod';

const historyEntrySchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(8000),
});

export const chatRequestSchema = z.object({
  message: z.string().max(4000).optional().default(''),
  history: z.array(historyEntrySchema).max(20).optional(),
  approvedMutation: z
    .object({
      action: z.enum(['create_expense', 'create_income', 'create_goal', 'delete_expense']),
      data: z.record(z.unknown()),
    })
    .optional(),
}).refine(
  (v) => Boolean(v.approvedMutation) || v.message.trim().length > 0,
  { message: 'message is required', path: ['message'] }
);

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;

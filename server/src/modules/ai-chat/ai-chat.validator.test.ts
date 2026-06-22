import { describe, it, expect } from 'vitest';
import { chatRequestSchema } from './ai-chat.validator';

describe('chatRequestSchema', () => {
  it('accepts a plain message', () => {
    const r = chatRequestSchema.safeParse({ message: 'How much did I spend on food?' });
    expect(r.success).toBe(true);
  });

  it('rejects an empty request with neither message nor approvedMutation', () => {
    expect(chatRequestSchema.safeParse({ message: '   ' }).success).toBe(false);
    expect(chatRequestSchema.safeParse({}).success).toBe(false);
  });

  it('accepts an approvedMutation with no message', () => {
    const r = chatRequestSchema.safeParse({
      approvedMutation: { action: 'create_expense', data: { title: 'Lunch', amount: 12 } },
    });
    expect(r.success).toBe(true);
  });

  it('rejects an unknown mutation action', () => {
    const r = chatRequestSchema.safeParse({
      approvedMutation: { action: 'drop_database', data: {} },
    });
    expect(r.success).toBe(false);
  });

  it('rejects an over-long message', () => {
    expect(chatRequestSchema.safeParse({ message: 'x'.repeat(4001) }).success).toBe(false);
  });

  it('caps history length', () => {
    const history = Array.from({ length: 21 }, () => ({ role: 'user' as const, content: 'hi' }));
    expect(chatRequestSchema.safeParse({ message: 'hi', history }).success).toBe(false);
  });
});

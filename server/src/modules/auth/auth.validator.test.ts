import { describe, it, expect } from 'vitest';
import { registerSchema, loginSchema, resetPasswordSchema } from './auth.validator';

describe('registerSchema', () => {
  it('accepts a valid registration and normalises email', () => {
    const result = registerSchema.parse({
      name: '  Jane Doe  ',
      email: 'Jane@Example.COM',
      password: 'Sterling99',
    });
    expect(result.email).toBe('jane@example.com');
    expect(result.name).toBe('Jane Doe');
  });

  it('rejects passwords missing an uppercase letter', () => {
    expect(registerSchema.safeParse({ name: 'Jane', email: 'a@b.com', password: 'lowercase9' }).success).toBe(false);
  });

  it('rejects passwords missing a digit', () => {
    expect(registerSchema.safeParse({ name: 'Jane', email: 'a@b.com', password: 'NoDigitsHere' }).success).toBe(false);
  });

  it('rejects passwords shorter than 8 characters', () => {
    expect(registerSchema.safeParse({ name: 'Jane', email: 'a@b.com', password: 'Ab1' }).success).toBe(false);
  });

  it('rejects an invalid email', () => {
    expect(registerSchema.safeParse({ name: 'Jane', email: 'not-an-email', password: 'Sterling99' }).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('requires a non-empty password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false);
  });
});

describe('resetPasswordSchema', () => {
  it('requires a token and a strong new password', () => {
    expect(resetPasswordSchema.safeParse({ token: '', password: 'Sterling99' }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: 'abc', password: 'weak' }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token: 'abc', password: 'Sterling99' }).success).toBe(true);
  });
});

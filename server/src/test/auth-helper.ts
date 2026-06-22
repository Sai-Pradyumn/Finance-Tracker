import request from 'supertest';
import type { Express } from 'express';

/** Register a fresh user and return a usable Bearer access token. */
export async function registerAndToken(app: Express, overrides: Partial<{ name: string; email: string; password: string }> = {}): Promise<string> {
  const body = {
    name: overrides.name ?? 'Test User',
    email: overrides.email ?? `user_${Date.now()}_${Math.random().toString(36).slice(2)}@example.com`,
    password: overrides.password ?? 'Password123',
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) {
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.data.accessToken as string;
}

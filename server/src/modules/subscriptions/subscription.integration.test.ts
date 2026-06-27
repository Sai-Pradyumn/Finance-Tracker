import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../../app';
import { setupTestDb, teardownTestDb, clearTestDb } from '../../test/mongo';
import { registerAndToken } from '../../test/auth-helper';

beforeAll(setupTestDb);
afterAll(teardownTestDb);
beforeEach(clearTestDb);

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

async function seedSubscription(token: string, body: Record<string, unknown>) {
  const res = await request(app).post('/api/subscriptions').set(auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Subscriptions — CRUD + run-rate', () => {
  it('creates, reads, updates and deletes a subscription', async () => {
    const token = await registerAndToken(app);

    const created = await seedSubscription(token, { name: 'Netflix', amount: 500, billingCycle: 'monthly', nextBillingDate: daysFromNow(10), categoryId: 'entertainment_streaming' });
    expect(created._id).toBeDefined();
    expect(created.name).toBe('Netflix');

    const updated = await request(app).patch(`/api/subscriptions/${created._id}`).set(auth(token)).send({ amount: 600 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.amount).toBe(600);

    const removed = await request(app).delete(`/api/subscriptions/${created._id}`).set(auth(token));
    expect(removed.status).toBe(204);
  });

  it('returns a summary aggregate over the full filtered set', async () => {
    const token = await registerAndToken(app);
    await seedSubscription(token, { name: 'Netflix', amount: 500, billingCycle: 'monthly', nextBillingDate: daysFromNow(10), categoryId: 'entertainment_streaming' });
    await seedSubscription(token, { name: 'Prime', amount: 1200, billingCycle: 'yearly', nextBillingDate: daysFromNow(40), categoryId: 'entertainment_streaming' });

    const res = await request(app).get('/api/subscriptions').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.pagination.total).toBe(2);
    expect(res.body.summary.sum).toBe(1700);
  });

  it('normalizes billing cycles into a monthly run-rate', async () => {
    const token = await registerAndToken(app);
    await seedSubscription(token, { name: 'Netflix', amount: 500, billingCycle: 'monthly', nextBillingDate: daysFromNow(10), categoryId: 'entertainment_streaming' });
    await seedSubscription(token, { name: 'Prime', amount: 1200, billingCycle: 'yearly', nextBillingDate: daysFromNow(40), categoryId: 'entertainment_streaming' });

    const res = await request(app).get('/api/subscriptions/monthly-spend').set(auth(token));
    expect(res.status).toBe(200);
    // 500/mo + 1200/yr (=100/mo) = 600/mo
    expect(res.body.data.totalMonthly).toBe(600);
    expect(res.body.data.totalYearly).toBe(7200);
  });

  it('lists renewals due within the next 30 days', async () => {
    const token = await registerAndToken(app);
    await seedSubscription(token, { name: 'Soon', amount: 100, billingCycle: 'monthly', nextBillingDate: daysFromNow(5), categoryId: 'entertainment_streaming' });
    await seedSubscription(token, { name: 'Later', amount: 100, billingCycle: 'monthly', nextBillingDate: daysFromNow(60), categoryId: 'entertainment_streaming' });

    const res = await request(app).get('/api/subscriptions/upcoming').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('Soon');
  });

  it('rejects invalid payloads (bad cycle, missing billing date)', async () => {
    const token = await registerAndToken(app);
    const badCycle = await request(app).post('/api/subscriptions').set(auth(token)).send({ name: 'X', amount: 100, billingCycle: 'weekly', nextBillingDate: daysFromNow(5), categoryId: 'entertainment_streaming' });
    expect(badCycle.status).toBe(400);

    const noDate = await request(app).post('/api/subscriptions').set(auth(token)).send({ name: 'X', amount: 100, billingCycle: 'monthly', categoryId: 'entertainment_streaming' });
    expect(noDate.status).toBe(400);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/subscriptions');
    expect(res.status).toBe(401);
  });
});

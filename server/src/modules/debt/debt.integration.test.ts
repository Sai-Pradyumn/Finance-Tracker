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

const BASE_DEBT = {
  type: 'home_loan',
  lenderName: 'HDFC',
  principalAmount: 100000,
  outstandingAmount: 80000,
  interestRate: 8.5,
  tenureMonths: 120,
  emiAmount: 1240,
  startDate: '2024-01-01',
  dueDay: 5,
};

async function seedDebt(token: string, body: Record<string, unknown>) {
  const res = await request(app).post('/api/debt').set(auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Debt — CRUD + payoff stats', () => {
  it('creates a loan and exposes computed payoff fields in the list', async () => {
    const token = await registerAndToken(app);
    const created = await seedDebt(token, BASE_DEBT);
    expect(created._id).toBeDefined();
    expect(created.outstandingAmount).toBe(80000);

    // Payoff projections are computed in the list mapping, not on the raw create.
    const list = await request(app).get('/api/debt').set(auth(token));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    const row = list.body.data[0];
    expect(row.paidPercent).toBe(20); // (100000-80000)/100000
    expect(row.monthsRemaining).toBeGreaterThan(0);
    expect(row.payoffDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('aggregates active-loan stats', async () => {
    const token = await registerAndToken(app);
    await seedDebt(token, BASE_DEBT);
    await seedDebt(token, { ...BASE_DEBT, lenderName: 'ICICI', outstandingAmount: 20000, emiAmount: 500, interestRate: 11 });

    const stats = await request(app).get('/api/debt/stats').set(auth(token));
    expect(stats.status).toBe(200);
    expect(stats.body.data.totalOutstanding).toBe(100000);
    expect(stats.body.data.totalMonthlyEmi).toBe(1740);
    expect(stats.body.data.activeDebts).toBe(2);
    expect(stats.body.data.highestRateDebt.lenderName).toBe('ICICI');
  });

  it('drops a loan out of active stats once it is closed', async () => {
    const token = await registerAndToken(app);
    const debt = await seedDebt(token, BASE_DEBT);

    const closed = await request(app).patch(`/api/debt/${debt._id}`).set(auth(token)).send({ status: 'closed' });
    expect(closed.status).toBe(200);

    const stats = await request(app).get('/api/debt/stats').set(auth(token));
    expect(stats.body.data.totalDebts).toBe(1);
    expect(stats.body.data.activeDebts).toBe(0);
    expect(stats.body.data.totalOutstanding).toBe(0);
  });

  it('deletes a loan', async () => {
    const token = await registerAndToken(app);
    const debt = await seedDebt(token, BASE_DEBT);

    const removed = await request(app).delete(`/api/debt/${debt._id}`).set(auth(token));
    expect(removed.status).toBe(200);

    const list = await request(app).get('/api/debt').set(auth(token));
    expect(list.body.data).toHaveLength(0);
  });

  it('rejects invalid payloads (bad type, out-of-range due day)', async () => {
    const token = await registerAndToken(app);
    const badType = await request(app).post('/api/debt').set(auth(token)).send({ ...BASE_DEBT, type: 'mortgage' });
    expect(badType.status).toBe(400);

    const badDueDay = await request(app).post('/api/debt').set(auth(token)).send({ ...BASE_DEBT, dueDay: 30 });
    expect(badDueDay.status).toBe(400);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/debt');
    expect(res.status).toBe(401);
  });
});

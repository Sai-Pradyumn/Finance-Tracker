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

async function seedTransfer(token: string, body: Record<string, unknown>) {
  const res = await request(app).post('/api/transfers').set(auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Transfers — CRUD + Module Completeness Standard', () => {
  it('creates, reads, updates and deletes a transfer', async () => {
    const token = await registerAndToken(app);

    const created = await seedTransfer(token, { amount: 500, fromAccount: 'Checking', toAccount: 'Savings', transferType: 'own_account', transactionDate: '2026-06-01' });
    expect(created._id).toBeDefined();
    expect(created.amount).toBe(500);

    const byId = await request(app).get(`/api/transfers/${created._id}`).set(auth(token));
    expect(byId.status).toBe(200);

    const updated = await request(app).patch(`/api/transfers/${created._id}`).set(auth(token)).send({ amount: 650 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.amount).toBe(650);

    const removed = await request(app).delete(`/api/transfers/${created._id}`).set(auth(token));
    expect(removed.status).toBe(204);
  });

  it('returns a summary aggregate over the full filtered set', async () => {
    const token = await registerAndToken(app);
    await seedTransfer(token, { amount: 500, fromAccount: 'Checking', toAccount: 'Savings', transactionDate: '2026-06-01' });
    await seedTransfer(token, { amount: 300, fromAccount: 'Checking', toAccount: 'Alice', transferType: 'to_person', transactionDate: '2026-06-02' });

    const res = await request(app).get('/api/transfers').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.pagination.total).toBe(2);
    expect(res.body.summary.sum).toBe(800);
  });

  it('filters by transferType', async () => {
    const token = await registerAndToken(app);
    await seedTransfer(token, { amount: 500, fromAccount: 'Checking', toAccount: 'Savings', transferType: 'own_account', transactionDate: '2026-06-01' });
    await seedTransfer(token, { amount: 300, fromAccount: 'Checking', toAccount: 'Alice', transferType: 'to_person', transactionDate: '2026-06-02' });

    const res = await request(app).get('/api/transfers?transferType=to_person').set(auth(token));
    expect(res.body.data).toHaveLength(1);
    expect(res.body.summary.sum).toBe(300);
  });

  it('keeps transfers out of income and expense totals (hard rule)', async () => {
    const token = await registerAndToken(app);
    await seedTransfer(token, { amount: 999, fromAccount: 'Checking', toAccount: 'Savings', transactionDate: '2026-06-01' });

    const income = await request(app).get('/api/income').set(auth(token));
    expect(income.body.summary.sum).toBe(0);
    expect(income.body.pagination.total).toBe(0);

    const expenses = await request(app).get('/api/expenses').set(auth(token));
    expect(expenses.body.summary.sum).toBe(0);
    expect(expenses.body.pagination.total).toBe(0);
  });

  it('rejects a zero amount and a missing account', async () => {
    const token = await registerAndToken(app);
    const zero = await request(app).post('/api/transfers').set(auth(token)).send({ amount: 0, fromAccount: 'A', toAccount: 'B' });
    expect(zero.status).toBe(400);

    const noFrom = await request(app).post('/api/transfers').set(auth(token)).send({ amount: 100, toAccount: 'B' });
    expect(noFrom.status).toBe(400);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/transfers');
    expect(res.status).toBe(401);
  });
});

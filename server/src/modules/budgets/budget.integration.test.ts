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

const BASE_BUDGET = { categoryId: 'food_groceries', amount: 1000, period: 'monthly', month: 6, year: 2026, alertThreshold: 80 };

async function seedBudget(token: string, body: Record<string, unknown>) {
  const res = await request(app).post('/api/budgets').set(auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Budgets — CRUD + live utilization', () => {
  it('creates, lists, updates and deletes a budget', async () => {
    const token = await registerAndToken(app);

    const created = await seedBudget(token, BASE_BUDGET);
    expect(created._id).toBeDefined();
    expect(created.amount).toBe(1000);

    const list = await request(app).get('/api/budgets?year=2026&month=6').set(auth(token));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);

    const updated = await request(app).patch(`/api/budgets/${created._id}`).set(auth(token)).send({ amount: 1500 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.amount).toBe(1500);

    const removed = await request(app).delete(`/api/budgets/${created._id}`).set(auth(token));
    expect(removed.status).toBe(204);
  });

  it('rejects a duplicate budget for the same category + period (409)', async () => {
    const token = await registerAndToken(app);
    await seedBudget(token, BASE_BUDGET);

    const dup = await request(app).post('/api/budgets').set(auth(token)).send(BASE_BUDGET);
    expect(dup.status).toBe(409);
  });

  it('computes live utilization from real expenses and flags an overspend', async () => {
    const token = await registerAndToken(app);
    await seedBudget(token, { ...BASE_BUDGET, amount: 100 });

    // Spend 150 in the same category + month → 150% utilization, over budget.
    const expense = await request(app).post('/api/expenses').set(auth(token))
      .send({ title: 'Big shop', amount: 150, categoryId: 'food_groceries', transactionDate: '2026-06-15' });
    expect(expense.status).toBe(201);

    const status = await request(app).get('/api/budgets/status?year=2026&month=6').set(auth(token));
    expect(status.status).toBe(200);
    const row = status.body.data.find((b: { categoryId: string }) => b.categoryId === 'food_groceries');
    expect(row).toBeDefined();
    expect(row.spentAmount).toBe(150);
    expect(row.utilization).toBe(150);
    expect(row.isOverBudget).toBe(true);
    expect(row.remainingAmount).toBe(0);
  });

  it('reports zero utilization when nothing is spent', async () => {
    const token = await registerAndToken(app);
    await seedBudget(token, { ...BASE_BUDGET, amount: 500 });

    const status = await request(app).get('/api/budgets/status?year=2026&month=6').set(auth(token));
    const row = status.body.data.find((b: { categoryId: string }) => b.categoryId === 'food_groceries');
    expect(row.spentAmount).toBe(0);
    expect(row.utilization).toBe(0);
    expect(row.isOverBudget).toBe(false);
    expect(row.remainingAmount).toBe(500);
  });

  it('rejects invalid payloads (missing category, negative amount)', async () => {
    const token = await registerAndToken(app);
    const noCat = await request(app).post('/api/budgets').set(auth(token)).send({ amount: 100, year: 2026 });
    expect(noCat.status).toBe(400);

    const negative = await request(app).post('/api/budgets').set(auth(token)).send({ categoryId: 'food_groceries', amount: -5, year: 2026 });
    expect(negative.status).toBe(400);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/budgets');
    expect(res.status).toBe(401);
  });
});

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

async function createGoal(token: string, body: Record<string, unknown>) {
  const res = await request(app).post('/api/goals').set(auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Goal contribution log — drill-down source of truth', () => {
  it('records each contribution and aggregates the full set in the summary', async () => {
    const token = await registerAndToken(app);
    const goal = await createGoal(token, { title: 'Emergency Fund', targetAmount: 100000 });

    await request(app).post(`/api/goals/${goal._id}/contribute`).set(auth(token)).send({ amount: 5000, note: 'Salary' });
    await request(app).post(`/api/goals/${goal._id}/contribute`).set(auth(token)).send({ amount: 2500 });

    const res = await request(app).get(`/api/goals/${goal._id}/contributions`).set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.summary.sum).toBe(7500);      // total across all pages
    expect(res.body.summary.count).toBe(2);
    expect(res.body.pagination.total).toBe(2);
    // note is persisted and searchable
    const salary = res.body.data.find((c: { note?: string }) => c.note === 'Salary');
    expect(salary).toBeTruthy();
    expect(salary.amount).toBe(5000);
  });

  it('caps the goal at its target and records only the applied delta', async () => {
    const token = await registerAndToken(app);
    const goal = await createGoal(token, { title: 'New Laptop', targetAmount: 1000 });

    await request(app).post(`/api/goals/${goal._id}/contribute`).set(auth(token)).send({ amount: 700 });
    const last = await request(app).post(`/api/goals/${goal._id}/contribute`).set(auth(token)).send({ amount: 500 });

    expect(last.body.data.currentAmount).toBe(1000);   // capped at target
    expect(last.body.data.isCompleted).toBe(true);

    const res = await request(app).get(`/api/goals/${goal._id}/contributions`).set(auth(token));
    // ledger reconciles with currentAmount: 700 + 300 (not 700 + 500)
    expect(res.body.summary.sum).toBe(1000);
    const amounts = res.body.data.map((c: { amount: number }) => c.amount).sort((a: number, b: number) => a - b);
    expect(amounts).toEqual([300, 700]);
  });

  it('404s contributions for a goal that does not belong to the user', async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    const goal = await createGoal(tokenA, { title: 'Private goal', targetAmount: 500 });

    const res = await request(app).get(`/api/goals/${goal._id}/contributions`).set(auth(tokenB));
    expect(res.status).toBe(404);
  });
});

describe('Budget status — full editable shape with live spend', () => {
  it('returns _id, budget amount, live spend and utilization', async () => {
    const token = await registerAndToken(app);

    const created = await request(app).post('/api/budgets').set(auth(token)).send({
      categoryId: 'food_groceries', amount: 1000, period: 'monthly', month: 6, year: 2026,
    });
    expect(created.status).toBe(201);

    await request(app).post('/api/expenses').set(auth(token)).send({
      title: 'Groceries', amount: 400, categoryId: 'food_groceries', transactionDate: '2026-06-10',
    });

    const res = await request(app).get('/api/budgets/status?year=2026&month=6').set(auth(token));

    expect(res.status).toBe(200);
    const row = res.body.data[0];
    expect(row._id).toBeTruthy();                 // editable/deletable by id
    expect(row.amount).toBe(1000);
    expect(row.spentAmount).toBe(400);
    expect(row.utilization).toBe(40);
    expect(row.isOverBudget).toBe(false);
    expect(row.remainingAmount).toBe(600);
  });
});

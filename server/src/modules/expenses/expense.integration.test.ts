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

async function seedExpense(token: string, body: Record<string, unknown>) {
  const res = await request(app).post('/api/expenses').set(auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Expenses list — Module Completeness Standard', () => {
  it('returns a summary aggregate over the FULL filtered set, not just the page', async () => {
    const token = await registerAndToken(app);
    await seedExpense(token, { title: 'Groceries', amount: 100, categoryId: 'food_groceries', transactionDate: '2026-06-01' });
    await seedExpense(token, { title: 'Dinner', amount: 250, categoryId: 'food_dining', transactionDate: '2026-06-05' });
    await seedExpense(token, { title: 'Fuel', amount: 150, categoryId: 'transport_fuel', transactionDate: '2026-06-09' });

    const res = await request(app).get('/api/expenses?limit=2&page=1').set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);            // page is capped at limit
    expect(res.body.pagination.total).toBe(3);
    expect(res.body.pagination.pages).toBe(2);
    expect(res.body.summary.sum).toBe(500);           // sum across ALL pages
    expect(res.body.summary.count).toBe(3);
    expect(res.body.summary.max).toBe(250);
  });

  it('filters by date range and reflects it in the summary', async () => {
    const token = await registerAndToken(app);
    await seedExpense(token, { title: 'May spend', amount: 80, categoryId: 'food_groceries', transactionDate: '2026-05-20' });
    await seedExpense(token, { title: 'June spend', amount: 120, categoryId: 'food_groceries', transactionDate: '2026-06-10' });

    const res = await request(app)
      .get('/api/expenses?startDate=2026-06-01&endDate=2026-06-30T23:59:59.999Z')
      .set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.summary.sum).toBe(120);
  });

  it('deep-searches across notes and amount', async () => {
    const token = await registerAndToken(app);
    await seedExpense(token, { title: 'Coffee', amount: 45, categoryId: 'food_dining', notes: 'meeting with client', transactionDate: '2026-06-02' });
    await seedExpense(token, { title: 'Books', amount: 999, categoryId: 'education_books', transactionDate: '2026-06-03' });

    const byNote = await request(app).get('/api/expenses?search=client').set(auth(token));
    expect(byNote.body.data).toHaveLength(1);
    expect(byNote.body.data[0].title).toBe('Coffee');

    const byAmount = await request(app).get('/api/expenses?search=999').set(auth(token));
    expect(byAmount.body.data).toHaveLength(1);
    expect(byAmount.body.data[0].title).toBe('Books');
  });

  it('sorts by amount ascending', async () => {
    const token = await registerAndToken(app);
    await seedExpense(token, { title: 'A', amount: 300, categoryId: 'other_misc', transactionDate: '2026-06-01' });
    await seedExpense(token, { title: 'B', amount: 100, categoryId: 'other_misc', transactionDate: '2026-06-02' });
    await seedExpense(token, { title: 'C', amount: 200, categoryId: 'other_misc', transactionDate: '2026-06-03' });

    const res = await request(app).get('/api/expenses?sortBy=amount&sortOrder=asc').set(auth(token));
    const amounts = res.body.data.map((e: { amount: number }) => e.amount);
    expect(amounts).toEqual([100, 200, 300]);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/expenses');
    expect(res.status).toBe(401);
  });
});

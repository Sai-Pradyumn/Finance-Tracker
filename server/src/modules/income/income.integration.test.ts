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

async function seedIncome(token: string, body: Record<string, unknown>) {
  const res = await request(app).post('/api/income').set(auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Income — CRUD + Module Completeness Standard', () => {
  it('creates, reads, updates and deletes an income', async () => {
    const token = await registerAndToken(app);

    const created = await seedIncome(token, { title: 'Salary', amount: 5000, source: 'employer', transactionDate: '2026-06-01' });
    expect(created._id).toBeDefined();
    expect(created.amount).toBe(5000);

    const byId = await request(app).get(`/api/income/${created._id}`).set(auth(token));
    expect(byId.status).toBe(200);
    expect(byId.body.data.title).toBe('Salary');

    const updated = await request(app).patch(`/api/income/${created._id}`).set(auth(token)).send({ amount: 5500 });
    expect(updated.status).toBe(200);
    expect(updated.body.data.amount).toBe(5500);

    const removed = await request(app).delete(`/api/income/${created._id}`).set(auth(token));
    expect(removed.status).toBe(204);

    const gone = await request(app).get(`/api/income/${created._id}`).set(auth(token));
    expect(gone.status).toBe(404);
  });

  it('returns a summary aggregate over the FULL filtered set, not just the page', async () => {
    const token = await registerAndToken(app);
    await seedIncome(token, { title: 'Salary', amount: 5000, source: 'employer', transactionDate: '2026-06-01' });
    await seedIncome(token, { title: 'Freelance', amount: 1200, source: 'freelance', transactionDate: '2026-06-10' });
    await seedIncome(token, { title: 'Dividend', amount: 300, source: 'investments', transactionDate: '2026-06-20' });

    const res = await request(app).get('/api/income?limit=2&page=1').set(auth(token));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.pagination.total).toBe(3);
    expect(res.body.summary.sum).toBe(6500);
    expect(res.body.summary.count).toBe(3);
    expect(res.body.summary.max).toBe(5000);
  });

  it('filters by source and reflects it in the summary', async () => {
    const token = await registerAndToken(app);
    await seedIncome(token, { title: 'Salary', amount: 5000, source: 'employer', transactionDate: '2026-06-01' });
    await seedIncome(token, { title: 'Side gig', amount: 800, source: 'freelance', transactionDate: '2026-06-05' });

    const res = await request(app).get('/api/income?source=freelance').set(auth(token));
    expect(res.body.data).toHaveLength(1);
    expect(res.body.summary.sum).toBe(800);
  });

  it('deep-searches across notes and amount', async () => {
    const token = await registerAndToken(app);
    await seedIncome(token, { title: 'Bonus', amount: 750, source: 'employer', notes: 'quarterly performance', transactionDate: '2026-06-02' });
    await seedIncome(token, { title: 'Refund', amount: 999, source: 'other', transactionDate: '2026-06-03' });

    const byNote = await request(app).get('/api/income?search=performance').set(auth(token));
    expect(byNote.body.data).toHaveLength(1);
    expect(byNote.body.data[0].title).toBe('Bonus');

    const byAmount = await request(app).get('/api/income?search=999').set(auth(token));
    expect(byAmount.body.data).toHaveLength(1);
    expect(byAmount.body.data[0].title).toBe('Refund');
  });

  it('sorts by amount ascending', async () => {
    const token = await registerAndToken(app);
    await seedIncome(token, { title: 'A', amount: 300, source: 'a', transactionDate: '2026-06-01' });
    await seedIncome(token, { title: 'B', amount: 100, source: 'b', transactionDate: '2026-06-02' });
    await seedIncome(token, { title: 'C', amount: 200, source: 'c', transactionDate: '2026-06-03' });

    const res = await request(app).get('/api/income?sortBy=amount&sortOrder=asc').set(auth(token));
    expect(res.body.data.map((e: { amount: number }) => e.amount)).toEqual([100, 200, 300]);
  });

  it('rejects invalid payloads (missing title and source)', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).post('/api/income').set(auth(token)).send({ amount: 100 });
    expect(res.status).toBe(400);
  });

  it('isolates income between users', async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await seedIncome(tokenA, { title: 'A income', amount: 500, source: 'employer', transactionDate: '2026-06-01' });

    const res = await request(app).get('/api/income').set(auth(tokenB));
    expect(res.body.data).toHaveLength(0);
    expect(res.body.summary.sum).toBe(0);
  });

  it('rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/income');
    expect(res.status).toBe(401);
  });
});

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

describe('Activity feed — server-side audit log', () => {
  it('returns an empty feed for a fresh user', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).get('/api/activity').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.pagination.total).toBe(0);
  });

  it('logs create / update / delete of an expense', async () => {
    const token = await registerAndToken(app);

    const created = await request(app).post('/api/expenses').set(auth(token)).send({
      title: 'Groceries', amount: 400, categoryId: 'food_groceries', transactionDate: '2026-06-10',
    });
    expect(created.status).toBe(201);
    const id = created.body.data._id;

    await request(app).patch(`/api/expenses/${id}`).set(auth(token)).send({ amount: 450 });
    await request(app).delete(`/api/expenses/${id}`).set(auth(token));

    const res = await request(app).get('/api/activity').set(auth(token));
    expect(res.status).toBe(200);
    const actions = res.body.data.filter((a: { entityType: string }) => a.entityType === 'expense').map((a: { action: string }) => a.action);
    expect(actions).toContain('created');
    expect(actions).toContain('updated');
    expect(actions).toContain('deleted');
    // newest first → the delete is at the top
    expect(res.body.data[0].action).toBe('deleted');
    expect(res.body.data[0].title).toBe('Groceries');
  });

  it('filters the feed by entityType', async () => {
    const token = await registerAndToken(app);
    await request(app).post('/api/expenses').set(auth(token)).send({
      title: 'Coffee', amount: 120, categoryId: 'food_dining', transactionDate: '2026-06-10',
    });
    await request(app).post('/api/income').set(auth(token)).send({
      title: 'Salary', amount: 50000, source: 'salary', transactionDate: '2026-06-01',
    });

    const res = await request(app).get('/api/activity?entityType=income').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].entityType).toBe('income');
    expect(res.body.data[0].title).toBe('Salary');
    expect(res.body.data[0].amount).toBe(50000);
  });

  it('keeps each user feed isolated', async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/expenses').set(auth(tokenA)).send({
      title: 'Private', amount: 99, categoryId: 'food_dining', transactionDate: '2026-06-10',
    });

    const b = await request(app).get('/api/activity').set(auth(tokenB));
    expect(b.body.data).toEqual([]);
  });
});

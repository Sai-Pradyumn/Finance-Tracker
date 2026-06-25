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

const sampleState = {
  annualSalary: 1200000,
  items: [
    { id: 'i1', category: 'cashback', label: 'HDFC travel cashback', amount: 850, month: '2026-04', note: '5% on travel' },
    { id: 'i2', category: 'employer_pf', label: 'April employer PF', amount: 7200, month: '2026-04' },
  ],
};

describe('Invisible Wealth module — per-user state', () => {
  it('returns empty state for a fresh user', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).get('/api/invisible').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([]);
    expect(res.body.data.annualSalary).toBe(0);
  });

  it('saves and round-trips items + salary (upsert replaces)', async () => {
    const token = await registerAndToken(app);

    const save = await request(app).post('/api/invisible').set(auth(token)).send(sampleState);
    expect(save.status).toBe(200);

    const got = await request(app).get('/api/invisible').set(auth(token));
    expect(got.body.data.items).toHaveLength(2);
    expect(got.body.data.annualSalary).toBe(1200000);
    expect(got.body.data.items[0].category).toBe('cashback');

    const resave = await request(app)
      .post('/api/invisible')
      .set(auth(token))
      .send({ annualSalary: 1500000, items: [sampleState.items[0]] });
    expect(resave.status).toBe(200);
    const after = await request(app).get('/api/invisible').set(auth(token));
    expect(after.body.data.items).toHaveLength(1);
    expect(after.body.data.annualSalary).toBe(1500000);
  });

  it('rejects an unknown category', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).post('/api/invisible').set(auth(token)).send({
      items: [{ id: 'x', category: 'bitcoin', label: 'nope', amount: 100, month: '2026-04' }],
    });
    expect(res.status).toBe(400);
  });

  it('rejects a negative amount', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).post('/api/invisible').set(auth(token)).send({
      items: [{ id: 'x', category: 'other', label: 'bad', amount: -10, month: '2026-04' }],
    });
    expect(res.status).toBe(400);
  });

  it('keeps each user state isolated', async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/invisible').set(auth(tokenA)).send(sampleState);

    const b = await request(app).get('/api/invisible').set(auth(tokenB));
    expect(b.body.data.items).toEqual([]);
    expect(b.body.data.annualSalary).toBe(0);
  });
});

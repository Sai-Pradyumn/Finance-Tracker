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
  people: [
    { id: 'p1', name: 'Alice', color: '#FF5C5C' },
    { id: 'p2', name: 'Bob', color: '#4ECDC4' },
  ],
  entries: [
    { id: 'e1', description: 'Dinner', amount: 1200, paidBy: 'p1', splitWith: ['p1', 'p2'], date: '2026-06-01', settled: false },
  ],
};

describe('Split & Settle module — per-user state', () => {
  it('returns empty state for a fresh user', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).get('/api/split').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.people).toEqual([]);
    expect(res.body.data.entries).toEqual([]);
  });

  it('saves and round-trips people + entries (upsert replaces)', async () => {
    const token = await registerAndToken(app);

    const save = await request(app).post('/api/split').set(auth(token)).send(sampleState);
    expect(save.status).toBe(200);

    const got = await request(app).get('/api/split').set(auth(token));
    expect(got.body.data.people).toHaveLength(2);
    expect(got.body.data.entries).toHaveLength(1);
    expect(got.body.data.entries[0].paidBy).toBe('p1');

    const resave = await request(app).post('/api/split').set(auth(token)).send({ people: sampleState.people, entries: [] });
    expect(resave.status).toBe(200);
    const after = await request(app).get('/api/split').set(auth(token));
    expect(after.body.data.entries).toHaveLength(0);
    expect(after.body.data.people).toHaveLength(2);
  });

  it('rejects an entry with a negative amount', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).post('/api/split').set(auth(token)).send({
      people: sampleState.people,
      entries: [{ id: 'e1', description: 'Bad', amount: -5, paidBy: 'p1', splitWith: ['p1', 'p2'], date: '2026-06-01' }],
    });
    expect(res.status).toBe(400);
  });

  it('keeps each user state isolated', async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/split').set(auth(tokenA)).send(sampleState);

    const b = await request(app).get('/api/split').set(auth(tokenB));
    expect(b.body.data.people).toEqual([]);
  });
});

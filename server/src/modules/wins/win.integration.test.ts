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

const sampleWin = {
  description: 'Negotiated internet bill',
  category: 'bill',
  originalAmount: 1200,
  finalAmount: 900,
  date: '2026-06-01',
  note: 'Called retentions',
};

describe('Wins module', () => {
  it('logs a win and lists it back, newest first', async () => {
    const token = await registerAndToken(app);

    const created = await request(app).post('/api/wins').set(auth(token)).send(sampleWin);
    expect(created.status).toBe(201);
    expect(created.body.data._id).toBeDefined();
    expect(created.body.data.originalAmount).toBe(1200);

    await request(app).post('/api/wins').set(auth(token))
      .send({ ...sampleWin, description: 'Cancelled gym', category: 'subscription', originalAmount: 2000, finalAmount: 0, date: '2026-06-10' });

    const list = await request(app).get('/api/wins').set(auth(token));
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(2);
    expect(list.body.data[0].date.startsWith('2026-06-10')).toBe(true); // newest first
  });

  it('rejects a win whose negotiated amount is not below the original', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).post('/api/wins').set(auth(token))
      .send({ ...sampleWin, originalAmount: 500, finalAmount: 500 });
    expect(res.status).toBe(400);
  });

  it('soft-deletes a win so it drops out of the list', async () => {
    const token = await registerAndToken(app);
    const created = await request(app).post('/api/wins').set(auth(token)).send(sampleWin);

    const del = await request(app).delete(`/api/wins/${created.body.data._id}`).set(auth(token));
    expect(del.status).toBe(204);

    const after = await request(app).get('/api/wins').set(auth(token));
    expect(after.body.data).toHaveLength(0);
  });

  it("does not expose another user's wins", async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/wins').set(auth(tokenA)).send(sampleWin);

    const list = await request(app).get('/api/wins').set(auth(tokenB));
    expect(list.body.data).toHaveLength(0);
  });
});

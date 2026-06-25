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
  plannedEvents: [
    { id: 'pe1', eventId: 'wedding', targetDate: '2027-12', customCost: 1500000, currentSaved: 200000, monthlyContribution: 30000, notes: 'Dec 2027' },
    { id: 'pe2', eventId: 'home', targetDate: '2029-06', customCost: 2000000, currentSaved: 0, monthlyContribution: 25000 },
  ],
};

describe('Life Event Planner module — per-user state', () => {
  it('returns empty state for a fresh user', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).get('/api/lifeevents').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.plannedEvents).toEqual([]);
  });

  it('saves and round-trips planned events (upsert replaces)', async () => {
    const token = await registerAndToken(app);

    const save = await request(app).post('/api/lifeevents').set(auth(token)).send(sampleState);
    expect(save.status).toBe(200);

    const got = await request(app).get('/api/lifeevents').set(auth(token));
    expect(got.body.data.plannedEvents).toHaveLength(2);
    expect(got.body.data.plannedEvents[0].eventId).toBe('wedding');

    const resave = await request(app)
      .post('/api/lifeevents')
      .set(auth(token))
      .send({ plannedEvents: [sampleState.plannedEvents[0]] });
    expect(resave.status).toBe(200);
    const after = await request(app).get('/api/lifeevents').set(auth(token));
    expect(after.body.data.plannedEvents).toHaveLength(1);
  });

  it('rejects a planned event with a negative cost', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).post('/api/lifeevents').set(auth(token)).send({
      plannedEvents: [{ id: 'x', eventId: 'car', targetDate: '2027-01', customCost: -5 }],
    });
    expect(res.status).toBe(400);
  });

  it('keeps each user state isolated', async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/lifeevents').set(auth(tokenA)).send(sampleState);

    const b = await request(app).get('/api/lifeevents').set(auth(tokenB));
    expect(b.body.data.plannedEvents).toEqual([]);
  });
});

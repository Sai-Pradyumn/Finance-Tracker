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

describe('Milestones module — per-user state', () => {
  it('returns an empty state for a fresh user', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).get('/api/milestones').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.milestones).toEqual([]);
    expect(res.body.data.lifeEvents).toEqual([]);
  });

  it('saves and round-trips milestones + life events (upsert replaces)', async () => {
    const token = await registerAndToken(app);

    const save = await request(app).post('/api/milestones').set(auth(token)).send({
      milestones: [
        { id: 'first10k', type: 'wealth', title: 'First ₹10,000 Saved', isAchieved: true, achievedOn: '2026-06-01T00:00:00.000Z', rarity: 'common' },
        { id: 'custom_1', type: 'custom', title: 'My goal', isAchieved: false, rarity: 'common', icon: '🎯' },
      ],
      lifeEvents: [{ id: 'ev_1', icon: '💼', title: 'New job', date: '2026-05-01', note: 'Promotion' }],
    });
    expect(save.status).toBe(200);

    const got = await request(app).get('/api/milestones').set(auth(token));
    expect(got.body.data.milestones).toHaveLength(2);
    expect(got.body.data.milestones[0].id).toBe('first10k');
    expect(got.body.data.milestones[0].isAchieved).toBe(true);
    expect(got.body.data.lifeEvents).toHaveLength(1);
    expect(got.body.data.lifeEvents[0].title).toBe('New job');

    // A second save replaces the whole state (no duplicate documents).
    const resave = await request(app).post('/api/milestones').set(auth(token)).send({
      milestones: [{ id: 'first1l', type: 'wealth', title: 'First ₹1 Lakh', isAchieved: false, rarity: 'rare' }],
      lifeEvents: [],
    });
    expect(resave.status).toBe(200);

    const after = await request(app).get('/api/milestones').set(auth(token));
    expect(after.body.data.milestones).toHaveLength(1);
    expect(after.body.data.milestones[0].id).toBe('first1l');
    expect(after.body.data.lifeEvents).toHaveLength(0);
  });

  it('keeps each user state isolated', async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/milestones').set(auth(tokenA)).send({
      milestones: [{ id: 'first10k', type: 'wealth', title: 'First ₹10,000', isAchieved: true, rarity: 'common' }],
      lifeEvents: [],
    });

    const b = await request(app).get('/api/milestones').set(auth(tokenB));
    expect(b.body.data.milestones).toEqual([]);
  });
});

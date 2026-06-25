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

describe('User-state module — generic per-user blobs', () => {
  it('returns null for an unset key and round-trips an arbitrary blob', async () => {
    const token = await registerAndToken(app);

    const empty = await request(app).get('/api/state/gamification').set(auth(token));
    expect(empty.status).toBe(200);
    expect(empty.body.data).toBeNull();

    const blob = { level: 3, xp: 620, achievements: [{ id: 'first_step', isUnlocked: true }] };
    const save = await request(app).post('/api/state/gamification').set(auth(token)).send(blob);
    expect(save.status).toBe(200);

    const got = await request(app).get('/api/state/gamification').set(auth(token));
    expect(got.body.data.level).toBe(3);
    expect(got.body.data.achievements[0].id).toBe('first_step');
  });

  it('upserts (a second save replaces the value) and isolates keys', async () => {
    const token = await registerAndToken(app);
    await request(app).post('/api/state/challenges').set(auth(token)).send({ totalXp: 100 });
    await request(app).post('/api/state/challenges').set(auth(token)).send({ totalXp: 250 });

    const challenges = await request(app).get('/api/state/challenges').set(auth(token));
    expect(challenges.body.data.totalXp).toBe(250);

    // A different key is independent.
    const gamification = await request(app).get('/api/state/gamification').set(auth(token));
    expect(gamification.body.data).toBeNull();
  });

  it('rejects an invalid key', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).get('/api/state/Not A Valid Key!').set(auth(token));
    expect(res.status).toBe(400);
  });

  it("keeps each user's blobs isolated", async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/state/challenges').set(auth(tokenA)).send({ totalXp: 999 });

    const b = await request(app).get('/api/state/challenges').set(auth(tokenB));
    expect(b.body.data).toBeNull();
  });
});

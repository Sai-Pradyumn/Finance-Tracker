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

const sampleCapsule = {
  title: 'My 2026 Predictions',
  message: 'Dear future me, stay the course.',
  predictions: { savingsTarget: 500000, topGoal: 'Emergency fund', wishToStop: 'Impulse shopping' },
  lockMonths: 6,
};

describe('Time Capsule module', () => {
  it('seals a capsule, deriving the unlock date server-side', async () => {
    const token = await registerAndToken(app);

    const res = await request(app).post('/api/capsules').set(auth(token)).send(sampleCapsule);
    expect(res.status).toBe(201);
    expect(res.body.data._id).toBeDefined();
    expect(res.body.data.unlocked).toBe(false);
    // createdAt + 6 months ≈ unlockAt; both are 'YYYY-MM-DD' strings and unlock is later
    expect(res.body.data.unlockAt > res.body.data.createdAt).toBe(true);
    expect(res.body.data.predictions.topGoal).toBe('Emergency fund');

    const list = await request(app).get('/api/capsules').set(auth(token));
    expect(list.body.data).toHaveLength(1);
  });

  it('rejects an invalid lock duration', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).post('/api/capsules').set(auth(token)).send({ ...sampleCapsule, lockMonths: 5 });
    expect(res.status).toBe(400);
  });

  it('marks a capsule unlocked and soft-deletes it', async () => {
    const token = await registerAndToken(app);
    const created = await request(app).post('/api/capsules').set(auth(token)).send(sampleCapsule);
    const id = created.body.data._id;

    const patched = await request(app).patch(`/api/capsules/${id}`).set(auth(token)).send({ unlocked: true });
    expect(patched.status).toBe(200);
    expect(patched.body.data.unlocked).toBe(true);

    const del = await request(app).delete(`/api/capsules/${id}`).set(auth(token));
    expect(del.status).toBe(204);

    const after = await request(app).get('/api/capsules').set(auth(token));
    expect(after.body.data).toHaveLength(0);
  });

  it("does not expose another user's capsules", async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/capsules').set(auth(tokenA)).send(sampleCapsule);

    const list = await request(app).get('/api/capsules').set(auth(tokenB));
    expect(list.body.data).toHaveLength(0);
  });
});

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
  annualIncome: 1200000,
  hraReceived: 240000,
  rentPaid: 180000,
  homeLoanInterest: 200000,
  regime: 'old',
  sections80C: [
    { id: 'epf', invested: 60000 },
    { id: 'ppf', invested: 90000 },
  ],
  otherSections: [{ id: '80d', invested: 25000 }],
};

describe('Tax Planning module — per-user state', () => {
  it('returns empty state for a fresh user', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).get('/api/tax').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.annualIncome).toBe(0);
    expect(res.body.data.regime).toBe('old');
    expect(res.body.data.sections80C).toEqual([]);
  });

  it('saves and round-trips the tax plan (upsert replaces)', async () => {
    const token = await registerAndToken(app);

    const save = await request(app).post('/api/tax').set(auth(token)).send(sampleState);
    expect(save.status).toBe(200);

    const got = await request(app).get('/api/tax').set(auth(token));
    expect(got.body.data.annualIncome).toBe(1200000);
    expect(got.body.data.sections80C).toHaveLength(2);
    expect(got.body.data.otherSections[0].id).toBe('80d');

    const resave = await request(app)
      .post('/api/tax')
      .set(auth(token))
      .send({ regime: 'new', sections80C: [] });
    expect(resave.status).toBe(200);
    const after = await request(app).get('/api/tax').set(auth(token));
    expect(after.body.data.regime).toBe('new');
    expect(after.body.data.sections80C).toHaveLength(0);
    // unspecified fields preserved
    expect(after.body.data.annualIncome).toBe(1200000);
  });

  it('rejects an invalid regime', async () => {
    const token = await registerAndToken(app);
    const res = await request(app).post('/api/tax').set(auth(token)).send({ regime: 'flat' });
    expect(res.status).toBe(400);
  });

  it('keeps each user state isolated', async () => {
    const tokenA = await registerAndToken(app);
    const tokenB = await registerAndToken(app);
    await request(app).post('/api/tax').set(auth(tokenA)).send(sampleState);

    const b = await request(app).get('/api/tax').set(auth(tokenB));
    expect(b.body.data.annualIncome).toBe(0);
  });
});

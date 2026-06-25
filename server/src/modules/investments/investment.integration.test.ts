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

async function createInvestment(token: string, body: Record<string, unknown>) {
  const res = await request(app).post('/api/investments').set(auth(token)).send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

describe('Investments module — list + portfolio summary', () => {
  it('lists with a full-set principal summary and filters by type', async () => {
    const token = await registerAndToken(app);
    await createInvestment(token, { type: 'fd', name: 'SBI FD', principal: 100000, rate: 7, startDate: '2026-01-01' });
    await createInvestment(token, { type: 'sip', name: 'Index SIP', principal: 50000, rate: 12, startDate: '2026-02-01', monthlyAmount: 5000, tenureMonths: 12 });

    const all = await request(app).get('/api/investments').set(auth(token));
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.summary.sum).toBe(150000);   // total invested across all pages
    expect(all.body.summary.count).toBe(2);

    const fds = await request(app).get('/api/investments?type=fd').set(auth(token));
    expect(fds.body.data).toHaveLength(1);
    expect(fds.body.summary.sum).toBe(100000);
  });

  it('computes a portfolio summary with a positive projected gain for an FD', async () => {
    const token = await registerAndToken(app);
    await createInvestment(token, { type: 'fd', name: 'HDFC FD', principal: 100000, rate: 10, startDate: '2025-01-01', maturityDate: '2026-01-01' });

    const res = await request(app).get('/api/investments/summary').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.totalInvested).toBe(100000);
    expect(res.body.data.totalMaturity).toBeGreaterThan(100000);  // 1yr @10% ≈ 110000
    expect(res.body.data.totalGain).toBeGreaterThan(0);
    expect(res.body.data.count).toBe(1);
  });

  it('soft-deletes an instrument so it drops out of the list', async () => {
    const token = await registerAndToken(app);
    const inv = await createInvestment(token, { type: 'rd', name: 'RD', principal: 12000, rate: 6, startDate: '2026-01-01', monthlyAmount: 1000, tenureMonths: 12 });

    const del = await request(app).delete(`/api/investments/${inv._id}`).set(auth(token));
    expect(del.status).toBe(204);

    const after = await request(app).get('/api/investments').set(auth(token));
    expect(after.body.data).toHaveLength(0);
    expect(after.body.summary.sum).toBe(0);
  });
});

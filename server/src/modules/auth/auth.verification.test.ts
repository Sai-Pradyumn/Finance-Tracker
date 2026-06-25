import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import crypto from 'crypto';
import request from 'supertest';
import app from '../../app';
import { setupTestDb, teardownTestDb, clearTestDb } from '../../test/mongo';
import { UserModel } from '../users/user.model';

beforeAll(setupTestDb);
afterAll(teardownTestDb);
beforeEach(clearTestDb);

const VALID = { name: 'Ada Lovelace', email: 'ada@example.com', password: 'Password123' };

async function register(body = VALID) {
  const res = await request(app).post('/api/auth/register').send(body);
  expect(res.status).toBe(201);
  return res.body.data;
}

/** Seed a known verification token on the user and return the raw token. */
async function seedToken(email: string, expires = new Date(Date.now() + 60_000)): Promise<string> {
  const raw = crypto.randomBytes(16).toString('hex');
  const hashed = crypto.createHash('sha256').update(raw).digest('hex');
  await UserModel.updateOne({ email }, { emailVerificationToken: hashed, emailVerificationExpires: expires });
  return raw;
}

describe('Email verification', () => {
  it('registers users as unverified', async () => {
    const data = await register();
    expect(data.user.isEmailVerified).toBe(false);
  });

  it('verifies the email with a valid token and is single-use', async () => {
    await register();
    const token = await seedToken(VALID.email);

    const ok = await request(app).post('/api/auth/verify-email').send({ token });
    expect(ok.status).toBe(200);

    const user = await UserModel.findOne({ email: VALID.email });
    expect(user?.isEmailVerified).toBe(true);
    expect(user?.emailVerificationToken).toBeUndefined();

    // token is cleared → second attempt fails
    const again = await request(app).post('/api/auth/verify-email').send({ token });
    expect(again.status).toBe(400);
  });

  it('rejects an invalid token', async () => {
    await register();
    const res = await request(app).post('/api/auth/verify-email').send({ token: 'not-a-real-token' });
    expect(res.status).toBe(400);
  });

  it('rejects an expired token', async () => {
    await register();
    const token = await seedToken(VALID.email, new Date(Date.now() - 60_000)); // already expired
    const res = await request(app).post('/api/auth/verify-email').send({ token });
    expect(res.status).toBe(400);
  });

  it('resend is silent (200) for any email and reissues a token for unverified users', async () => {
    await register();

    const unknown = await request(app).post('/api/auth/resend-verification').send({ email: 'nobody@example.com' });
    expect(unknown.status).toBe(200);

    const resend = await request(app).post('/api/auth/resend-verification').send({ email: VALID.email });
    expect(resend.status).toBe(200);

    const user = await UserModel.findOne({ email: VALID.email }).select('+emailVerificationToken');
    expect(user?.emailVerificationToken).toBeTruthy();
  });
});

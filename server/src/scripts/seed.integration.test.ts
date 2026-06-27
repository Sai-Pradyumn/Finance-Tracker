import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import app from '../app';
import { setupTestDb, teardownTestDb, clearTestDb } from '../test/mongo';
import { seedDatabase, DEMO_EMAIL, DEMO_PASSWORD } from './seed';
import { UserModel } from '../modules/users/user.model';
import { ExpenseModel } from '../modules/expenses/expense.model';

beforeAll(setupTestDb);
afterAll(teardownTestDb);
beforeEach(clearTestDb);

describe('Seed script + production smoke', () => {
  it('provisions the demo account with realistic data', async () => {
    const summary = await seedDatabase();

    expect(summary.email).toBe(DEMO_EMAIL);
    expect(summary.counts.income).toBeGreaterThan(0);
    expect(summary.counts.expenses).toBeGreaterThan(0);
    expect(summary.counts.budgets).toBe(5);
    expect(summary.counts.goals).toBe(3);
    expect(summary.counts.subscriptions).toBe(4);

    const user = await UserModel.findOne({ email: DEMO_EMAIL }).select('+password');
    expect(user).not.toBeNull();
    expect(user!.isEmailVerified).toBe(true);
    // password is hashed by the pre-save hook and the documented login works
    expect(await user!.comparePassword(DEMO_PASSWORD)).toBe(true);
  });

  it('is idempotent — re-running does not duplicate data', async () => {
    const first = await seedDatabase();
    const second = await seedDatabase();

    const users = await UserModel.countDocuments({ email: DEMO_EMAIL });
    expect(users).toBe(1);

    const expenses = await ExpenseModel.countDocuments({ userId: second.userId });
    expect(expenses).toBe(first.counts.expenses); // not doubled
  });

  it('reports a healthy DB on /health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('connected');
  });

  it('smoke: seed → login → read own data through the real API', async () => {
    const summary = await seedDatabase();

    const login = await request(app).post('/api/auth/login').send({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
    expect(login.status).toBe(200);
    const token = login.body.data.accessToken as string;
    expect(token).toBeTruthy();

    const expenses = await request(app).get('/api/expenses').set({ Authorization: `Bearer ${token}` });
    expect(expenses.status).toBe(200);
    // The totals bar reflects the FULL seeded set, not just the first page.
    expect(expenses.body.summary.count).toBe(summary.counts.expenses);
    expect(expenses.body.summary.sum).toBeGreaterThan(0);

    const goals = await request(app).get('/api/goals').set({ Authorization: `Bearer ${token}` });
    expect(goals.status).toBe(200);
  });
});

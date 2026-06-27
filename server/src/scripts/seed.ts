/**
 * Database seed — provisions a demo account with a few months of realistic
 * data (income, categorised expenses, current-month budgets, savings goals and
 * subscriptions) so a fresh install isn't an empty shell. Idempotent: it
 * find-or-creates the demo user and replaces that user's data on each run, so
 * it is safe to re-run and never touches other accounts.
 *
 *   npm run seed                 # against $MONGO_URI (default local Mongo)
 *
 * Exported `seedDatabase()` assumes an active Mongoose connection (used by the
 * test); the CLI block below connects/disconnects on its own.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { UserModel } from '../modules/users/user.model';
import { ExpenseModel } from '../modules/expenses/expense.model';
import { IncomeModel } from '../modules/income/income.model';
import { BudgetModel } from '../modules/budgets/budget.model';
import { GoalModel } from '../modules/goals/goal.model';
import { SubscriptionModel } from '../modules/subscriptions/subscription.model';

export const DEMO_EMAIL = 'demo@financetracker.app';
export const DEMO_PASSWORD = 'Demo1234';

export interface SeedSummary {
  userId: string;
  email: string;
  password: string;
  counts: { income: number; expenses: number; budgets: number; goals: number; subscriptions: number };
}

const now = () => new Date();

/** A date `n` days before now, normalised to midday to avoid TZ edge cases. */
function daysAgo(n: number): Date {
  const d = now();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

/** First day of the month `n` months back. */
function monthsBackFirst(n: number): Date {
  const d = now();
  d.setHours(12, 0, 0, 0);
  d.setMonth(d.getMonth() - n, 1);
  return d;
}

/** A date `n` days in the future (for upcoming subscription renewals). */
function daysAhead(n: number): Date {
  const d = now();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}

interface ExpenseSeed { daysAgo: number; title: string; amount: number; categoryId: string; paymentMethod?: string; tags?: string[] }

// A realistic ~75-day spread across everyday categories.
const EXPENSES: ExpenseSeed[] = [
  { daysAgo: 1, title: 'Morning coffee', amount: 180, categoryId: 'coffee', paymentMethod: 'upi' },
  { daysAgo: 1, title: 'Weekly groceries', amount: 2340, categoryId: 'groceries', paymentMethod: 'credit_card', tags: ['essential'] },
  { daysAgo: 2, title: 'Metro card top-up', amount: 500, categoryId: 'public_transport', paymentMethod: 'upi' },
  { daysAgo: 3, title: 'Dinner with friends', amount: 1850, categoryId: 'food_dining', paymentMethod: 'credit_card', tags: ['social'] },
  { daysAgo: 4, title: 'Pharmacy', amount: 640, categoryId: 'pharmacy', paymentMethod: 'upi' },
  { daysAgo: 5, title: 'Fuel', amount: 2200, categoryId: 'fuel', paymentMethod: 'credit_card' },
  { daysAgo: 6, title: 'Swiggy order', amount: 520, categoryId: 'food_delivery', paymentMethod: 'upi', tags: ['treat'] },
  { daysAgo: 7, title: 'Movie night', amount: 900, categoryId: 'entertainment', paymentMethod: 'debit_card', tags: ['social'] },
  { daysAgo: 8, title: 'Electricity bill', amount: 1680, categoryId: 'utilities', paymentMethod: 'bank_transfer', tags: ['essential'] },
  { daysAgo: 9, title: 'New running shoes', amount: 4499, categoryId: 'clothing', paymentMethod: 'credit_card' },
  { daysAgo: 11, title: 'Cab to airport', amount: 760, categoryId: 'cab', paymentMethod: 'upi' },
  { daysAgo: 12, title: 'Groceries', amount: 1980, categoryId: 'groceries', paymentMethod: 'credit_card', tags: ['essential'] },
  { daysAgo: 13, title: 'Coffee & pastry', amount: 420, categoryId: 'coffee', paymentMethod: 'upi' },
  { daysAgo: 15, title: 'Internet bill', amount: 1099, categoryId: 'internet', paymentMethod: 'bank_transfer', tags: ['essential'] },
  { daysAgo: 16, title: 'Lunch out', amount: 680, categoryId: 'food_dining', paymentMethod: 'upi' },
  { daysAgo: 18, title: 'Books', amount: 1240, categoryId: 'shopping', paymentMethod: 'credit_card' },
  { daysAgo: 20, title: 'Fuel', amount: 2100, categoryId: 'fuel', paymentMethod: 'credit_card' },
  { daysAgo: 22, title: 'Groceries', amount: 2560, categoryId: 'groceries', paymentMethod: 'credit_card', tags: ['essential'] },
  { daysAgo: 25, title: 'Gym day pass', amount: 350, categoryId: 'gym', paymentMethod: 'upi' },
  { daysAgo: 28, title: 'Dinner', amount: 1450, categoryId: 'food_dining', paymentMethod: 'credit_card', tags: ['social'] },
  { daysAgo: 33, title: 'Electronics — earbuds', amount: 5999, categoryId: 'electronics', paymentMethod: 'credit_card' },
  { daysAgo: 36, title: 'Groceries', amount: 2180, categoryId: 'groceries', paymentMethod: 'credit_card', tags: ['essential'] },
  { daysAgo: 40, title: 'Concert tickets', amount: 3200, categoryId: 'entertainment', paymentMethod: 'credit_card', tags: ['social'] },
  { daysAgo: 44, title: 'Fuel', amount: 2050, categoryId: 'fuel', paymentMethod: 'credit_card' },
  { daysAgo: 48, title: 'Doctor visit', amount: 800, categoryId: 'health', paymentMethod: 'upi' },
  { daysAgo: 52, title: 'Groceries', amount: 2410, categoryId: 'groceries', paymentMethod: 'credit_card', tags: ['essential'] },
  { daysAgo: 58, title: 'Weekend getaway stay', amount: 6800, categoryId: 'entertainment', paymentMethod: 'credit_card', tags: ['travel'] },
  { daysAgo: 66, title: 'Clothing', amount: 3299, categoryId: 'clothing', paymentMethod: 'credit_card' },
  { daysAgo: 72, title: 'Groceries', amount: 2090, categoryId: 'groceries', paymentMethod: 'credit_card', tags: ['essential'] },
];

// Rent recorded once per month for the last 3 months.
const RENT_AMOUNT = 24000;

export async function seedDatabase(): Promise<SeedSummary> {
  // ── Demo user (find-or-create; reset password so the documented login works)
  let user = await UserModel.findOne({ email: DEMO_EMAIL }).select('+password');
  if (!user) {
    user = new UserModel({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      name: 'Demo User',
      currency: 'INR',
      isEmailVerified: true,
      onboardingCompletedAt: new Date(),
    });
  } else {
    user.password = DEMO_PASSWORD; // re-hashed by the pre-save hook
  }
  await user.save();
  const userId = user._id;

  // ── Idempotency: clear this demo user's data only
  await Promise.all([
    ExpenseModel.deleteMany({ userId }),
    IncomeModel.deleteMany({ userId }),
    BudgetModel.deleteMany({ userId }),
    GoalModel.deleteMany({ userId }),
    SubscriptionModel.deleteMany({ userId }),
  ]);

  // ── Income: 3 monthly salaries + 2 freelance payments
  const income = [
    { userId, title: 'Monthly salary', amount: 85000, source: 'Salary', transactionDate: monthsBackFirst(0), isRecurring: true, recurringInterval: 'monthly' },
    { userId, title: 'Monthly salary', amount: 85000, source: 'Salary', transactionDate: monthsBackFirst(1), isRecurring: true, recurringInterval: 'monthly' },
    { userId, title: 'Monthly salary', amount: 85000, source: 'Salary', transactionDate: monthsBackFirst(2), isRecurring: true, recurringInterval: 'monthly' },
    { userId, title: 'Freelance project', amount: 18500, source: 'Freelance', transactionDate: daysAgo(14) },
    { userId, title: 'Freelance project', amount: 12000, source: 'Freelance', transactionDate: daysAgo(42) },
  ];
  await IncomeModel.insertMany(income);

  // ── Expenses: the spread above + monthly rent
  const expenseDocs = EXPENSES.map(e => ({
    userId,
    title: e.title,
    amount: e.amount,
    categoryId: e.categoryId,
    paymentMethod: e.paymentMethod ?? 'upi',
    transactionDate: daysAgo(e.daysAgo),
    tags: e.tags ?? [],
  }));
  for (let m = 0; m < 3; m++) {
    expenseDocs.push({
      userId,
      title: 'House rent',
      amount: RENT_AMOUNT,
      categoryId: 'rent',
      paymentMethod: 'bank_transfer',
      transactionDate: monthsBackFirst(m),
      tags: ['essential', 'fixed'],
    });
  }
  await ExpenseModel.insertMany(expenseDocs);

  // ── Budgets for the current month
  const month = now().getMonth() + 1;
  const year = now().getFullYear();
  const budgets = [
    { categoryId: 'groceries', amount: 10000 },
    { categoryId: 'food_dining', amount: 6000 },
    { categoryId: 'fuel', amount: 5000 },
    { categoryId: 'entertainment', amount: 4000 },
    { categoryId: 'shopping', amount: 6000 },
  ].map(b => ({ userId, categoryId: b.categoryId, amount: b.amount, period: 'monthly', month, year, alertThreshold: 80 }));
  await BudgetModel.insertMany(budgets);

  // ── Savings goals
  const goals = [
    { userId, title: 'Emergency Fund', targetAmount: 300000, currentAmount: 145000, deadline: daysAhead(240), icon: '🛡️', color: '#10B981' },
    { userId, title: 'Goa Trip', targetAmount: 60000, currentAmount: 22000, deadline: daysAhead(120), icon: '🏖️', color: '#0EA5E9' },
    { userId, title: 'New Laptop', targetAmount: 130000, currentAmount: 48000, deadline: daysAhead(180), icon: '💻', color: '#8B5CF6' },
  ];
  await GoalModel.insertMany(goals);

  // ── Subscriptions
  const subscriptions = [
    { userId, name: 'Netflix', amount: 649, billingCycle: 'monthly', nextBillingDate: daysAhead(12), categoryId: 'entertainment', icon: '🎬' },
    { userId, name: 'Spotify', amount: 119, billingCycle: 'monthly', nextBillingDate: daysAhead(6), categoryId: 'entertainment', icon: '🎵' },
    { userId, name: 'Amazon Prime', amount: 1499, billingCycle: 'yearly', nextBillingDate: daysAhead(200), categoryId: 'shopping', icon: '📦' },
    { userId, name: 'Gym Membership', amount: 2000, billingCycle: 'monthly', nextBillingDate: daysAhead(20), categoryId: 'gym', icon: '🏋️' },
  ];
  await SubscriptionModel.insertMany(subscriptions);

  return {
    userId: String(userId),
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    counts: {
      income: income.length,
      expenses: expenseDocs.length,
      budgets: budgets.length,
      goals: goals.length,
      subscriptions: subscriptions.length,
    },
  };
}

// ── CLI entry ────────────────────────────────────────────────────────────────
if (require.main === module) {
  const uri = process.env['MONGO_URI'] ?? 'mongodb://localhost:27017/finance_tracker';
  (async () => {
    try {
      // eslint-disable-next-line no-console
      console.log(`[seed] connecting to ${uri.replace(/\/\/[^@]*@/, '//***@')}`);
      await mongoose.connect(uri);
      const summary = await seedDatabase();
      // eslint-disable-next-line no-console
      console.log('[seed] done:', JSON.stringify(summary.counts));
      // eslint-disable-next-line no-console
      console.log(`[seed] demo login → ${summary.email} / ${summary.password}`);
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[seed] failed:', err);
      await mongoose.disconnect().catch(() => undefined);
      process.exit(1);
    }
  })();
}

import { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
  };
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
  pagination?: PaginationMeta;
  summary?: ListSummary;
}

export interface ListSummary {
  sum: number;
  count: number;
  avg: number;
  min: number;
  max: number;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface PaginationQuery {
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export type PaymentMethod = 'cash' | 'credit_card' | 'debit_card' | 'upi' | 'bank_transfer' | 'other';

export type RecurringInterval = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type IncomeSource = 'salary' | 'freelance' | 'investment' | 'rental' | 'business' | 'gift' | 'other';

export type BudgetPeriod = 'monthly' | 'yearly';

export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';

export type NotificationType = 'budget_alert' | 'goal_reached' | 'subscription_renewal' | 'overspending' | 'insight' | 'general';

export interface JwtPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

export interface DateRange {
  startDate: Date;
  endDate: Date;
}

export interface CategoryExpenseSummary {
  categoryId: string;
  categoryName: string;
  total: number;
  count: number;
  percentage: number;
}

export interface MonthlyTrend {
  month: number;
  year: number;
  total: number;
  count: number;
}

export interface DashboardAnalytics {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  remainingBudget: number;
  savingsRate: number;
  topCategories: CategoryExpenseSummary[];
  recentTransactions: RecentTransaction[];
  monthlyTrends: MonthlyTrend[];
  budgetUtilization: BudgetUtilization[];
  upcomingSubscriptions: UpcomingSubscription[];
  financialScore: number;
}

export interface RecentTransaction {
  id: string;
  title: string;
  amount: number;
  type: 'expense' | 'income';
  categoryId: string;
  transactionDate: Date;
}

export interface BudgetUtilization {
  categoryId: string;
  categoryName: string;
  budgetAmount: number;
  spentAmount: number;
  percentage: number;
  isOverBudget: boolean;
}

export interface UpcomingSubscription {
  id: string;
  name: string;
  amount: number;
  nextBillingDate: Date;
  daysUntilRenewal: number;
}

export interface SpendingTrend {
  date: string;
  amount: number;
  categoryId?: string;
}

export interface CashFlowData {
  month: string;
  income: number;
  expenses: number;
  netFlow: number;
}

export interface FinancialScore {
  score: number;
  grade: string;
  breakdown: {
    savingsRate: number;
    budgetAdherence: number;
    expenseGrowth: number;
    incomeStability: number;
  };
  recommendations: string[];
}

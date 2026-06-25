export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
  pagination?: PaginationMeta;
  summary?: ListSummary;
}

export interface ApiErrorResponse {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  pages: number;
}

/** Full-set aggregate returned alongside paginated lists (sum across all pages). */
export interface ListSummary {
  sum: number;
  count: number;
  avg: number;
  min: number;
  max: number;
}

/** Result of a standard list query: the page of items + paging + full-set summary. */
export interface ListResult<T> {
  items: T[];
  pagination: PaginationMeta;
  summary: ListSummary;
}

export interface User {
  _id: string;
  email: string;
  name: string;
  avatar?: string;
  currency: string;
  timezone: string;
  isEmailVerified: boolean;
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  // refreshToken is delivered as an httpOnly cookie, not in the JSON body.
}

export type PaymentMethod = 'cash' | 'credit_card' | 'debit_card' | 'upi' | 'bank_transfer' | 'other';
export type RecurringInterval = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type BillingCycle = 'monthly' | 'quarterly' | 'yearly';
export type NotificationType = 'budget_alert' | 'goal_reached' | 'subscription_renewal' | 'overspending' | 'insight' | 'general';
export type TransferType = 'own_account' | 'to_person' | 'from_person';

export interface Expense {
  _id: string;
  userId: string;
  title: string;
  amount: number;
  categoryId: string;
  subCategoryId?: string;
  paymentMethod: PaymentMethod;
  transactionDate: string;
  notes?: string;
  tags: string[];
  attachments?: string[];
  isRecurring: boolean;
  recurringInterval?: RecurringInterval;
  countInTotals: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Income {
  _id: string;
  userId: string;
  title: string;
  amount: number;
  source: string;
  transactionDate: string;
  notes?: string;
  isRecurring: boolean;
  recurringInterval?: RecurringInterval;
  countInTotals: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Transfer {
  _id: string;
  userId: string;
  amount: number;
  fromAccount: string;
  toAccount: string;
  transferType: TransferType;
  transactionDate: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  _id: string;
  userId: string;
  categoryId: string;
  amount: number;
  period: 'monthly' | 'yearly';
  month?: number;
  year: number;
  alertThreshold: number;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetStatus extends Budget {
  spentAmount: number;
  utilization: number;
  isOverBudget: boolean;
  remainingAmount: number;
}

export interface Goal {
  _id: string;
  userId: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string;
  icon?: string;
  color?: string;
  isCompleted: boolean;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GoalContribution {
  _id: string;
  userId: string;
  goalId: string;
  amount: number;
  note?: string;
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface Subscription {
  _id: string;
  userId: string;
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  nextBillingDate: string;
  categoryId: string;
  icon?: string;
  website?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  _id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  data: Record<string, unknown>;
  createdAt: string;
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

export interface RecentTransaction {
  id: string;
  title: string;
  amount: number;
  type: 'expense' | 'income' | 'transfer';
  categoryId: string;
  transactionDate: string;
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
  nextBillingDate: string;
  daysUntilRenewal: number;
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

export interface CashFlowData {
  month: string;
  income: number;
  expenses: number;
  netFlow: number;
}

export interface SpendingTrend {
  date: string;
  amount: number;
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

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  duration?: number;
}

export interface ConfirmDialogConfig {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDanger?: boolean;
}

// ─────────────────────────────────────────────
//  EXPENSE CATEGORIES  (57 categories)
// ─────────────────────────────────────────────
export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  group: string;
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  // Food & Dining
  { id: 'food_dining',      name: 'Food & Dining',       icon: '🍽️', color: '#F59E0B', group: 'Food & Dining' },
  { id: 'groceries',        name: 'Groceries',           icon: '🛒', color: '#D97706', group: 'Food & Dining' },
  { id: 'food_delivery',    name: 'Food Delivery',       icon: '🛵', color: '#F97316', group: 'Food & Dining' },
  { id: 'coffee',           name: 'Coffee & Snacks',     icon: '☕', color: '#92400E', group: 'Food & Dining' },
  { id: 'dining_out',       name: 'Dining Out',          icon: '🍴', color: '#B45309', group: 'Food & Dining' },
  { id: 'bar',              name: 'Bar & Nightlife',     icon: '🍸', color: '#78350F', group: 'Food & Dining' },

  // Transport
  { id: 'transport',        name: 'Transportation',      icon: '🚗', color: '#3B82F6', group: 'Transport' },
  { id: 'fuel',             name: 'Fuel & Petrol',       icon: '⛽', color: '#1D4ED8', group: 'Transport' },
  { id: 'cab',              name: 'Cab & Ride-share',    icon: '🚕', color: '#2563EB', group: 'Transport' },
  { id: 'public_transport', name: 'Metro & Bus',         icon: '🚌', color: '#1E40AF', group: 'Transport' },
  { id: 'vehicle_service',  name: 'Vehicle Service',     icon: '🔧', color: '#1D4ED8', group: 'Transport' },
  { id: 'parking',          name: 'Parking & Tolls',     icon: '🅿️', color: '#1E3A8A', group: 'Transport' },
  { id: 'flight',           name: 'Flights',             icon: '🛫', color: '#0369A1', group: 'Transport' },

  // Housing
  { id: 'rent',             name: 'Rent',                icon: '🏠', color: '#8B5CF6', group: 'Housing' },
  { id: 'utilities',        name: 'Electricity & Gas',   icon: '⚡', color: '#7C3AED', group: 'Housing' },
  { id: 'internet',         name: 'Internet & Cable',    icon: '📶', color: '#6D28D9', group: 'Housing' },
  { id: 'home_maintenance', name: 'Home Maintenance',    icon: '🛠️', color: '#5B21B6', group: 'Housing' },
  { id: 'home_loan',        name: 'Home Loan EMI',       icon: '🏦', color: '#4C1D95', group: 'Housing' },

  // Health & Wellness
  { id: 'health',           name: 'Health & Medical',    icon: '🏥', color: '#10B981', group: 'Health' },
  { id: 'pharmacy',         name: 'Pharmacy',            icon: '💊', color: '#059669', group: 'Health' },
  { id: 'gym',              name: 'Gym & Fitness',       icon: '🏋️', color: '#047857', group: 'Health' },
  { id: 'dental',           name: 'Dental Care',         icon: '🦷', color: '#065F46', group: 'Health' },
  { id: 'mental_health',    name: 'Mental Health',       icon: '🧠', color: '#0F766E', group: 'Health' },
  { id: 'health_insurance', name: 'Health Insurance',    icon: '🛡️', color: '#0D9488', group: 'Health' },

  // Shopping
  { id: 'shopping',         name: 'Shopping',            icon: '🛍️', color: '#F97316', group: 'Shopping' },
  { id: 'clothing',         name: 'Clothing & Fashion',  icon: '👗', color: '#EA580C', group: 'Shopping' },
  { id: 'electronics',      name: 'Electronics',         icon: '💻', color: '#C2410C', group: 'Shopping' },
  { id: 'appliances',       name: 'Home Appliances',     icon: '🏠', color: '#9A3412', group: 'Shopping' },
  { id: 'furniture',        name: 'Furniture & Decor',   icon: '🪑', color: '#7C2D12', group: 'Shopping' },

  // Entertainment
  { id: 'entertainment',    name: 'Entertainment',       icon: '🎬', color: '#EC4899', group: 'Entertainment' },
  { id: 'movies',           name: 'Movies & Cinema',     icon: '🎥', color: '#DB2777', group: 'Entertainment' },
  { id: 'gaming',           name: 'Gaming',              icon: '🎮', color: '#BE185D', group: 'Entertainment' },
  { id: 'streaming',        name: 'OTT & Streaming',     icon: '📺', color: '#9D174D', group: 'Entertainment' },
  { id: 'events',           name: 'Events & Shows',      icon: '🎭', color: '#831843', group: 'Entertainment' },
  { id: 'sports',           name: 'Sports & Recreation', icon: '⚽', color: '#DC2626', group: 'Entertainment' },

  // Education
  { id: 'education',        name: 'Education',           icon: '📚', color: '#6366F1', group: 'Education' },
  { id: 'courses',          name: 'Online Courses',      icon: '🎓', color: '#4F46E5', group: 'Education' },
  { id: 'books',            name: 'Books & Stationery',  icon: '📖', color: '#4338CA', group: 'Education' },
  { id: 'tuition',          name: 'Coaching & Tuition',  icon: '🏫', color: '#3730A3', group: 'Education' },

  // Travel
  { id: 'travel',           name: 'Travel & Vacation',   icon: '✈️', color: '#0EA5E9', group: 'Travel' },
  { id: 'hotels',           name: 'Hotels & Stay',       icon: '🏨', color: '#0284C7', group: 'Travel' },
  { id: 'travel_activities',name: 'Travel Activities',   icon: '🗺️', color: '#0369A1', group: 'Travel' },

  // Personal Care
  { id: 'personal_care',    name: 'Personal Care',       icon: '💆', color: '#A78BFA', group: 'Personal Care' },
  { id: 'salon',            name: 'Salon & Grooming',    icon: '✂️', color: '#7C3AED', group: 'Personal Care' },
  { id: 'skincare',         name: 'Beauty & Skincare',   icon: '💄', color: '#C084FC', group: 'Personal Care' },

  // Finance & Investments
  { id: 'investments',      name: 'Investments',         icon: '📈', color: '#059669', group: 'Finance' },
  { id: 'mutual_funds',     name: 'Mutual Funds SIP',    icon: '💰', color: '#047857', group: 'Finance' },
  { id: 'insurance',        name: 'Insurance Premium',   icon: '📋', color: '#065F46', group: 'Finance' },
  { id: 'emi',              name: 'EMI & Loans',         icon: '💳', color: '#14532D', group: 'Finance' },
  { id: 'taxes',            name: 'Taxes',               icon: '🧾', color: '#166534', group: 'Finance' },

  // Social & Giving
  { id: 'gifts',            name: 'Gifts & Presents',    icon: '🎁', color: '#E11D48', group: 'Social' },
  { id: 'charity',          name: 'Charity & Donations', icon: '❤️', color: '#BE123C', group: 'Social' },
  { id: 'festivals',        name: 'Festivals & Events',  icon: '🪔', color: '#F43F5E', group: 'Social' },
  { id: 'wedding',          name: 'Wedding & Functions', icon: '💒', color: '#FB7185', group: 'Social' },

  // Family & Subscriptions
  { id: 'kids',             name: 'Kids & Family',       icon: '👶', color: '#0891B2', group: 'Family' },
  { id: 'pets',             name: 'Pet Care',            icon: '🐾', color: '#0E7490', group: 'Family' },
  { id: 'subscriptions',    name: 'Subscriptions',       icon: '📱', color: '#F43F5E', group: 'Family' },

  // Work & Other
  { id: 'office',           name: 'Office & Work',       icon: '💼', color: '#64748B', group: 'Work' },
  { id: 'laundry',          name: 'Laundry & Cleaning',  icon: '🧺', color: '#6B7280', group: 'Work' },
  { id: 'bank_charges',     name: 'Bank Charges',        icon: '🏧', color: '#374151', group: 'Work' },
  { id: 'other',            name: 'Other',               icon: '📦', color: '#6B7280', group: 'Other' },
];

export const EXPENSE_CATEGORY_GROUPS = [
  'Food & Dining', 'Transport', 'Housing', 'Health',
  'Shopping', 'Entertainment', 'Education', 'Travel',
  'Personal Care', 'Finance', 'Social', 'Family', 'Work', 'Other',
];

// ─────────────────────────────────────────────
//  INCOME SOURCES  (15 sources)
// ─────────────────────────────────────────────
export interface IncomeSource {
  value: string;
  label: string;
  icon: string;
  color: string;
}

export const INCOME_SOURCES: IncomeSource[] = [
  { value: 'salary',      label: 'Salary',               icon: '💼', color: '#16A34A' },
  { value: 'freelance',   label: 'Freelance Work',       icon: '💻', color: '#059669' },
  { value: 'business',    label: 'Business Income',      icon: '📊', color: '#047857' },
  { value: 'investment',  label: 'Investment Returns',   icon: '📈', color: '#065F46' },
  { value: 'dividends',   label: 'Dividends & Interest', icon: '💵', color: '#16A34A' },
  { value: 'rental',      label: 'Rental Income',        icon: '🏘️', color: '#10B981' },
  { value: 'side_hustle', label: 'Side Hustle',          icon: '🎯', color: '#059669' },
  { value: 'consulting',  label: 'Consulting',           icon: '🤝', color: '#047857' },
  { value: 'commission',  label: 'Commission',           icon: '💰', color: '#16A34A' },
  { value: 'bonus',       label: 'Bonus & Incentives',   icon: '🎊', color: '#10B981' },
  { value: 'royalties',   label: 'Royalties',            icon: '📝', color: '#059669' },
  { value: 'gift',        label: 'Gift Received',        icon: '🎁', color: '#16A34A' },
  { value: 'tax_refund',  label: 'Tax Refund',           icon: '🧾', color: '#047857' },
  { value: 'cashback',    label: 'Cashback & Rewards',   icon: '🏷️', color: '#10B981' },
  { value: 'other',       label: 'Other Income',         icon: '📦', color: '#6B7280' },
];

// ─────────────────────────────────────────────
//  PAYMENT METHODS
// ─────────────────────────────────────────────
export const PAYMENT_METHODS: { value: PaymentMethod; label: string; icon: string }[] = [
  { value: 'cash',          label: 'Cash',          icon: '💵' },
  { value: 'upi',           label: 'UPI',           icon: '📲' },
  { value: 'debit_card',    label: 'Debit Card',    icon: '💳' },
  { value: 'credit_card',   label: 'Credit Card',   icon: '💳' },
  { value: 'bank_transfer', label: 'Bank Transfer', icon: '🏦' },
  { value: 'other',         label: 'Other',         icon: '💰' },
];

// ─────────────────────────────────────────────
//  TRANSFER ACCOUNT SUGGESTIONS
// ─────────────────────────────────────────────
export const ACCOUNT_SUGGESTIONS = [
  'HDFC Bank', 'SBI', 'ICICI Bank', 'Axis Bank', 'Kotak Bank',
  'PayTM Wallet', 'PhonePe', 'Google Pay', 'Amazon Pay',
  'Cash', 'Wallet', 'Credit Card', 'Fixed Deposit',
];

// ─────────────────────────────────────────────
//  HELPERS
// ─────────────────────────────────────────────
export function getCategoryById(id: string): ExpenseCategory | undefined {
  return EXPENSE_CATEGORIES.find(c => c.id === id);
}

export function getIncomeSourceByValue(value: string): IncomeSource | undefined {
  return INCOME_SOURCES.find(s => s.value === value);
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';
import { AnalyticsService } from '../analytics/services/analytics.service';
import { DashboardAnalytics, CashFlowData, FinancialScore } from '../../shared/types/index';

export interface AiInsight {
  id: string;
  type: 'alert' | 'tip' | 'achievement' | 'forecast' | 'anomaly' | 'pattern';
  priority: 'high' | 'medium' | 'low';
  title: string;
  body: string;
  icon: string;
  accentColor: string;
  metric?: { label: string; value: string; change?: string; changePositive?: boolean };
  actionLabel?: string;
  actionRoute?: string;
  /**
   * When present, the insight can drill into the expenses behind it for the
   * current month. An empty object drills into all of the month's expenses; a
   * `categoryId` narrows it to that category.
   */
  drill?: { categoryId?: string };
}

export interface SavingsOpportunity {
  title: string;
  amount: number;
  description: string;
}

export interface SpendingLeak {
  category: string;
  amount: number;
  trend: string;
}

export interface CopilotSummary {
  greeting: string;
  headline: string;
  insights: AiInsight[];
  weeklyHighlights: string[];
  savingsOpportunities: SavingsOpportunity[];
  spendingLeaks: SpendingLeak[];
  forecastMessage: string;
}

@Injectable({ providedIn: 'root' })
export class AiCopilotService {
  private readonly analytics = inject(AnalyticsService);

  generateInsights(): Observable<CopilotSummary> {
    return forkJoin({
      dashboard: this.analytics.getDashboard(),
      cashFlow: this.analytics.getCashFlow(3),
      score: this.analytics.getFinancialScore(),
    }).pipe(
      map(({ dashboard, cashFlow, score }) =>
        this.buildSummary(dashboard, cashFlow, score)
      )
    );
  }

  private fmt(amount: number): string {
    return '₹' + amount.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  private buildSummary(
    dashboard: DashboardAnalytics,
    cashFlow: CashFlowData[],
    score: FinancialScore
  ): CopilotSummary {
    const insights: AiInsight[] = [];
    const weeklyHighlights: string[] = [];
    const savingsOpportunities: SavingsOpportunity[] = [];
    const spendingLeaks: SpendingLeak[] = [];

    const {
      monthlyExpenses,
      monthlyIncome,
      savingsRate,
      topCategories,
      budgetUtilization,
      upcomingSubscriptions,
      financialScore: scoreNum,
    } = dashboard;

    // ─── SPENDING BEHAVIOR ─────────────────────────────────────────────────

    // Compare with last month from cashFlow
    const sortedCashFlow = [...cashFlow].sort(
      (a, b) => new Date(b.month).getTime() - new Date(a.month).getTime()
    );
    const currentMonthFlow = sortedCashFlow[0];
    const lastMonthFlow = sortedCashFlow[1];

    if (currentMonthFlow && lastMonthFlow && lastMonthFlow.expenses > 0) {
      const expenseChange =
        ((currentMonthFlow.expenses - lastMonthFlow.expenses) / lastMonthFlow.expenses) * 100;
      if (expenseChange > 10) {
        insights.push({
          id: 'spending-up',
          type: 'alert',
          priority: expenseChange > 25 ? 'high' : 'medium',
          title: 'Spending Up This Month',
          body: `Your expenses rose by ${expenseChange.toFixed(0)}% compared to last month. You spent ${this.fmt(currentMonthFlow.expenses)} vs ${this.fmt(lastMonthFlow.expenses)} last month.`,
          icon: '📈',
          accentColor: '#EF4444',
          drill: {},
          metric: {
            label: 'Month-over-month',
            value: `+${expenseChange.toFixed(0)}%`,
            change: `vs ${this.fmt(lastMonthFlow.expenses)}`,
            changePositive: false,
          },
          actionLabel: 'View Expenses',
          actionRoute: '/expenses',
        });
        weeklyHighlights.push(
          `Spending increased ${expenseChange.toFixed(0)}% from last month — review your recent transactions.`
        );
      } else if (expenseChange < -10) {
        const saving = Math.abs(lastMonthFlow.expenses - currentMonthFlow.expenses);
        insights.push({
          id: 'spending-down',
          type: 'achievement',
          priority: 'low',
          title: 'Great — Spending Down!',
          body: `You spent ${this.fmt(saving)} less than last month. Your discipline is paying off.`,
          icon: '🎉',
          accentColor: '#10B981',
          metric: {
            label: 'Saved vs last month',
            value: this.fmt(saving),
            changePositive: true,
          },
        });
        weeklyHighlights.push(`You saved ${this.fmt(saving)} more than last month. Keep it up!`);
      }
    }

    // Dominant spending category
    if (topCategories && topCategories.length > 0) {
      const topCat = topCategories[0];
      if (topCat.percentage > 30) {
        insights.push({
          id: 'dominant-category',
          type: 'pattern',
          priority: 'medium',
          title: 'Dominant Spending Category',
          body: `${topCat.categoryName} accounts for ${topCat.percentage.toFixed(0)}% of your monthly spend — ${this.fmt(topCat.total)}. This dominates your budget.`,
          icon: '🔍',
          accentColor: '#8B5CF6',
          drill: { categoryId: topCat.categoryId },
          metric: {
            label: topCat.categoryName,
            value: this.fmt(topCat.total),
            change: `${topCat.percentage.toFixed(0)}% of total`,
            changePositive: false,
          },
          actionLabel: 'View Category',
          actionRoute: '/expenses',
        });
        weeklyHighlights.push(
          `${topCat.categoryName} is your top expense category at ${topCat.percentage.toFixed(0)}% of total spending.`
        );
      }
    }

    // Low savings rate
    if (savingsRate < 10) {
      insights.push({
        id: 'low-savings',
        type: 'alert',
        priority: savingsRate < 5 ? 'high' : 'medium',
        title: 'Low Savings Rate',
        body: `You're saving only ${savingsRate.toFixed(1)}% of your income. Financial experts recommend saving at least 20%. Try cutting discretionary spending to boost this.`,
        icon: '⚠️',
        accentColor: '#F59E0B',
        drill: {},
        metric: {
          label: 'Current savings rate',
          value: `${savingsRate.toFixed(1)}%`,
          change: 'Target: 20%',
          changePositive: false,
        },
        actionLabel: 'Set Budgets',
        actionRoute: '/budgets',
      });
    }

    // ─── BUDGET DISCIPLINE ──────────────────────────────────────────────────

    if (budgetUtilization && budgetUtilization.length > 0) {
      const overBudget = budgetUtilization.filter(b => b.isOverBudget);
      const nearlyOver = budgetUtilization.filter(b => !b.isOverBudget && b.percentage >= 90);

      overBudget.forEach(b => {
        insights.push({
          id: `budget-exceeded-${b.categoryId}`,
          type: 'alert',
          priority: 'high',
          title: 'Budget Exceeded',
          body: `You've exceeded your ${b.categoryName} budget by ${this.fmt(b.spentAmount - b.budgetAmount)}. You've spent ${this.fmt(b.spentAmount)} against a budget of ${this.fmt(b.budgetAmount)}.`,
          icon: '🚨',
          accentColor: '#DC2626',
          drill: { categoryId: b.categoryId },
          metric: {
            label: `${b.categoryName} budget`,
            value: `${b.percentage.toFixed(0)}%`,
            change: `Over by ${this.fmt(b.spentAmount - b.budgetAmount)}`,
            changePositive: false,
          },
          actionLabel: 'Adjust Budget',
          actionRoute: '/budgets',
        });
      });

      nearlyOver.slice(0, 2).forEach(b => {
        insights.push({
          id: `budget-nearly-${b.categoryId}`,
          type: 'alert',
          priority: 'medium',
          title: 'Budget Nearly Exhausted',
          body: `Your ${b.categoryName} budget is ${b.percentage.toFixed(0)}% used. Only ${this.fmt(b.budgetAmount - b.spentAmount)} remains for the rest of the month.`,
          icon: '⚡',
          accentColor: '#F59E0B',
          drill: { categoryId: b.categoryId },
          metric: {
            label: `${b.categoryName} remaining`,
            value: this.fmt(b.budgetAmount - b.spentAmount),
            change: `${b.percentage.toFixed(0)}% used`,
            changePositive: false,
          },
          actionLabel: 'View Budgets',
          actionRoute: '/budgets',
        });
      });
    }

    // ─── SUBSCRIPTION LOAD ──────────────────────────────────────────────────

    if (upcomingSubscriptions && upcomingSubscriptions.length > 0) {
      const renewingSoon = upcomingSubscriptions.filter(s => s.daysUntilRenewal <= 7);
      const subscriptionTotal = upcomingSubscriptions.reduce((sum, s) => sum + s.amount, 0);

      if (renewingSoon.length > 0) {
        const names = renewingSoon.slice(0, 3).map(s => s.name).join(', ');
        const total = renewingSoon.reduce((s, sub) => s + sub.amount, 0);
        insights.push({
          id: 'subscriptions-due',
          type: 'tip',
          priority: renewingSoon.length >= 3 ? 'high' : 'medium',
          title: `${renewingSoon.length} Subscription${renewingSoon.length > 1 ? 's' : ''} Renewing Soon`,
          body: `${names} ${renewingSoon.length > 3 ? 'and more' : ''} will renew within 7 days — totalling ${this.fmt(total)}. Make sure you have sufficient balance.`,
          icon: '📱',
          accentColor: '#EC4899',
          metric: {
            label: 'Upcoming charges',
            value: this.fmt(total),
            change: `${renewingSoon.length} renewal${renewingSoon.length > 1 ? 's' : ''}`,
            changePositive: false,
          },
          actionLabel: 'Manage Subscriptions',
          actionRoute: '/subscriptions',
        });
        weeklyHighlights.push(
          `${renewingSoon.length} subscription${renewingSoon.length > 1 ? 's' : ''} renewing this week — ${this.fmt(total)} total.`
        );
      }

      if (monthlyIncome > 0 && (subscriptionTotal / monthlyIncome) > 0.2) {
        const pct = ((subscriptionTotal / monthlyIncome) * 100).toFixed(0);
        insights.push({
          id: 'high-subscription-load',
          type: 'tip',
          priority: 'medium',
          title: 'High Subscription Load',
          body: `Subscriptions consume ${pct}% of your monthly income (${this.fmt(subscriptionTotal)}). Consider auditing and cancelling unused ones.`,
          icon: '💸',
          accentColor: '#F97316',
          metric: {
            label: 'Monthly subscriptions',
            value: this.fmt(subscriptionTotal),
            change: `${pct}% of income`,
            changePositive: false,
          },
          actionLabel: 'Audit Subscriptions',
          actionRoute: '/subscriptions',
        });
        savingsOpportunities.push({
          title: 'Cancel Unused Subscriptions',
          amount: Math.round(subscriptionTotal * 0.25),
          description: `Review your ${upcomingSubscriptions.length} active subscriptions. Cutting 25% could save you ${this.fmt(Math.round(subscriptionTotal * 0.25))} per month.`,
        });
      }
    }

    // ─── SPENDING LEAKS ─────────────────────────────────────────────────────

    if (topCategories && topCategories.length > 0) {
      topCategories.slice(0, 3).forEach(cat => {
        let trend = 'Stable';
        if (currentMonthFlow && lastMonthFlow) {
          const ratio = currentMonthFlow.expenses / Math.max(lastMonthFlow.expenses, 1);
          trend = ratio > 1.1 ? 'Rising' : ratio < 0.9 ? 'Falling' : 'Stable';
        }
        spendingLeaks.push({
          category: cat.categoryName,
          amount: cat.total,
          trend,
        });
      });

      // Food delivery specific tip
      const foodDelivery = topCategories.find(
        c => c.categoryId === 'food_delivery' || c.categoryId === 'dining_out'
      );
      if (foodDelivery && foodDelivery.total > 0) {
        const saving = Math.round(foodDelivery.total * 0.4);
        savingsOpportunities.push({
          title: 'Reduce Food Delivery Orders',
          amount: saving,
          description: `You spent ${this.fmt(foodDelivery.total)} on ${foodDelivery.categoryName} last month. Cooking at home 3 extra days a week could save you ~${this.fmt(saving)}.`,
        });
        insights.push({
          id: 'food-delivery-spend',
          type: 'tip',
          priority: 'medium',
          title: 'Food Delivery is Eating Your Budget',
          body: `You spent ${this.fmt(foodDelivery.total)} on ${foodDelivery.categoryName} last month. That's ${foodDelivery.percentage.toFixed(0)}% of your expenses. Cooking more often could save ~${this.fmt(saving)}/month.`,
          icon: '🛵',
          accentColor: '#F97316',
          drill: { categoryId: foodDelivery.categoryId },
          metric: {
            label: foodDelivery.categoryName,
            value: this.fmt(foodDelivery.total),
            change: `${foodDelivery.percentage.toFixed(0)}% of spend`,
            changePositive: false,
          },
        });
      }
    }

    // ─── FINANCIAL SCORE ────────────────────────────────────────────────────

    if (score.score < 60) {
      savingsOpportunities.push({
        title: 'Set Up Category Budgets',
        amount: Math.round(monthlyExpenses * 0.1),
        description: `Your financial score is ${score.score}/100. Setting monthly budgets for your top 3 categories could reduce overspending by ~10%, saving ${this.fmt(Math.round(monthlyExpenses * 0.1))}.`,
      });
    }

    if (score.recommendations && score.recommendations.length > 0) {
      score.recommendations.slice(0, 3).forEach((rec, i) => {
        insights.push({
          id: `score-rec-${i}`,
          type: 'tip',
          priority: 'low',
          title: `Financial Tip #${i + 1}`,
          body: rec,
          icon: '💡',
          accentColor: '#6366F1',
          actionLabel: 'View Analytics',
          actionRoute: '/analytics',
        });
      });
    }

    // Score achievement
    if (score.score >= 80) {
      insights.push({
        id: 'score-excellent',
        type: 'achievement',
        priority: 'low',
        title: `Excellent Financial Health — Grade ${score.grade}`,
        body: `Your financial score is ${score.score}/100. You're in the top tier! Your savings rate, budget adherence, and spending patterns are all strong.`,
        icon: '🌟',
        accentColor: '#10B981',
        metric: {
          label: 'Financial Score',
          value: `${score.score}/100`,
          change: `Grade ${score.grade}`,
          changePositive: true,
        },
      });
      weeklyHighlights.push(
        `Outstanding financial health score of ${score.score}/100 — Grade ${score.grade}.`
      );
    } else if (score.score >= 60) {
      insights.push({
        id: 'score-good',
        type: 'tip',
        priority: 'low',
        title: `Financial Score: ${score.score}/100`,
        body: `You're doing well! Focus on improving budget adherence (${score.breakdown.budgetAdherence.toFixed(0)}%) and savings rate to push past 80.`,
        icon: '📊',
        accentColor: '#3B82F6',
        metric: {
          label: 'Financial Score',
          value: `${score.score}/100`,
          change: `Grade ${score.grade}`,
          changePositive: true,
        },
        actionLabel: 'View Analytics',
        actionRoute: '/analytics',
      });
    }

    // ─── FORECAST ──────────────────────────────────────────────────────────

    let forecastMessage = '';
    const daysInMonth = 30;
    const today = new Date();
    const dayOfMonth = today.getDate();
    const daysRemaining = daysInMonth - dayOfMonth;
    const dailyBurnRate = dayOfMonth > 0 ? monthlyExpenses / dayOfMonth : 0;
    const projectedTotal = dailyBurnRate * daysInMonth;

    if (monthlyIncome > 0 && projectedTotal > monthlyIncome) {
      const overrun = projectedTotal - monthlyIncome;
      forecastMessage = `At your current burn rate of ${this.fmt(Math.round(dailyBurnRate))}/day, you're projected to spend ${this.fmt(Math.round(projectedTotal))} this month — ${this.fmt(Math.round(overrun))} more than your income. You have ${daysRemaining} days left.`;
      insights.push({
        id: 'forecast-overrun',
        type: 'forecast',
        priority: 'high',
        title: 'Budget Overrun Forecasted',
        body: forecastMessage,
        icon: '🔮',
        accentColor: '#EF4444',
        drill: {},
        metric: {
          label: 'Projected monthly spend',
          value: this.fmt(Math.round(projectedTotal)),
          change: `Over budget by ${this.fmt(Math.round(overrun))}`,
          changePositive: false,
        },
        actionLabel: 'Adjust Budget',
        actionRoute: '/budgets',
      });
    } else {
      const projectedSavings = monthlyIncome - projectedTotal;
      forecastMessage = `At your current pace, you're on track to spend ${this.fmt(Math.round(projectedTotal))} this month, saving approximately ${this.fmt(Math.round(Math.max(projectedSavings, 0)))} by month-end.`;
      if (projectedSavings > 0) {
        weeklyHighlights.push(
          `You're on track to save ${this.fmt(Math.round(projectedSavings))} by end of month.`
        );
      }
    }

    // Monthly trend seasonal pattern
    const trends = dashboard.monthlyTrends;
    if (trends && trends.length >= 3) {
      const avgSpend =
        trends.slice(-3).reduce((s, t) => s + t.total, 0) / 3;
      if (monthlyExpenses > avgSpend * 1.15) {
        weeklyHighlights.push(
          `This month's spending is 15%+ above your 3-month average of ${this.fmt(Math.round(avgSpend))}.`
        );
      }
    }

    // ─── GREETING ───────────────────────────────────────────────────────────

    const hour = new Date().getHours();
    const timeGreeting =
      hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

    let headline: string;
    if (score.score >= 80) {
      headline = `Your finances are in excellent shape. Here's what I found today.`;
    } else if (score.score >= 60) {
      headline = `You're on the right track! A few things to keep an eye on.`;
    } else {
      headline = `Let's improve your financial health. I've spotted some key areas.`;
    }

    return {
      greeting: timeGreeting,
      headline,
      insights: insights.sort((a, b) => {
        const pMap = { high: 0, medium: 1, low: 2 };
        return pMap[a.priority] - pMap[b.priority];
      }),
      weeklyHighlights,
      savingsOpportunities,
      spendingLeaks,
      forecastMessage,
    };
  }
}

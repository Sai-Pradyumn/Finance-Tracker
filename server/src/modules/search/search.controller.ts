import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { escapeRegex } from '../../utils/regex.utils';
import { ExpenseModel as Expense } from '../expenses/expense.model';
import { IncomeModel as Income } from '../income/income.model';
import { GoalModel as Goal }     from '../goals/goal.model';
import { BudgetModel as Budget } from '../budgets/budget.model';

const MAX_PER_TYPE = 5;

export class SearchController {
  global = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const q = String(req.query['q'] ?? '').trim();
    const limit = Math.min(Number(req.query['limit'] ?? MAX_PER_TYPE), 10);
    const userId = req.user!.userId;

    if (!q || q.length < 2) return sendSuccess(res, { results: [], total: 0 });

    const regex = new RegExp(escapeRegex(q), 'i');
    const base = { userId, isDeleted: { $ne: true } };

    const [expenses, incomes, goals, budgets] = await Promise.all([
      Expense.find({ ...base, $or: [{ title: regex }, { notes: regex }, { tags: regex }] } as object)
        .limit(limit).sort({ transactionDate: -1 })
        .select('title amount transactionDate categoryId').lean(),
      Income.find({ ...base, $or: [{ title: regex }, { notes: regex }] } as object)
        .limit(limit).sort({ transactionDate: -1 })
        .select('title amount transactionDate source').lean(),
      Goal.find({ userId, $or: [{ name: regex }, { description: regex }] } as object)
        .limit(limit).sort({ createdAt: -1 })
        .select('name targetAmount currentAmount').lean(),
      Budget.find({ userId, $or: [{ name: regex }, { categoryId: regex }] } as object)
        .limit(limit).sort({ createdAt: -1 })
        .select('name amount spent categoryId').lean(),
    ]);

    type Rec = Record<string, unknown>;
    const results = [
      ...(expenses as Rec[]).map(e => ({ ...e, _type: 'expense', _route: `/expenses/${String(e['_id'])}/edit` })),
      ...(incomes  as Rec[]).map(i => ({ ...i, _type: 'income',  _route: `/income/${String(i['_id'])}/edit` })),
      ...(goals    as Rec[]).map(g => ({ ...g, _type: 'goal',    _route: '/goals' })),
      ...(budgets  as Rec[]).map(b => ({ ...b, _type: 'budget',  _route: '/budgets' })),
    ];

    return sendSuccess(res, { results, total: results.length, query: q });
  });
}

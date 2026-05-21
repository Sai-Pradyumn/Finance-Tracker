import { Response } from 'express';
import { Types } from 'mongoose';
import { AuthenticatedRequest } from '../../types/index';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ExpenseModel } from '../expenses/expense.model';
import { IncomeModel } from '../income/income.model';
import { BudgetModel } from '../budgets/budget.model';
import { GoalModel } from '../goals/goal.model';
import { SubscriptionModel } from '../subscriptions/subscription.model';
import { DebtModel } from '../debt/debt.model';
import { NetworthEntryModel } from '../networth/networth.model';
import { TransferModel } from '../transfers/transfer.model';
import { NoteModel } from '../notes/note.model';

const SUPPORTED_TYPES = ['expense', 'income', 'budget', 'goal', 'subscription', 'debt', 'networth', 'transfer', 'note'] as const;
type TrashType = typeof SUPPORTED_TYPES[number];

const modelMap: Record<TrashType, typeof ExpenseModel> = {
  expense: ExpenseModel as never,
  income: IncomeModel as never,
  budget: BudgetModel as never,
  goal: GoalModel as never,
  subscription: SubscriptionModel as never,
  debt: DebtModel as never,
  networth: NetworthEntryModel as never,
  transfer: TransferModel as never,
  note: NoteModel as never,
};

export class TrashController {
  listAll = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = new Types.ObjectId(req.user.userId);

    const results = await Promise.all(
      SUPPORTED_TYPES.map(async (type) => {
        const items = await modelMap[type].find({ userId, isDeleted: true }).sort({ deletedAt: -1 }).lean();
        return { type, items };
      })
    );

    const grouped = results.reduce<Record<string, unknown[]>>((acc, { type, items }) => {
      if (items.length > 0) acc[type] = items;
      return acc;
    }, {});

    const totalCount = results.reduce((sum, { items }) => sum + items.length, 0);

    sendSuccess(res, { grouped, totalCount });
  });

  restore = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { type, id } = req.params;
    const userId = new Types.ObjectId(req.user.userId);

    if (!SUPPORTED_TYPES.includes(type as TrashType)) {
      res.status(400).json({ success: false, error: { code: 'INVALID_TYPE', message: 'Invalid type' } });
      return;
    }

    const model = modelMap[type as TrashType];
    const doc = await model.findOneAndUpdate(
      { _id: id, userId, isDeleted: true },
      { $set: { isDeleted: false }, $unset: { deletedAt: '' } },
      { new: true }
    );

    if (!doc) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Item not found in trash' } });
      return;
    }

    sendSuccess(res, doc, 'Restored successfully');
  });

  permanentDelete = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { type, id } = req.params;
    const userId = new Types.ObjectId(req.user.userId);

    if (!SUPPORTED_TYPES.includes(type as TrashType)) {
      res.status(400).json({ success: false, error: { code: 'INVALID_TYPE', message: 'Invalid type' } });
      return;
    }

    const model = modelMap[type as TrashType];
    const doc = await model.findOneAndDelete({ _id: id, userId, isDeleted: true });

    if (!doc) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Item not found in trash' } });
      return;
    }

    sendSuccess(res, null, 'Permanently deleted');
  });

  emptyTrash = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const userId = new Types.ObjectId(req.user.userId);

    await Promise.all(
      SUPPORTED_TYPES.map((type) => modelMap[type].deleteMany({ userId, isDeleted: true }))
    );

    sendSuccess(res, null, 'Trash emptied');
  });
}

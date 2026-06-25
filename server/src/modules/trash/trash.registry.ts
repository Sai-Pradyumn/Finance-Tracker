import { ExpenseModel } from '../expenses/expense.model';
import { IncomeModel } from '../income/income.model';
import { BudgetModel } from '../budgets/budget.model';
import { GoalModel } from '../goals/goal.model';
import { SubscriptionModel } from '../subscriptions/subscription.model';
import { DebtModel } from '../debt/debt.model';
import { NetworthEntryModel } from '../networth/networth.model';
import { TransferModel } from '../transfers/transfer.model';
import { NoteModel } from '../notes/note.model';
import { InvestmentModel } from '../investments/investment.model';

/**
 * Single source of truth for the unified recycle bin. Every soft-deletable
 * entity (isDeleted/deletedAt) registers here once; the Trash controller drives
 * list/restore/purge entirely off this registry, so adding a new trashable
 * entity is a one-line change instead of touching three switch statements.
 */
type TrashModel = typeof ExpenseModel;

export interface TrashEntry {
  type: string;
  model: TrashModel;
  label: string;
}

export const TRASH_REGISTRY: TrashEntry[] = [
  { type: 'expense',      model: ExpenseModel,                                  label: 'Expense' },
  { type: 'income',       model: IncomeModel as unknown as TrashModel,         label: 'Income' },
  { type: 'budget',       model: BudgetModel as unknown as TrashModel,         label: 'Budget' },
  { type: 'goal',         model: GoalModel as unknown as TrashModel,           label: 'Goal' },
  { type: 'subscription', model: SubscriptionModel as unknown as TrashModel,   label: 'Subscription' },
  { type: 'debt',         model: DebtModel as unknown as TrashModel,           label: 'Debt' },
  { type: 'networth',     model: NetworthEntryModel as unknown as TrashModel,  label: 'Net Worth' },
  { type: 'transfer',     model: TransferModel as unknown as TrashModel,       label: 'Transfer' },
  { type: 'note',         model: NoteModel as unknown as TrashModel,           label: 'Sticky Note' },
  { type: 'investment',   model: InvestmentModel as unknown as TrashModel,     label: 'Investment' },
];

const REGISTRY_BY_TYPE = new Map(TRASH_REGISTRY.map(e => [e.type, e]));

export function getTrashEntry(type: string): TrashEntry | undefined {
  return REGISTRY_BY_TYPE.get(type);
}

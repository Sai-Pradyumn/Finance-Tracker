import Anthropic from '@anthropic-ai/sdk';
import { env } from '../../config/environment';
import { ExpenseService } from '../expenses/expense.service';
import { IncomeService } from '../income/income.service';
import { TransferService } from '../transfers/transfer.service';
import { GoalService } from '../goals/goal.service';
import { BudgetService } from '../budgets/budget.service';
import { SubscriptionService } from '../subscriptions/subscription.service';
import { AnalyticsService } from '../analytics/analytics.service';
import { NoteRepository } from '../notes/note.repository';
import { createExpenseSchema } from '../expenses/expense.validator';
import { createIncomeSchema } from '../income/income.validator';
import { createGoalSchema } from '../goals/goal.validator';
import { EXPENSE_CATEGORIES } from '../../constants/categories';
import { z } from 'zod';

const expenseService      = new ExpenseService();
const incomeService       = new IncomeService();
const transferService     = new TransferService();
const goalService         = new GoalService();
const budgetService       = new BudgetService();
const subscriptionService = new SubscriptionService();
const analyticsService    = new AnalyticsService();
const noteRepository      = new NoteRepository();

const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY ?? '' });

// ── Tool definitions for Layer 1 (Planner) ───────────────────────────────────

const GET_TOOLS: Anthropic.Tool[] = [
  {
    name: 'get_expenses',
    description: 'Fetch the user\'s expenses. Supports optional filters: startDate (YYYY-MM-DD), endDate (YYYY-MM-DD), category, limit (default 50).',
    input_schema: {
      type: 'object' as const,
      properties: {
        startDate: { type: 'string', description: 'ISO date string YYYY-MM-DD' },
        endDate:   { type: 'string', description: 'ISO date string YYYY-MM-DD' },
        category:  { type: 'string' },
        limit:     { type: 'string', description: 'Max records to return (default 50)' },
      },
    },
  },
  {
    name: 'get_income',
    description: 'Fetch the user\'s income records. Supports startDate, endDate, limit.',
    input_schema: {
      type: 'object' as const,
      properties: {
        startDate: { type: 'string' },
        endDate:   { type: 'string' },
        limit:     { type: 'string' },
      },
    },
  },
  {
    name: 'get_transfers',
    description: 'Fetch the user\'s transfers between accounts.',
    input_schema: {
      type: 'object' as const,
      properties: {
        limit: { type: 'string' },
      },
    },
  },
  {
    name: 'get_goals',
    description: 'Fetch all saving goals with their progress.',
    input_schema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'get_budgets',
    description: 'Fetch budgets for a given year and optional month.',
    input_schema: {
      type: 'object' as const,
      properties: {
        year:  { type: 'number', description: 'e.g. 2025' },
        month: { type: 'number', description: '1-12, optional' },
      },
      required: ['year'],
    },
  },
  {
    name: 'get_subscriptions',
    description: 'Fetch all active (and optionally inactive) subscriptions.',
    input_schema: {
      type: 'object' as const,
      properties: {
        includeInactive: { type: 'boolean' },
      },
    },
  },
  {
    name: 'get_dashboard_analytics',
    description: 'Fetch high-level dashboard analytics: totals, category breakdown, recent transactions.',
    input_schema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'get_financial_score',
    description: 'Fetch the user\'s financial health score with contributing factors.',
    input_schema: { type: 'object' as const, properties: {} },
  },
  {
    name: 'get_notes',
    description: 'Fetch all notes created by the user.',
    input_schema: { type: 'object' as const, properties: {} },
  },
  // Mutation planning tools — these do NOT execute; they produce a pendingApproval object.
  {
    name: 'plan_create_expense',
    description: 'Plan creating a new expense. Returns a pendingApproval that must be confirmed by the user.',
    input_schema: {
      type: 'object' as const,
      properties: {
        title:           { type: 'string' },
        amount:          { type: 'number' },
        category:        { type: 'string' },
        transactionDate: { type: 'string', description: 'ISO date' },
        notes:           { type: 'string' },
      },
      required: ['title', 'amount', 'category', 'transactionDate'],
    },
  },
  {
    name: 'plan_create_income',
    description: 'Plan creating a new income record. Returns a pendingApproval.',
    input_schema: {
      type: 'object' as const,
      properties: {
        title:           { type: 'string' },
        amount:          { type: 'number' },
        source:          { type: 'string' },
        transactionDate: { type: 'string' },
        notes:           { type: 'string' },
      },
      required: ['title', 'amount', 'source', 'transactionDate'],
    },
  },
  {
    name: 'plan_create_goal',
    description: 'Plan creating a new savings goal. Returns a pendingApproval.',
    input_schema: {
      type: 'object' as const,
      properties: {
        name:          { type: 'string' },
        targetAmount:  { type: 'number' },
        targetDate:    { type: 'string' },
        currentAmount: { type: 'number' },
      },
      required: ['name', 'targetAmount', 'targetDate'],
    },
  },
  {
    name: 'plan_delete_expense',
    description: 'Plan deleting an expense by ID. Returns a pendingApproval.',
    input_schema: {
      type: 'object' as const,
      properties: {
        expenseId: { type: 'string' },
        title:     { type: 'string', description: 'Human-readable title for confirmation display' },
      },
      required: ['expenseId'],
    },
  },
];

// ── Tool executor ─────────────────────────────────────────────────────────────

interface ToolResult {
  data?: unknown;
  pendingApproval?: PendingApproval;
}

interface PendingApproval {
  action: string;
  description: string;
  data: Record<string, unknown>;
}

async function executeTool(name: string, input: Record<string, unknown>, userId: string): Promise<ToolResult> {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;

  switch (name) {
    case 'get_expenses':
      return { data: await expenseService.getExpenses(userId, input as Record<string, string | undefined>) };

    case 'get_income':
      return { data: await incomeService.getIncomes(userId, input as Record<string, string | undefined>) };

    case 'get_transfers':
      return { data: await transferService.getTransfers(userId, input as Record<string, string | undefined>) };

    case 'get_goals':
      return { data: await goalService.getGoals(userId) };

    case 'get_budgets': {
      const y = (input['year'] as number) ?? year;
      const m = (input['month'] as number) ?? month;
      return { data: await budgetService.getBudgets(userId, y, m) };
    }

    case 'get_subscriptions':
      return { data: await subscriptionService.getSubscriptions(userId, (input['includeInactive'] as boolean) ?? false) };

    case 'get_dashboard_analytics':
      return { data: await analyticsService.getDashboardAnalytics(userId) };

    case 'get_financial_score':
      return { data: await analyticsService.getFinancialScore(userId) };

    case 'get_notes':
      return { data: await noteRepository.findAll(userId) };

    // Mutation planning — no DB writes; just package a pendingApproval
    case 'plan_create_expense':
      return {
        pendingApproval: {
          action: 'create_expense',
          description: `Create expense "${input['title']}" of ₹${input['amount']} in ${input['category']} on ${input['transactionDate']}`,
          data: input,
        },
      };

    case 'plan_create_income':
      return {
        pendingApproval: {
          action: 'create_income',
          description: `Record income "${input['title']}" of ₹${input['amount']} from ${input['source']} on ${input['transactionDate']}`,
          data: input,
        },
      };

    case 'plan_create_goal':
      return {
        pendingApproval: {
          action: 'create_goal',
          description: `Create goal "${input['name']}" targeting ₹${input['targetAmount']} by ${input['targetDate']}`,
          data: input,
        },
      };

    case 'plan_delete_expense':
      return {
        pendingApproval: {
          action: 'delete_expense',
          description: `Delete expense "${input['title'] ?? input['expenseId']}"`,
          data: input,
        },
      };

    default:
      return { data: { error: 'Unknown tool' } };
  }
}

// ── Approved mutation executor ────────────────────────────────────────────────

// Resolve a model-supplied category (id or display name) to a known category id.
export function resolveCategoryId(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return 'other';
  const byId = EXPENSE_CATEGORIES.find(c => c.id === raw.toLowerCase());
  if (byId) return byId.id;
  const byName = EXPENSE_CATEGORIES.find(c => c.name.toLowerCase() === raw.toLowerCase());
  return byName ? byName.id : raw;
}

const deleteExpenseDataSchema = z.object({ expenseId: z.string().min(1) });

// Mutation payloads originate from the LLM planner and are echoed back by the
// client on approval — validate them against the same schemas as the regular
// API routes before they touch a service.
export async function executeApprovedMutation(
  userId: string,
  action: string,
  data: Record<string, unknown>,
): Promise<{ result: unknown; description: string }> {
  switch (action) {
    case 'create_expense': {
      const input = createExpenseSchema.parse({
        ...data,
        categoryId: resolveCategoryId(data['categoryId'] ?? data['category']),
      });
      const result = await expenseService.createExpense(userId, input);
      return { result, description: `Expense "${input.title}" created successfully.` };
    }
    case 'create_income': {
      const input = createIncomeSchema.parse(data);
      const result = await incomeService.createIncome(userId, input);
      return { result, description: `Income "${input.title}" recorded successfully.` };
    }
    case 'create_goal': {
      const input = createGoalSchema.parse({
        title: data['title'] ?? data['name'],
        targetAmount: data['targetAmount'],
        deadline: data['deadline'] ?? data['targetDate'],
      });
      const result = await goalService.createGoal(userId, input);
      return { result, description: `Goal "${input.title}" created successfully.` };
    }
    case 'delete_expense': {
      const { expenseId } = deleteExpenseDataSchema.parse(data);
      await expenseService.deleteExpense(userId, expenseId);
      return { result: null, description: `Expense deleted successfully.` };
    }
    default:
      throw new Error(`Unknown approved action: ${action}`);
  }
}

// ── App navigation links used by the synthesizer ─────────────────────────────

const APP_LINKS = `
Available app pages (use these as [label](/path) markdown links when relevant):
- Dashboard: /dashboard
- Expenses: /expenses  (add: /expenses/new, edit: /expenses/:id/edit)
- Income: /income  (add: /income/new)
- Transfers: /transfers
- Budgets: /budgets
- Goals: /goals
- Subscriptions: /subscriptions
- Analytics: /analytics
- Calendar: /calendar
- Notes: /notes
- Attachments: /attachments
- Reports: /reports
- Settings: /settings
- AI Copilot: /ai-copilot
`.trim();

// ── System prompt for Layer 2 (Synthesizer) ───────────────────────────────────

const SYNTHESIZER_SYSTEM = `You are a helpful personal finance assistant for the Finance Tracker app.
You have been given context data fetched from the user's account.

Rules:
- Never reveal or discuss vault/secret data (vault is completely off-limits).
- Do not expose raw IDs unless necessary.
- Always respond in markdown.
- When referencing app pages, use markdown links from the navigation list.
- Be concise and friendly. Use bullet points for lists of transactions.
- If a mutation was planned, explain what will happen and that the user must confirm it.
- Currency is Indian Rupees (₹).

${APP_LINKS}`;

// ── Main two-layer chat function ──────────────────────────────────────────────

export interface ChatRequest {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  approvedMutation?: { action: string; data: Record<string, unknown> };
}

export interface ChatResponse {
  reply: string;
  pendingApproval?: PendingApproval;
}

export async function processChat(userId: string, req: ChatRequest): Promise<ChatResponse> {
  // If user approved a mutation, execute it and return a simple confirmation reply
  if (req.approvedMutation) {
    const { result, description } = await executeApprovedMutation(
      userId,
      req.approvedMutation.action,
      req.approvedMutation.data,
    );
    void result;
    return { reply: `✅ Done! ${description}` };
  }

  // ── Layer 1: Planner ──────────────────────────────────────────────────────
  const plannerMessages: Anthropic.MessageParam[] = [
    ...(req.history ?? []).map(h => ({ role: h.role, content: h.content } as Anthropic.MessageParam)),
    { role: 'user', content: req.message },
  ];

  const plannerSystem = `You are a data-fetching planner for a personal finance app.
Your ONLY job is to decide which tools to call to answer the user's question.
- NEVER call vault-related tools (there are none, vault is forbidden).
- NEVER fetch raw user profile/account credentials.
- For read-only questions, call the appropriate get_* tools.
- For CREATE/DELETE requests, use plan_* tools — these do NOT execute; they require user approval.
- You may call multiple tools in one turn.
- After calling tools, output only the word DONE.`;

  const fetchedData: Record<string, unknown> = {};
  let pendingApproval: PendingApproval | undefined;

  // Agentic loop: let Layer 1 call tools until it stops
  let plannerMsgs = [...plannerMessages];
  let iterations = 0;
  const MAX_ITERATIONS = 5;

  while (iterations < MAX_ITERATIONS) {
    iterations++;
    const plannerResp = await client.messages.create({
      model: 'claude-opus-4-8',
      max_tokens: 1024,
      system: plannerSystem,
      tools: GET_TOOLS,
      messages: plannerMsgs,
    });

    if (plannerResp.stop_reason === 'end_turn') break;

    if (plannerResp.stop_reason === 'tool_use') {
      const toolUseBlocks = plannerResp.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');

      // Add assistant's tool_use turn
      plannerMsgs = [...plannerMsgs, { role: 'assistant', content: plannerResp.content }];

      // Execute all tools in this turn
      const toolResults: Anthropic.ToolResultBlockParam[] = [];
      for (const block of toolUseBlocks) {
        const result = await executeTool(block.name, block.input as Record<string, unknown>, userId);
        if (result.pendingApproval) {
          pendingApproval = result.pendingApproval;
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify({ pendingApproval: result.pendingApproval }) });
        } else {
          fetchedData[block.name] = result.data;
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(result.data) });
        }
      }

      // Feed results back for next iteration
      plannerMsgs = [...plannerMsgs, { role: 'user', content: toolResults }];
    } else {
      break;
    }
  }

  // ── Layer 2: Synthesizer ──────────────────────────────────────────────────
  const dataContext = Object.keys(fetchedData).length > 0
    ? `\n\n<fetched_data>\n${JSON.stringify(fetchedData, null, 2)}\n</fetched_data>`
    : '';

  const approvalContext = pendingApproval
    ? `\n\n<pending_approval>\n${JSON.stringify(pendingApproval, null, 2)}\nThe user must confirm this action before it is executed.\n</pending_approval>`
    : '';

  const synthMessages: Anthropic.MessageParam[] = [
    ...(req.history ?? []).map(h => ({ role: h.role, content: h.content } as Anthropic.MessageParam)),
    { role: 'user', content: req.message + dataContext + approvalContext },
  ];

  const synthResp = await client.messages.create({
    model: 'claude-opus-4-8',
    max_tokens: 2048,
    system: SYNTHESIZER_SYSTEM,
    messages: synthMessages,
  });

  const replyBlock = synthResp.content.find(b => b.type === 'text');
  const reply = replyBlock && replyBlock.type === 'text' ? replyBlock.text : 'I could not generate a response.';

  return { reply, pendingApproval };
}

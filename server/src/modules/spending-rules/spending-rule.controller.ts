import { Response } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../../types/index';
import { SpendingRuleRepository } from './spending-rule.repository';
import { sendSuccess, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { HTTP_STATUS, ERROR_CODES } from '../../constants/index';

const repo = new SpendingRuleRepository();

const ruleSchema = z.object({
  name:       z.string().min(1).max(80).trim(),
  pattern:    z.string().min(1).max(200).trim(),
  matchField: z.enum(['title', 'notes', 'both']).default('title'),
  isRegex:    z.boolean().default(false),
  action: z.object({
    categoryId: z.string().optional(),
    tags:       z.array(z.string()).default([]),
  }),
  priority: z.number().int().min(0).max(100).default(0),
  isActive: z.boolean().default(true),
});

export class SpendingRuleController {
  list = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const rules = await repo.findAll(req.user.userId);
    return sendSuccess(res, rules);
  });

  create = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const parsed = ruleSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, ERROR_CODES.VALIDATION_ERROR, parsed.error.errors[0]?.message ?? 'Validation error', HTTP_STATUS.BAD_REQUEST);
    }
    const rule = await repo.create({ ...parsed.data, userId: req.user.userId as never });
    return sendSuccess(res, rule, 'Rule created', HTTP_STATUS.CREATED);
  });

  update = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = req.params['id']!;
    const parsed = ruleSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, ERROR_CODES.VALIDATION_ERROR, parsed.error.errors[0]?.message ?? 'Validation error', HTTP_STATUS.BAD_REQUEST);
    }
    const rule = await repo.update(id, req.user.userId, parsed.data as never);
    if (!rule) return sendError(res, ERROR_CODES.NOT_FOUND, 'Rule not found', HTTP_STATUS.NOT_FOUND);
    return sendSuccess(res, rule);
  });

  remove = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const id = req.params['id']!;
    const existing = await repo.findById(id, req.user.userId);
    if (!existing) return sendError(res, ERROR_CODES.NOT_FOUND, 'Rule not found', HTTP_STATUS.NOT_FOUND);
    await repo.delete(id, req.user.userId);
    return sendSuccess(res, null, 'Rule deleted');
  });

  test = asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
    const { text } = req.query as { text: string };
    if (!text) return sendError(res, ERROR_CODES.VALIDATION_ERROR, 'text query param required', HTTP_STATUS.BAD_REQUEST);
    const rules = await repo.getActive(req.user.userId);
    const matched = [];
    for (const rule of rules) {
      try {
        const haystack = text.toLowerCase();
        const matches = rule.isRegex
          ? new RegExp(rule.pattern, 'i').test(text)
          : haystack.includes(rule.pattern.toLowerCase());
        if (matches) matched.push(rule);
      } catch { /* invalid regex — skip */ }
    }
    return sendSuccess(res, { matched, text });
  });
}

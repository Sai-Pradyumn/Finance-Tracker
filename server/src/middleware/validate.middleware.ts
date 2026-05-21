import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { sendError } from '../utils/api-response';
import { ERROR_CODES, HTTP_STATUS } from '../constants/index';

export function validateBody(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Validation failed', HTTP_STATUS.BAD_REQUEST, result.error.errors);
      return;
    }
    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Invalid query parameters', HTTP_STATUS.BAD_REQUEST, result.error.errors);
      return;
    }
    next();
  };
}

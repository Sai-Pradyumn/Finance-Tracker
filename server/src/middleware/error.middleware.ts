import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { sendError } from '../utils/api-response';
import { ERROR_CODES, HTTP_STATUS } from '../constants/index';
import { logger } from '../config/logger';

export function errorMiddleware(
  error: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  logger.error(`${req.method} ${req.path} - ${error.message}`, { stack: error.stack });

  if (error instanceof ZodError) {
    sendError(
      res,
      ERROR_CODES.VALIDATION_ERROR,
      'Validation failed',
      HTTP_STATUS.BAD_REQUEST,
      error.errors
    );
    return;
  }

  if (error.name === 'MongoServerError' && (error as { code?: number }).code === 11000) {
    sendError(res, ERROR_CODES.CONFLICT, 'Resource already exists', HTTP_STATUS.CONFLICT);
    return;
  }

  if (error.name === 'CastError') {
    sendError(res, ERROR_CODES.NOT_FOUND, 'Resource not found', HTTP_STATUS.NOT_FOUND);
    return;
  }

  sendError(
    res,
    ERROR_CODES.INTERNAL_ERROR,
    'An internal server error occurred',
    HTTP_STATUS.INTERNAL_SERVER_ERROR
  );
}

export function notFoundMiddleware(req: Request, res: Response): void {
  sendError(res, ERROR_CODES.NOT_FOUND, `Route ${req.method} ${req.path} not found`, HTTP_STATUS.NOT_FOUND);
}

import { Response } from 'express';
import { ApiSuccessResponse, ApiErrorResponse, PaginationMeta, ListSummary } from '../types/index';

export function sendSuccess<T>(
  res: Response,
  data: T,
  message?: string,
  statusCode = 200,
  pagination?: PaginationMeta,
  summary?: ListSummary
): void {
  const response: ApiSuccessResponse<T> = {
    success: true,
    data,
    ...(message && { message }),
    ...(pagination && { pagination }),
    ...(summary && { summary }),
  };
  res.status(statusCode).json(response);
}

/**
 * Convenience for the Module Completeness Standard: a paginated list plus its
 * full-set summary aggregate, in one consistent envelope.
 */
export function sendList<T>(
  res: Response,
  data: T[],
  pagination: PaginationMeta,
  summary: ListSummary
): void {
  sendSuccess(res, data, undefined, 200, pagination, summary);
}

export function sendError(
  res: Response,
  code: string,
  message: string,
  statusCode = 500,
  details?: unknown
): void {
  const response: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
      ...(details !== undefined && { details }),
    },
  };
  res.status(statusCode).json(response);
}

export function sendCreated<T>(res: Response, data: T, message?: string): void {
  sendSuccess(res, data, message, 201);
}

export function sendNoContent(res: Response): void {
  res.status(204).send();
}

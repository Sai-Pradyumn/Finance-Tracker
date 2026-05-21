import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../types/index';
import { verifyAccessToken } from '../utils/jwt.utils';
import { sendError } from '../utils/api-response';
import { ERROR_CODES, HTTP_STATUS } from '../constants/index';

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    sendError(res, ERROR_CODES.UNAUTHORIZED, 'Authentication token required', HTTP_STATUS.UNAUTHORIZED);
    return;
  }

  const token = authHeader.substring(7);
  try {
    const payload = verifyAccessToken(token);
    req.user = { userId: payload.userId, email: payload.email };
    next();
  } catch (error) {
    const isExpired = error instanceof Error && error.name === 'TokenExpiredError';
    sendError(
      res,
      isExpired ? ERROR_CODES.TOKEN_EXPIRED : ERROR_CODES.INVALID_TOKEN,
      isExpired ? 'Token has expired' : 'Invalid authentication token',
      HTTP_STATUS.UNAUTHORIZED
    );
  }
}

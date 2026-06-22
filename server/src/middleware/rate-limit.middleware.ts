import rateLimit from 'express-rate-limit';
import { sendError } from '../utils/api-response';
import { ERROR_CODES, HTTP_STATUS } from '../constants/index';

export const globalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(res, ERROR_CODES.RATE_LIMIT_EXCEEDED, 'Too many requests', HTTP_STATUS.TOO_MANY_REQUESTS);
  },
});

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(res, ERROR_CODES.RATE_LIMIT_EXCEEDED, 'Too many authentication attempts', HTTP_STATUS.TOO_MANY_REQUESTS);
  },
});

// Token refresh happens automatically from the client, so it gets a higher
// ceiling than interactive auth attempts.
export const refreshRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(res, ERROR_CODES.RATE_LIMIT_EXCEEDED, 'Too many token refresh attempts', HTTP_STATUS.TOO_MANY_REQUESTS);
  },
});

// AI chat calls a paid external API — keep this tight to bound cost abuse.
export const aiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(res, ERROR_CODES.RATE_LIMIT_EXCEEDED, 'Too many AI requests, please slow down', HTTP_STATUS.TOO_MANY_REQUESTS);
  },
});

import { describe, it, expect, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { authMiddleware } from './auth.middleware';
import { generateAccessToken, verifyAccessToken } from '../utils/jwt.utils';

function mockRes() {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res as Response);
  res.json = vi.fn().mockReturnValue(res as Response);
  return res as Response;
}

describe('jwt access token', () => {
  it('round-trips a payload', () => {
    const token = generateAccessToken({ userId: 'u1', email: 'a@b.com' });
    const payload = verifyAccessToken(token);
    expect(payload.userId).toBe('u1');
    expect(payload.email).toBe('a@b.com');
  });

  it('rejects a tampered token', () => {
    const token = generateAccessToken({ userId: 'u1', email: 'a@b.com' });
    expect(() => verifyAccessToken(token + 'tampered')).toThrow();
  });
});

describe('authMiddleware', () => {
  it('rejects a request with no Authorization header', () => {
    const req = { headers: {} } as Request;
    const res = mockRes();
    const next = vi.fn() as unknown as NextFunction;

    authMiddleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('rejects an invalid bearer token', () => {
    const req = { headers: { authorization: 'Bearer not.a.jwt' } } as Request;
    const res = mockRes();
    const next = vi.fn() as unknown as NextFunction;

    authMiddleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it('attaches req.user and calls next for a valid token', () => {
    const token = generateAccessToken({ userId: 'u42', email: 'user@example.com' });
    const req = { headers: { authorization: `Bearer ${token}` } } as Request;
    const res = mockRes();
    const next = vi.fn() as unknown as NextFunction;

    authMiddleware(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect((req as Request & { user?: { userId: string } }).user?.userId).toBe('u42');
  });
});

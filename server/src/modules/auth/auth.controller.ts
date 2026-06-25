import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { AuthService } from './auth.service';
import { UserRepository } from '../users/user.repository';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';
import { env } from '../../config/environment';

const authService = new AuthService();
const userRepository = new UserRepository();

const REFRESH_COOKIE = 'refreshToken';
const isProd = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';

// The long-lived refresh token is stored in an httpOnly cookie so it is never
// reachable from JavaScript (removes the XSS token-theft surface). It is scoped
// to /api/auth so it is only ever sent to the refresh/logout endpoints.
// Cross-site delivery (separately hosted SPA -> API) requires SameSite=None;Secure.
function refreshCookieOptions() {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: (isProd ? 'none' : 'lax') as 'none' | 'lax',
    path: '/api/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days, matching JWT_REFRESH_EXPIRES_IN
  };
}

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE, token, refreshCookieOptions());
}

function clearRefreshCookie(res: Response): void {
  const { maxAge: _maxAge, ...opts } = refreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE, opts);
}

export class AuthController {
  register = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { user, accessToken, refreshToken } = await authService.register(req.body);
    setRefreshCookie(res, refreshToken);
    sendCreated(res, {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        currency: user.currency,
        timezone: user.timezone,
        isEmailVerified: user.isEmailVerified,
      },
      accessToken,
    }, 'Registration successful');
  });

  login = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { user, accessToken, refreshToken } = await authService.login(req.body);
      setRefreshCookie(res, refreshToken);
      sendSuccess(res, {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          currency: user.currency,
          timezone: user.timezone,
          isEmailVerified: user.isEmailVerified,
          avatar: user.avatar,
        },
        accessToken,
      }, 'Login successful');
    } catch (error) {
      if (error instanceof Error && error.name === 'AuthenticationError') {
        sendError(res, ERROR_CODES.UNAUTHORIZED, error.message, HTTP_STATUS.UNAUTHORIZED);
        return;
      }
      throw error;
    }
  });

  logout = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    await authService.logout(req.user.userId);
    clearRefreshCookie(res);
    sendNoContent(res);
  });

  refreshToken = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    // Prefer the httpOnly cookie; fall back to the body for older clients.
    const cookies = (req as AuthenticatedRequest & { cookies?: Record<string, string> }).cookies;
    const refreshToken = cookies?.[REFRESH_COOKIE] ?? (req.body as { refreshToken?: string }).refreshToken;
    if (!refreshToken) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Refresh token is required', HTTP_STATUS.BAD_REQUEST);
      return;
    }
    try {
      const tokens = await authService.refreshTokens(refreshToken);
      setRefreshCookie(res, tokens.refreshToken);
      // Only the new short-lived access token goes back in the body.
      sendSuccess(res, { accessToken: tokens.accessToken }, 'Tokens refreshed successfully');
    } catch (error) {
      clearRefreshCookie(res);
      if (error instanceof Error && error.name === 'AuthenticationError') {
        sendError(res, ERROR_CODES.INVALID_TOKEN, error.message, HTTP_STATUS.UNAUTHORIZED);
        return;
      }
      throw error;
    }
  });

  forgotPassword = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { email } = req.body as { email: string };
    await authService.forgotPassword(email);
    sendSuccess(res, null, 'If an account with that email exists, a password reset link has been sent');
  });

  resetPassword = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { token, password } = req.body as { token: string; password: string };
    try {
      await authService.resetPassword(token, password);
      sendSuccess(res, null, 'Password reset successfully');
    } catch (error) {
      if (error instanceof Error && error.name === 'ValidationError') {
        sendError(res, ERROR_CODES.VALIDATION_ERROR, error.message, HTTP_STATUS.BAD_REQUEST);
        return;
      }
      throw error;
    }
  });

  verifyEmail = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { token } = req.body as { token: string };
    try {
      await authService.verifyEmail(token);
      sendSuccess(res, null, 'Email verified successfully');
    } catch (error) {
      if (error instanceof Error && error.name === 'ValidationError') {
        sendError(res, ERROR_CODES.VALIDATION_ERROR, error.message, HTTP_STATUS.BAD_REQUEST);
        return;
      }
      throw error;
    }
  });

  resendVerification = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { email } = req.body as { email: string };
    await authService.resendVerification(email);
    sendSuccess(res, null, 'If your account needs verification, a new link has been sent');
  });

  getMe = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = await userRepository.findById(req.user.userId);
    if (!user) {
      sendError(res, ERROR_CODES.NOT_FOUND, 'User not found', HTTP_STATUS.NOT_FOUND);
      return;
    }
    sendSuccess(res, {
      id: user._id,
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      currency: user.currency,
      timezone: user.timezone,
      isEmailVerified: user.isEmailVerified,
      createdAt: user.createdAt,
    });
  });
}

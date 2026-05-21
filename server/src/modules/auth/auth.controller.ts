import { Response } from 'express';
import { AuthenticatedRequest } from '../../types/index';
import { AuthService } from './auth.service';
import { UserRepository } from '../users/user.repository';
import { sendSuccess, sendCreated, sendError, sendNoContent } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';

const authService = new AuthService();
const userRepository = new UserRepository();

export class AuthController {
  register = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { user, accessToken, refreshToken } = await authService.register(req.body);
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
      refreshToken,
    }, 'Registration successful');
  });

  login = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { user, accessToken, refreshToken } = await authService.login(req.body);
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
        refreshToken,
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
    sendNoContent(res);
  });

  refreshToken = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { refreshToken } = req.body as { refreshToken?: string };
    if (!refreshToken) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Refresh token is required', HTTP_STATUS.BAD_REQUEST);
      return;
    }
    try {
      const tokens = await authService.refreshTokens(refreshToken);
      sendSuccess(res, tokens, 'Tokens refreshed successfully');
    } catch (error) {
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

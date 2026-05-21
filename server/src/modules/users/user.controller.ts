import { Response } from 'express';
import path from 'path';
import fs from 'fs';
import { AuthenticatedRequest } from '../../types/index';
import { UserRepository } from './user.repository';
import { sendSuccess, sendError } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import { ERROR_CODES, HTTP_STATUS } from '../../constants/index';
import { z } from 'zod';

const userRepository = new UserRepository();

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  avatar: z.string().url().optional().nullable(),
  currency: z.string().min(1).max(10).optional(),
  timezone: z.string().min(1).optional(),
});

export class UserController {
  getProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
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
      updatedAt: user.updatedAt,
    });
  });

  updateProfile = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const result = updateProfileSchema.safeParse(req.body);
    if (!result.success) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Validation failed', HTTP_STATUS.BAD_REQUEST, result.error.errors);
      return;
    }

    const user = await userRepository.update(req.user.userId, result.data);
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
      updatedAt: user.updatedAt,
    }, 'Profile updated successfully');
  });

  changePassword = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const { currentPassword, newPassword } = req.body as { currentPassword?: string; newPassword?: string };

    if (!currentPassword || !newPassword) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'currentPassword and newPassword are required', HTTP_STATUS.BAD_REQUEST);
      return;
    }

    if (newPassword.length < 8) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'New password must be at least 8 characters', HTTP_STATUS.BAD_REQUEST);
      return;
    }

    const user = await userRepository.findByEmail(req.user.email);
    if (!user) {
      sendError(res, ERROR_CODES.NOT_FOUND, 'User not found', HTTP_STATUS.NOT_FOUND);
      return;
    }

    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      sendError(res, ERROR_CODES.UNAUTHORIZED, 'Current password is incorrect', HTTP_STATUS.UNAUTHORIZED);
      return;
    }

    user.password = newPassword;
    await user.save();

    sendSuccess(res, null, 'Password changed successfully');
  });

  uploadAvatar = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const file = (req as unknown as { file?: Express.Multer.File }).file;
    if (!file) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'No file uploaded', HTTP_STATUS.BAD_REQUEST);
      return;
    }

    const user = await userRepository.findById(req.user.userId);
    if (!user) {
      sendError(res, ERROR_CODES.NOT_FOUND, 'User not found', HTTP_STATUS.NOT_FOUND);
      return;
    }

    // Delete old avatar file if it was a local upload
    if (user.avatar && user.avatar.startsWith('/uploads/')) {
      const oldPath = path.join(process.cwd(), user.avatar);
      fs.unlink(oldPath, () => { /* ignore error if file doesn't exist */ });
    }

    const avatarUrl = `/uploads/avatars/${file.filename}`;
    const updated = await userRepository.update(req.user.userId, { avatar: avatarUrl });
    if (!updated) {
      sendError(res, ERROR_CODES.NOT_FOUND, 'User not found', HTTP_STATUS.NOT_FOUND);
      return;
    }

    sendSuccess(res, { avatarUrl }, 'Avatar updated successfully');
  });

  deleteAvatar = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const user = await userRepository.findById(req.user.userId);
    if (!user) {
      sendError(res, ERROR_CODES.NOT_FOUND, 'User not found', HTTP_STATUS.NOT_FOUND);
      return;
    }

    if (user.avatar && user.avatar.startsWith('/uploads/')) {
      const filePath = path.join(process.cwd(), user.avatar);
      fs.unlink(filePath, () => { /* ignore */ });
    }

    await userRepository.update(req.user.userId, { avatar: null });
    sendSuccess(res, null, 'Avatar removed');
  });
}

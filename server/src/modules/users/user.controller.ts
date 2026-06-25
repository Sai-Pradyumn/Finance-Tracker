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

// Avatar accepts: built-in avatar ids, server-uploaded paths, or https URLs.
// The strict /uploads/avatars/<name> shape (no slashes or dots in <name> beyond
// the extension) also protects the unlink path below from traversal.
const avatarValueSchema = z.string().max(300).refine(
  v =>
    v === '' ||
    /^builtin:[a-z0-9_]+$/i.test(v) ||
    /^\/uploads\/avatars\/[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?$/.test(v) ||
    /^https:\/\/.+/i.test(v),
  'Invalid avatar value'
);

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).trim().optional(),
  avatar: avatarValueSchema.optional().nullable(),
  currency: z.string().min(1).max(10).optional(),
  timezone: z.string().min(1).optional(),
  onboardingCompletedAt: z.coerce.date().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .regex(/[A-Z]/, 'New password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'New password must contain at least one number'),
});

// Only delete files that resolve inside uploads/avatars — guards against a
// crafted avatar value being used to unlink arbitrary files.
function safeUnlinkAvatar(avatar: string): void {
  if (!avatar.startsWith('/uploads/avatars/')) return;
  const avatarsDir = path.join(process.cwd(), 'uploads', 'avatars');
  const resolved = path.resolve(process.cwd(), '.' + avatar);
  if (resolved.startsWith(avatarsDir + path.sep)) {
    fs.unlink(resolved, () => { /* file may already be gone */ });
  }
}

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
      onboardingCompletedAt: user.onboardingCompletedAt ?? null,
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
      onboardingCompletedAt: user.onboardingCompletedAt ?? null,
      updatedAt: user.updatedAt,
    }, 'Profile updated successfully');
  });

  changePassword = asyncHandler(async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, ERROR_CODES.VALIDATION_ERROR, 'Validation failed', HTTP_STATUS.BAD_REQUEST, parsed.error.errors);
      return;
    }
    const { currentPassword, newPassword } = parsed.data;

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
    // Invalidate the stored refresh token so other sessions can't silently
    // keep renewing access after a password change.
    user.refreshToken = undefined;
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
    if (user.avatar) safeUnlinkAvatar(user.avatar);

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

    if (user.avatar) safeUnlinkAvatar(user.avatar);

    await userRepository.update(req.user.userId, { avatar: null });
    sendSuccess(res, null, 'Avatar removed');
  });
}

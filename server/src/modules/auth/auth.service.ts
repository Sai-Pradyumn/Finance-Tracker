import crypto from 'crypto';
import { UserRepository } from '../users/user.repository';
import { IUser } from '../users/user.model';
import { generateTokenPair, verifyRefreshToken } from '../../utils/jwt.utils';
import { RegisterInput, LoginInput } from './auth.validator';
import { logger } from '../../config/logger';
import { env } from '../../config/environment';
import { sendPasswordResetEmail, isEmailEnabled } from '../../utils/mailer.utils';

const userRepository = new UserRepository();

export class AuthService {
  async register(data: RegisterInput): Promise<{ user: IUser; accessToken: string; refreshToken: string }> {
    const existingUser = await userRepository.findByEmail(data.email);
    if (existingUser) {
      const error = new Error('Email already in use');
      error.name = 'ConflictError';
      throw error;
    }

    const user = await userRepository.create({
      name: data.name,
      email: data.email,
      password: data.password,
    });

    const userId = String(user._id);
    const { accessToken, refreshToken } = generateTokenPair({
      userId,
      email: user.email,
    });

    await userRepository.update(userId, { refreshToken });

    return { user, accessToken, refreshToken };
  }

  async login(data: LoginInput): Promise<{ user: IUser; accessToken: string; refreshToken: string }> {
    const user = await userRepository.findByEmail(data.email);
    if (!user) {
      const error = new Error('Invalid email or password');
      error.name = 'AuthenticationError';
      throw error;
    }

    const isPasswordValid = await user.comparePassword(data.password);
    if (!isPasswordValid) {
      const error = new Error('Invalid email or password');
      error.name = 'AuthenticationError';
      throw error;
    }

    const userId = String(user._id);
    const { accessToken, refreshToken } = generateTokenPair({
      userId,
      email: user.email,
    });

    await userRepository.update(userId, { refreshToken });

    return { user, accessToken, refreshToken };
  }

  async logout(userId: string): Promise<void> {
    await userRepository.update(userId, { $unset: { refreshToken: 1 } });
  }

  async refreshTokens(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    let payload: { userId: string; email: string };
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      const error = new Error('Invalid refresh token');
      error.name = 'AuthenticationError';
      throw error;
    }

    const user = await userRepository.findByEmail(payload.email);
    if (!user || user.refreshToken !== refreshToken) {
      const error = new Error('Invalid refresh token');
      error.name = 'AuthenticationError';
      throw error;
    }

    const userId = String(user._id);
    const tokens = generateTokenPair({
      userId,
      email: user.email,
    });

    await userRepository.update(userId, { refreshToken: tokens.refreshToken });

    return tokens;
  }

  async forgotPassword(email: string): Promise<void> {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      // Silently return for security
      return;
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await userRepository.update(String(user._id), {
      passwordResetToken: hashedToken,
      passwordResetExpires: expires,
    });

    // Build the reset link against the first configured client origin.
    const clientOrigin = env.CLIENT_URL.split(',').map(s => s.trim()).filter(Boolean)[0]
      ?? 'http://localhost:4200';
    const resetUrl = `${clientOrigin}/auth/reset-password?token=${resetToken}`;

    if (isEmailEnabled()) {
      await sendPasswordResetEmail(user.email, resetUrl);
      logger.info(`Password reset email dispatched for ${email}`);
    } else if (env.NODE_ENV !== 'production') {
      // Dev fallback when SMTP isn't configured — never log the token in prod.
      logger.info(`[dev only] Password reset link for ${email}: ${resetUrl}`);
    } else {
      logger.warn(`Password reset requested for ${email} but email delivery is not configured`);
    }
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await userRepository.findByPasswordResetToken(hashedToken);

    if (!user) {
      const error = new Error('Invalid or expired password reset token');
      error.name = 'ValidationError';
      throw error;
    }

    user.password = newPassword;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshToken = undefined;
    await user.save();
  }
}

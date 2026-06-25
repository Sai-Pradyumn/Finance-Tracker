import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { authRateLimit, refreshRateLimit } from '../../middleware/rate-limit.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  resendVerificationSchema,
} from './auth.validator';

const router = Router();
const authController = new AuthController();

router.post('/register', authRateLimit, validateBody(registerSchema), authController.register);
router.post('/login', authRateLimit, validateBody(loginSchema), authController.login);
router.post('/logout', authMiddleware, authController.logout);
router.post('/refresh', refreshRateLimit, authController.refreshToken);
router.post('/forgot-password', authRateLimit, validateBody(forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', authRateLimit, validateBody(resetPasswordSchema), authController.resetPassword);
router.post('/verify-email', authRateLimit, validateBody(verifyEmailSchema), authController.verifyEmail);
router.post('/resend-verification', authRateLimit, validateBody(resendVerificationSchema), authController.resendVerification);
router.get('/me', authMiddleware, authController.getMe);

export default router;

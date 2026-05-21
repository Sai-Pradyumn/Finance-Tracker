import { Router, Request, Response, NextFunction } from 'express';
import { UserController } from './user.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { uploadAvatar } from '../../middleware/upload.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const userController = new UserController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/profile', userController.getProfile);
router.patch('/profile', userController.updateProfile);
router.post('/change-password', userController.changePassword);
router.post('/avatar', uploadAvatar, userController.uploadAvatar);
router.delete('/avatar', userController.deleteAvatar);

export default router;

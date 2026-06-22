import { Router } from 'express';
import { UserController } from './user.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { uploadAvatar, validateUploadedFile } from '../../middleware/upload.middleware';

const router = Router();
const userController = new UserController();

router.use(authMiddleware);

router.get('/profile', userController.getProfile);
router.patch('/profile', userController.updateProfile);
router.post('/change-password', userController.changePassword);
router.post('/avatar', uploadAvatar, validateUploadedFile, userController.uploadAvatar);
router.delete('/avatar', userController.deleteAvatar);

export default router;

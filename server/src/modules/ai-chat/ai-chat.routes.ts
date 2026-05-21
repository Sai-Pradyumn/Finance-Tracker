import { Router, Request, Response, NextFunction } from 'express';
import { AiChatController } from './ai-chat.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const controller = new AiChatController();

function authWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authWrapper);
router.post('/chat', controller.chat);

export default router;

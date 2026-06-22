import { Router } from 'express';
import { AiChatController } from './ai-chat.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { aiRateLimit } from '../../middleware/rate-limit.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { chatRequestSchema } from './ai-chat.validator';

const router = Router();
const controller = new AiChatController();

router.use(authMiddleware);
router.post('/chat', aiRateLimit, validateBody(chatRequestSchema), controller.chat);

export default router;

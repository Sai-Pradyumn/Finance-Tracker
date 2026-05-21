import { Router, Request, Response, NextFunction } from 'express';
import { NoteController } from './note.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { AuthenticatedRequest } from '../../types/index';

const router = Router();
const noteController = new NoteController();

function authMiddlewareWrapper(req: Request, res: Response, next: NextFunction): void {
  authMiddleware(req as AuthenticatedRequest, res, next);
}

router.use(authMiddlewareWrapper);

router.get('/', noteController.list);
router.post('/', noteController.create);
router.patch('/:id', noteController.update);
router.delete('/:id', noteController.remove);

export default router;

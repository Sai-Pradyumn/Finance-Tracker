import { Router } from 'express';
import { NoteController } from './note.controller';
import { authMiddleware } from '../../middleware/auth.middleware';

const router = Router();
const noteController = new NoteController();

router.use(authMiddleware);

router.get('/', noteController.list);
router.post('/', noteController.create);
router.patch('/:id', noteController.update);
router.delete('/:id', noteController.remove);

export default router;

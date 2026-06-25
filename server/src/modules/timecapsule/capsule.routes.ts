import { Router } from 'express';
import { CapsuleController } from './capsule.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createCapsuleSchema, updateCapsuleSchema } from './capsule.validator';

const router = Router();
const controller = new CapsuleController();

router.use(authMiddleware);

router.get('/', controller.list);
router.post('/', validateBody(createCapsuleSchema), controller.create);
router.patch('/:id', validateBody(updateCapsuleSchema), controller.update);
router.delete('/:id', controller.remove);

export default router;

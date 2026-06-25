import { Router } from 'express';
import { TaxController } from './tax.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { saveTaxStateSchema } from './tax.validator';

const router = Router();
const controller = new TaxController();

router.use(authMiddleware);

router.get('/', controller.get);
router.post('/', validateBody(saveTaxStateSchema), controller.save);

export default router;

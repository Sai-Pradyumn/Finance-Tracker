import { Router } from 'express';
import { SubscriptionController } from './subscription.controller';
import { authMiddleware } from '../../middleware/auth.middleware';
import { validateBody } from '../../middleware/validate.middleware';
import { createSubscriptionSchema, updateSubscriptionSchema } from './subscription.validator';

const router = Router();
const subscriptionController = new SubscriptionController();

router.use(authMiddleware);

router.get('/', subscriptionController.list);
router.post('/', validateBody(createSubscriptionSchema), subscriptionController.create);
router.get('/upcoming', subscriptionController.upcoming);
router.get('/monthly-spend', subscriptionController.monthlySpend);
router.get('/:id', subscriptionController.getById);
router.patch('/:id', validateBody(updateSubscriptionSchema), subscriptionController.update);
router.delete('/:id', subscriptionController.remove);

export default router;

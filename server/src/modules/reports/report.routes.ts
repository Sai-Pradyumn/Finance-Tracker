import { Router } from 'express';
import { ReportController } from './report.controller';
import { authMiddleware } from '../../middleware/auth.middleware';

const router = Router();
const reportController = new ReportController();

router.use(authMiddleware);

router.get('/monthly', reportController.monthly);
router.get('/yearly', reportController.yearly);
router.get('/export', reportController.exportCSV);

export default router;

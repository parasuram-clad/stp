import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as dailyLogController from '../controllers/dailyLogController';

const router = Router();
router.use(authMiddleware);

// /api/daily-logs/tenant/:tenantId
router.get('/tenant/:tenantId', dailyLogController.getDailyLogs);
router.post('/tenant/:tenantId', dailyLogController.createDailyLog);

// /api/daily-logs/tenant/:tenantId/:id
router.get('/tenant/:tenantId/:id', dailyLogController.getDailyLogById);
router.patch('/tenant/:tenantId/:id', dailyLogController.updateDailyLog);
router.delete('/tenant/:tenantId/:id', dailyLogController.deleteDailyLog);

export default router;

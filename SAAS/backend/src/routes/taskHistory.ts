import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as taskHistoryController from '../controllers/taskhistoryController';

const router = Router();
router.use(authMiddleware);

// /api/task-history/tenant/:tenantId
router.get('/tenant/:tenantId', taskHistoryController.getTaskHistoryByTenant);
router.post('/tenant/:tenantId', taskHistoryController.createTaskHistory);

// /api/task-history/tenant/:tenantId/:historyId
router.get('/tenant/:tenantId/:historyId', taskHistoryController.getTaskHistoryById);
router.patch('/tenant/:tenantId/:historyId', taskHistoryController.updateTaskHistory);
router.delete('/tenant/:tenantId/:historyId', taskHistoryController.deleteTaskHistory);

export default router;

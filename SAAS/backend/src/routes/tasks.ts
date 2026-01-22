import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as taskController from '../controllers/taskController';

const router = Router();
router.use(authMiddleware);

// /api/tasks/tenant/:tenantId
router.get('/tenant/:tenantId', taskController.getTasksByTenant);
router.post('/tenant/:tenantId', taskController.createTask);

// /api/tasks/tenant/:tenantId/:taskId
router.get('/tenant/:tenantId/:taskId', taskController.getTaskById);
router.patch('/tenant/:tenantId/:taskId', taskController.updateTask);
router.delete('/tenant/:tenantId/:taskId', taskController.deleteTask);

export default router;

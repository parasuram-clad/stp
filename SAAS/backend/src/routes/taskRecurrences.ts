import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as taskRecurrenceController from '../controllers/taskRecurrenceController';

const router = Router();
router.use(authMiddleware);

// /api/tasks/recurrences/tenant/:tenantId/task/:taskId
router.get(
    '/recurrences/tenant/:tenantId/task/:taskId',
    taskRecurrenceController.getTaskRecurrencesByTask
);
router.post(
    '/recurrences/tenant/:tenantId/task/:taskId',
    taskRecurrenceController.createTaskRecurrence
);

// /api/tasks/recurrences/tenant/:tenantId/:taskRecurrenceId
router.get(
    '/recurrences/tenant/:tenantId/:taskRecurrenceId',
    taskRecurrenceController.getTaskRecurrenceById
);
router.patch(
    '/recurrences/tenant/:tenantId/:taskRecurrenceId',
    taskRecurrenceController.updateTaskRecurrence
);
router.delete(
    '/recurrences/tenant/:tenantId/:taskRecurrenceId',
    taskRecurrenceController.deleteTaskRecurrence
);

export default router;

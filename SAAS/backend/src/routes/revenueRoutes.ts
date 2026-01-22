import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as revenueController from '../controllers/revenueController';

const router = Router();
router.use(authMiddleware);

// /api/revenues/tenant/:tenantId
router.get('/tenant/:tenantId', revenueController.getRevenues);
router.post('/tenant/:tenantId', revenueController.createRevenue);

// /api/revenues/tenant/:tenantId/:id
router.get('/tenant/:tenantId/:id', revenueController.getRevenueById);
router.patch('/tenant/:tenantId/:id', revenueController.updateRevenue);
router.delete('/tenant/:tenantId/:id', revenueController.deleteRevenue);

export default router;

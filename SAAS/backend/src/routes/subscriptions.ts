import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as subscriptionController from '../controllers/subscriptionController';

const router = Router();
router.use(authMiddleware);

router.get('/me', subscriptionController.getMySubscription);

export default router;

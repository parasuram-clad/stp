import { Router } from 'express';
import * as authController from '../controllers/authController';

const router = Router();

router.post('/login', authController.login);

// ✅ NEW: refresh token route
router.post('/refresh', authController.refresh);

// Legacy endpoints (commented out as requested)
// router.post('/platform/login', authController.platformLogin);
// router.post('/tenant/login', authController.tenantLogin);

export default router;



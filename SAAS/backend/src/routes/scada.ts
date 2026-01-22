import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { requireFeature } from '../middleware/feature';
import * as scadaController from '../controllers/scadaController';

const router = Router();
router.use(authMiddleware);

// Get SCADA configuration (requires feature flag SCADA_MODULE)
router.get('/config', requirePermission('SCADA', 'READ'), requireFeature('SCADA_MODULE'), scadaController.getScadaConfig);

// Update SCADA configuration (feature gated)
router.patch('/config', requirePermission('SCADA', 'CONFIGURE'), requireFeature('SCADA_MODULE'), scadaController.updateScadaConfig);

// Manual sync trigger (stub – would call external service)
router.post('/sync', requirePermission('SCADA', 'CONFIGURE'), requireFeature('SCADA_MODULE'), scadaController.triggerScadaSync);

// Retrieve data points (optionally filter by parameter/date)
router.get('/data-points', requirePermission('SCADA', 'READ'), requireFeature('SCADA_MODULE'), scadaController.getScadaDataPoints);

export default router;

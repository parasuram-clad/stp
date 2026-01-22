import { Router } from 'express';
import * as platformController from '../controllers/platformController';

const router = Router();

// Super admin login (PlatformUser)
router.post('/login', platformController.platformLogin);

// Create a new tenant (only platform admin can call – we assume JWT with tenantId "platform")
router.post('/tenants', platformController.createTenant);

// List all tenants
router.get('/tenants', platformController.getAllTenants);

// Get a single tenant by ID
router.get('/tenants/:tenantId', platformController.getTenantById);

// Update tenant (status or name)
router.patch('/tenants/:tenantId', platformController.updateTenant);

// Create or update subscription for a tenant
router.post('/tenants/:tenantId/subscription', platformController.createTenantSubscription);

router.patch('/tenants/:tenantId/subscription', platformController.updateTenantSubscription);

export default router;

// SAAS\backend\src\routes\tenant.ts

import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import * as tenantController from '../controllers/tenantController';
import { RoleScope } from '@prisma/client';

const router = Router();

/**
 * All tenant routes require authentication
 * - Platform(SuperAdmin) tokens should set: req.scope = "PLATFORM"
 * - Tenant tokens should set: req.tenantId
 */
router.use(authMiddleware);

/**
 * ------------------------------------------------
 * Platform Guard (SuperAdmin)
 * ------------------------------------------------
 * IMPORTANT:
 * If your authMiddleware uses a different field than req.scope,
 * update this logic accordingly.
 */
const requirePlatform = (req: any, res: any, next: any) => {
    if (req.scope !== RoleScope.PLATFORM) {
        return res.status(403).json({ message: 'Platform (SuperAdmin) access required' });
    }
    next();
};

/**
 * ==========================================================
 * TENANT SELF-SERVICE (Tenant scope)
 * These endpoints work for normal tenant users after login.
 * ==========================================================
 * NOTE: Keep these BEFORE any "/:id" style routes to avoid
 * Express treating "me" as a param id.
 */
router.get('/me', tenantController.getCurrentTenant);

// Modules
router.get('/modules', tenantController.getTenantModules);
router.patch('/modules', requirePermission('MODULES', 'UPDATE'), tenantController.updateTenantModules);

// Features
router.get('/features', tenantController.getTenantFeatures);
router.patch('/features', requirePermission('FEATURES', 'UPDATE'), tenantController.updateTenantFeatures);

/**
 * ==========================================================
 * PLATFORM (SuperAdmin) — Tenant CRUD
 * Mounted under /api/tenant/platform/...
 * ==========================================================
 */
router.post('/platform', requirePlatform, tenantController.createTenantPlatform);
router.get('/platform', requirePlatform, tenantController.getTenantsPlatform);
router.get('/platform/by-code/:code', requirePlatform, tenantController.getTenantByCodePlatform);
router.get('/platform/:id', requirePlatform, tenantController.getTenantByIdPlatform);
router.patch('/platform/:id', requirePlatform, tenantController.updateTenantPlatform);
router.delete('/platform/:id', requirePlatform, tenantController.deleteTenantPlatform);

export default router;

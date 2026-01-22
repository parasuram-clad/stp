import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as roleController from '../controllers/roleController';

const router = Router();
router.use(authMiddleware);

/**
 * ==========================================================
 * BACKWARD COMPATIBILITY (Optional)
 * If old UI calls GET/POST /api/roles, it will work by passing tenantId in query:
 *  - GET  /api/roles?tenantId=...
 *  - POST /api/roles?tenantId=...
 * ==========================================================
 */
router.get('/', roleController.getRolesFromQueryTenantId);
router.post('/', roleController.createRoleFromQueryTenantId);

/**
 * =========================
 * TENANT ROLES (Role table, scope=TENANT)
 * =========================
 * Superadmin can access by passing tenantId in URL.
 */
router.get('/tenant/:tenantId', roleController.getRoles);
router.post('/tenant/:tenantId', roleController.createRole);
router.get('/tenant/:tenantId/:id', roleController.getRoleById);
router.patch('/tenant/:tenantId/:id', roleController.updateRole);
router.delete('/tenant/:tenantId/:id', roleController.deleteRole);

/**
 * =========================
 * PLATFORM ROLES (platform_roles)
 * =========================
 */
router.get('/platform', roleController.getPlatformRoles);
router.post('/platform', roleController.createPlatformRole);
router.get('/platform/:id', roleController.getPlatformRoleById);
router.patch('/platform/:id', roleController.updatePlatformRole);
router.delete('/platform/:id', roleController.deletePlatformRole);

export default router;

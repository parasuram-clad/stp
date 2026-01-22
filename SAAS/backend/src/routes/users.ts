import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as userController from '../controllers/userController';

const router = Router();
router.use(authMiddleware);

/**
 * =========================
 * PLATFORM USERS (platform_users)
 * =========================
 * Matches users.yaml + updated controller signatures
 */

// Get all platform users
router.get('/platform', userController.getPlatformUsers);

// Create platform user
router.post('/platform', userController.createPlatformUser);

// Get platform user by platformUserId
router.get('/platform/:platformUserId', userController.getPlatformUserById);

// Update platform user
router.patch('/platform/:platformUserId', userController.updatePlatformUser);

// Delete platform user (soft)
router.delete('/platform/:platformUserId', userController.deletePlatformUser);

/**
 * =========================
 * TENANT USERS (users)
 * =========================
 * Matches users.yaml + updated controller signatures
 */

// Get all tenant users by tenantId
router.get('/tenant/:tenantId', userController.getTenantUsersByTenantId);

// Create tenant user under tenantId
router.post('/tenant/:tenantId', userController.createTenantUser);

// Get tenant user by userId within tenantId
router.get('/tenant/:tenantId/:userId', userController.getTenantUserById);

// Update tenant user under tenantId
router.patch('/tenant/:tenantId/:userId', userController.updateTenantUser);

// Delete tenant user under tenantId (soft)
router.delete('/tenant/:tenantId/:userId', userController.deleteTenantUser);

export default router;

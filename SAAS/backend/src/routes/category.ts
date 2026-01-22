import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as categoryController from '../controllers/categoryController';

const router = Router();
router.use(authMiddleware);

// /api/categories/tenant/:tenantId
router.get('/tenant/:tenantId', categoryController.getCategoriesByTenant);
router.post('/tenant/:tenantId', categoryController.createCategory);

// /api/categories/tenant/:tenantId/:categoryId
router.get('/tenant/:tenantId/:categoryId', categoryController.getCategoryById);
router.patch('/tenant/:tenantId/:categoryId', categoryController.updateCategory);
router.delete('/tenant/:tenantId/:categoryId', categoryController.deleteCategory);

export default router;

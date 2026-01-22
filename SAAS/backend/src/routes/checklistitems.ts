
import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as checklistItemController from '../controllers/checklistItemController';

const router = Router();
router.use(authMiddleware);

// Checklist Items - Nested under Template
// /api/checklist-items/templates/tenant/:tenantId/:checklistTemplateId/items
router.get('/templates/tenant/:tenantId/:checklistTemplateId/items', checklistItemController.getChecklistItems);
router.post('/templates/tenant/:tenantId/:checklistTemplateId/items', checklistItemController.createChecklistItem);

// Checklist Items - Direct access
// /api/checklist-items/items/tenant/:tenantId/:checklistItemId
router.get('/items/tenant/:tenantId/:checklistItemId', checklistItemController.getChecklistItemById);
router.patch('/items/tenant/:tenantId/:checklistItemId', checklistItemController.updateChecklistItem);
router.delete('/items/tenant/:tenantId/:checklistItemId', checklistItemController.deleteChecklistItem);

export default router;

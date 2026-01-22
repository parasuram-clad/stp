import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as checklistTemplateController from '../controllers/checklistController';

const router = Router();
router.use(authMiddleware);

// /api/checklist-templates/tenant/:tenantId
router.get('/templates/tenant/:tenantId', checklistTemplateController.getChecklistTemplatesByTenant);
router.post('/templates/tenant/:tenantId', checklistTemplateController.createChecklistTemplate);

// /api/checklist-templates/tenant/:tenantId/:checklistTemplateId
router.get('/templates/tenant/:tenantId/:checklistTemplateId', checklistTemplateController.getChecklistTemplateById);
router.patch('/templates/tenant/:tenantId/:checklistTemplateId', checklistTemplateController.updateChecklistTemplate);
router.delete('/templates/tenant/:tenantId/:checklistTemplateId', checklistTemplateController.deleteChecklistTemplate);

export default router;

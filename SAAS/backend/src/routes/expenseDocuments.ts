import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as expenseDocController from '../controllers/expenseDocumentController';

const router = Router();
router.use(authMiddleware);

// /api/expense-documents/tenant/:tenantId
router.get('/tenant/:tenantId', expenseDocController.getExpenseDocumentsByTenant);
router.post('/tenant/:tenantId', expenseDocController.createExpenseDocument);

// /api/expense-documents/tenant/:tenantId/expense/:expenseId
router.get('/tenant/:tenantId/expense/:expenseId', expenseDocController.getExpenseDocumentsByExpense);

// /api/expense-documents/tenant/:tenantId/:docId
router.get('/tenant/:tenantId/:docId', expenseDocController.getExpenseDocumentById);
router.patch('/tenant/:tenantId/:docId', expenseDocController.updateExpenseDocument);
router.delete('/tenant/:tenantId/:docId', expenseDocController.deleteExpenseDocument);

export default router;

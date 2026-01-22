import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as expenseController from '../controllers/expenseController';

const router = Router();
router.use(authMiddleware);

// /api/expenses/tenant/:tenantId
router.get('/tenant/:tenantId', expenseController.getExpensesByTenant);
router.post('/tenant/:tenantId', expenseController.createExpense);

// /api/expenses/tenant/:tenantId/:expenseId
router.get('/tenant/:tenantId/:expenseId', expenseController.getExpenseById);
router.patch('/tenant/:tenantId/:expenseId', expenseController.updateExpense);
router.delete('/tenant/:tenantId/:expenseId', expenseController.deleteExpense);

export default router;

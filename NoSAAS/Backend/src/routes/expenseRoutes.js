const express = require('express');
const router = express.Router();
const expenseController = require('../controllers/expenseController');
const { authMiddleware, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authMiddleware);

// CRUD operations
router.get('/', expenseController.getAllExpenses);
router.get('/stats', expenseController.getExpenseStats);
router.get('/:id', expenseController.getExpense);
router.post('/', expenseController.createExpense);
router.put('/:id', expenseController.updateExpense);
router.delete('/:id', expenseController.deleteExpense);

// Approval/Rejection routes
router.post('/:id/approve', authorize('Admin', 'PlantManager'), expenseController.approveExpense);
router.post('/:id/reject', authorize('Admin', 'PlantManager'), expenseController.rejectExpense);

// Document management
const upload = require('../middleware/upload');
router.post('/:id/documents', upload.single('file'), expenseController.uploadDocument);
router.delete('/:id/documents/:documentId', expenseController.deleteDocument);

module.exports = router;


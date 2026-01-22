const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const { authMiddleware, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authMiddleware);

// Get task statistics
router.get('/stats', taskController.getTaskStats);

// CRUD operations - Read access for all authenticated users
router.get('/', taskController.getAllTasks);
router.get('/:id', taskController.getTask);

// Create and Update - Admin, PlantManager, and Engineers can create/update tasks
router.post('/', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), taskController.createTask);
router.put('/:id', taskController.updateTask);

// Delete - Admin can delete any task, creators can delete their own tasks (checked in controller)
router.delete('/:id', taskController.deleteTask);

// Checklist progress - All authenticated users can update (Employees need this)
router.put('/:taskId/checklist/:itemId', taskController.updateChecklistProgress);

// Attachments - All authenticated users can upload/delete attachments
const upload = require('../middleware/upload');
router.post('/:id/attachments', upload.single('file'), taskController.uploadAttachment);
router.delete('/:id/attachments/:attachmentId', taskController.deleteAttachment);

// Approval workflow routes
router.post('/:id/submit', authorize('ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), taskController.submitTaskForApproval);
router.post('/:id/plant-manager-approve', authorize('PlantManager'), taskController.plantManagerApproveTask);
router.post('/:id/plant-manager-reject', authorize('PlantManager'), taskController.plantManagerRejectTask);
router.post('/:id/admin-approve', authorize('Admin'), taskController.adminApproveTask);
router.post('/:id/admin-reject', authorize('Admin'), taskController.adminRejectTask);

module.exports = router;


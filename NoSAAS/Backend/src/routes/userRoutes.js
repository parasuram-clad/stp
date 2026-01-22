const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authMiddleware, authorize } = require('../middleware/auth');

// All routes require authentication
router.use(authMiddleware);

// GET routes - All authenticated users can view users (needed for task assignment)
router.get('/', userController.getAllUsers);
router.get('/:id', userController.getUser);

// POST/PUT/DELETE routes - Only Admin and PlantManager can modify users
router.post('/', authorize('Admin', 'PlantManager'), userController.createUser);
router.put('/:id', authorize('Admin', 'PlantManager'), userController.updateUser);
router.delete('/:id', authorize('Admin'), userController.deleteUser);
router.post('/:id/reset-password', authorize('Admin', 'PlantManager'), userController.resetPassword);

module.exports = router;

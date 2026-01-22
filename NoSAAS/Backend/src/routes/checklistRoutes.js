const express = require('express');
const router = express.Router();
const checklistController = require('../controllers/checklistController');
const { authMiddleware, authorize } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/', checklistController.getAllChecklists);
router.get('/:id', checklistController.getChecklist);
router.post('/', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.createChecklist);
router.put('/:id', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.updateChecklist);
router.delete('/:id', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.deleteChecklist);

module.exports = router;

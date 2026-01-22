const express = require('express');
const router = express.Router();
const scadaController = require('../controllers/scadaController');
const { authMiddleware, authorize } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/data', scadaController.getScadaData);
router.get('/data/latest', scadaController.getLatestScadaData);
router.get('/stats', scadaController.getScadaStats);
router.get('/config', scadaController.getScadaConfig);
router.post('/data', authorize('Admin', 'Plant Manager'), scadaController.createScadaData);
router.post('/data/bulk', authorize('Admin', 'Plant Manager'), scadaController.bulkCreateScadaData);
router.put('/config', authorize('Admin', 'Plant Manager'), scadaController.updateScadaConfig);

module.exports = router;

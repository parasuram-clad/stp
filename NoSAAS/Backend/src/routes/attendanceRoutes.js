const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { authMiddleware, authorize } = require('../middleware/auth');

router.use(authMiddleware);

router.get('/stats', attendanceController.getAttendanceStats);
router.get('/summary', authorize('Admin', 'PlantManager'), attendanceController.getAttendanceSummary);
router.post('/sync', authorize('Admin', 'PlantManager'), attendanceController.syncBiometrics);
router.get('/', attendanceController.getAttendanceRecords);
router.get('/:id', attendanceController.getAttendanceRecord);
router.post('/', attendanceController.createAttendanceRecord);
router.put('/:id', attendanceController.updateAttendanceRecord);
router.delete('/:id', authorize('Admin', 'PlantManager'), attendanceController.deleteAttendanceRecord);

module.exports = router;

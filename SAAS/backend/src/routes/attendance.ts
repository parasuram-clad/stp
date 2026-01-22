import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { requireFeature } from '../middleware/feature';
import * as attendanceController from '../controllers/attendanceController';

const router = Router();
router.use(authMiddleware);

// List attendance records (optionally filter by date range)
router.get('/', requirePermission('ATTENDANCE', 'READ'), attendanceController.getAttendanceRecords);

// Sync biometric device logs (stub – expects array of records in body)
router.post('/sync-biometric', requirePermission('ATTENDANCE', 'CONFIGURE'), attendanceController.syncBiometricLogs);

// Export attendance (Excel/PDF) – feature gated
router.get('/export', requirePermission('ATTENDANCE', 'EXPORT'), requireFeature('EXPORT_EXCEL'), attendanceController.exportAttendance);

export default router;

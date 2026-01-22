import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/permission';
import { requireFeature } from '../middleware/feature';
import * as reportController from '../controllers/reportController';

const router = Router();
router.use(authMiddleware);

// Detailed task report (supports filters)
router.get('/tasks-detailed', requirePermission('REPORTS', 'READ'), reportController.getDetailedTaskReport);

// Export task detailed report – feature & permission gated (stub implementation)
router.get('/tasks-detailed/export-excel', requirePermission('REPORTS', 'EXPORT'), requireFeature('EXPORT_EXCEL'), reportController.exportTaskReportExcel);

router.get('/tasks-detailed/export-pdf', requirePermission('REPORTS', 'EXPORT'), requireFeature('EXPORT_PDF'), reportController.exportTaskReportPdf);

// Summary reports
router.get('/tasks-summary', requirePermission('REPORTS', 'READ'), reportController.getTaskSummaryReport);

router.get('/expenses-summary', requirePermission('REPORTS', 'READ'), reportController.getExpenseSummaryReport);

router.get('/attendance-summary', requirePermission('REPORTS', 'READ'), reportController.getAttendanceSummaryReport);

// Export history (audit log)
router.get('/exports', requirePermission('REPORTS', 'READ'), reportController.getExportHistory);

export default router;

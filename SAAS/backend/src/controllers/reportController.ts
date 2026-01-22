import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

// Helper to build filter object for task reports
const buildTaskFilter = (query: any, tenantId: string) => {
    const where: any = { tenantId };
    if (query.dateRange) {
        const [start, end] = query.dateRange.split(',');
        where.dueDate = { gte: new Date(start), lte: new Date(end) };
    }
    if (query.status) where.status = query.status;
    if (query.assignedTo) where.assignedToId = query.assignedTo;
    if (query.role) where.assignedRoleId = query.role;
    return where;
};

export const getDetailedTaskReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const where = buildTaskFilter(req.query as any, tenantId!);
        const tasks = await prisma.task.findMany({
            where,
            include: { assignedTo: true, createdBy: true, checklist: true, expenses: true },
        });
        res.json(tasks);
    } catch (err) {
        next(err);
    }
};

export const exportTaskReportExcel = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, userId } = req;
        const where = buildTaskFilter(req.query as any, tenantId!);
        const tasks = await prisma.task.findMany({ where, include: { assignedTo: true, createdBy: true } });
        // Stub: In real code generate Excel file, store audit log, stream URL.
        const audit = await prisma.reportExport.create({
            data: {
                tenantId: tenantId!,
                type: 'TaskDetailed',
                format: 'EXCEL',
                requestedById: userId!,
                params: where,
                // status: 'Pending', // pending is not in schema? schema has no status field! 
            },
        });
        res.json({ message: 'Excel export stub – implement generation', auditId: audit.id, rows: tasks.length });
    } catch (err) {
        next(err);
    }
};

export const exportTaskReportPdf = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, userId } = req;
        const where = buildTaskFilter(req.query as any, tenantId!);
        const tasks = await prisma.task.findMany({ where, include: { assignedTo: true, createdBy: true } });
        const audit = await prisma.reportExport.create({
            data: {
                tenantId: tenantId!,
                type: 'TaskDetailed',
                format: 'PDF',
                requestedById: userId!,
                params: where,
            },
        });
        res.json({ message: 'PDF export stub – implement generation', auditId: audit.id, rows: tasks.length });
    } catch (err) {
        next(err);
    }
};

export const getTaskSummaryReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const total = await prisma.task.count({ where: { tenantId } });
        const completed = await prisma.task.count({ where: { tenantId, status: 'Completed' } });
        const pending = await prisma.task.count({ where: { tenantId, status: 'Pending' } });
        res.json({ total, completed, pending });
    } catch (err) {
        next(err);
    }
};

export const getExpenseSummaryReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const total = await prisma.expense.aggregate({ where: { tenantId }, _sum: { amount: true } });
        const pending = await prisma.expense.count({ where: { tenantId, status: 'Pending' } });
        const approved = await prisma.expense.count({ where: { tenantId, status: 'Approved' } });
        res.json({ totalAmount: total._sum.amount, pending, approved });
    } catch (err) {
        next(err);
    }
};

export const getAttendanceSummaryReport = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const total = await prisma.attendanceRecord.count({ where: { tenantId } });
        const present = await prisma.attendanceRecord.count({ where: { tenantId, status: 'Present' } });
        const absent = await prisma.attendanceRecord.count({ where: { tenantId, status: 'Absent' } });
        res.json({ total, present, absent });
    } catch (err) {
        next(err);
    }
};

export const getExportHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const logs = await prisma.reportExport.findMany({ where: { tenantId } });
        res.json(logs);
    } catch (err) {
        next(err);
    }
};

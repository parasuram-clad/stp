import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

export const getAttendanceRecords = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const { startDate, endDate } = req.query as any;
        const where: any = { tenantId };
        if (startDate && endDate) {
            where.date = { gte: new Date(startDate), lte: new Date(endDate) };
        }
        const records = await prisma.attendanceRecord.findMany({ where });
        res.json(records);
    } catch (err) {
        next(err);
    }
};

export const syncBiometricLogs = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const logs: any[] = req.body; // [{userId, date, checkIn, checkOut, status, location, deviceId}]
        const created = [];
        for (const log of logs) {
            const rec = await prisma.attendanceRecord.upsert({
                where: { tenantId_userId_date: { tenantId: tenantId!, userId: log.userId, date: new Date(log.date) } },
                create: { tenantId: tenantId!, userId: log.userId, date: new Date(log.date), checkIn: log.checkIn, checkOut: log.checkOut, status: log.status, location: log.location, deviceId: log.deviceId },
                update: { checkIn: log.checkIn, checkOut: log.checkOut, status: log.status, location: log.location, deviceId: log.deviceId },
            });
            created.push(rec);
        }
        res.json({ inserted: created.length, records: created });
    } catch (err) {
        next(err);
    }
};

export const exportAttendance = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const records = await prisma.attendanceRecord.findMany({ where: { tenantId } });
        // Stub: return JSON; real implementation would generate file and stream.
        res.json({ message: 'Export stub – implement Excel/PDF generation', records });
    } catch (err) {
        next(err);
    }
};

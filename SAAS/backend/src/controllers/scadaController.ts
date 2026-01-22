import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

export const getScadaConfig = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const config = await prisma.scadaIntegrationConfig.findUnique({ where: { tenantId: tenantId! } });
        if (!config) return res.status(404).json({ error: 'SCADA config not found' });
        res.json(config);
    } catch (err) {
        next(err);
    }
};

export const updateScadaConfig = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const data = req.body;
        const config = await prisma.scadaIntegrationConfig.upsert({
            where: { tenantId: tenantId! },
            create: { tenantId: tenantId!, ...data },
            update: data,
        });
        res.json(config);
    } catch (err) {
        next(err);
    }
};

export const triggerScadaSync = async (req: Request, res: Response, next: NextFunction) => {
    try {
        // In real implementation, call external SCADA API and store data points.
        res.json({ message: 'SCADA sync triggered (stub)' });
    } catch (err) {
        next(err);
    }
};

export const getScadaDataPoints = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        const { parameter, startDate, endDate } = req.query as any;
        const where: any = { tenantId };
        if (parameter) where.parameter = parameter;
        if (startDate && endDate) {
            where.timestamp = { gte: new Date(startDate), lte: new Date(endDate) };
        }
        const points = await prisma.scadaDataPoint.findMany({ where });
        res.json(points);
    } catch (err) {
        next(err);
    }
};

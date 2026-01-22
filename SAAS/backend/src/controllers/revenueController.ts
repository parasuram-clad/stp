import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';
import { RevenueStatus } from '@prisma/client';

const isEnumValue = <T extends Record<string, string>>(enm: T, v: any) =>
    v === undefined || v === null || Object.values(enm).includes(v);

const parseDate = (value: any): Date | null => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return d;
};

const toNumber = (v: any): number | null => {
    if (v === undefined || v === null || v === '') return null;
    const n = typeof v === 'number' ? v : parseFloat(String(v));
    return Number.isFinite(n) ? n : null;
};

export const createRevenue = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;
        const {
            date,
            title,
            description,
            quantity,
            unit,
            rate,
            amount,
            status,
            submittedToId, // ✅ NEW: expect userId here
        } = req.body;

        const createdById = (req as any).userId;

        const parsedDate = parseDate(date);
        if (!parsedDate) {
            return res.status(400).json({ message: 'Invalid date' });
        }

        if (status && !isEnumValue(RevenueStatus, status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const q = toNumber(quantity);
        const r = toNumber(rate);
        const a = toNumber(amount);

        if (q === null) return res.status(400).json({ message: 'Invalid quantity' });
        if (r === null) return res.status(400).json({ message: 'Invalid rate' });
        if (a === null) return res.status(400).json({ message: 'Invalid amount' });

        // Optional: Validate submittedTo user belongs to same tenant (recommended)
        if (submittedToId) {
            const user = await prisma.user.findFirst({
                where: { id: submittedToId, tenantId, isDeleted: false },
                select: { id: true },
            });
            if (!user) {
                return res.status(400).json({ message: 'Invalid submittedToId (user not found for this tenant)' });
            }
        }

        const revenue = await prisma.revenue.create({
            data: {
                tenant: { connect: { id: tenantId } },
                date: parsedDate,
                title,
                description,
                quantity: q,
                unit,
                rate: r,
                amount: a,
                status: status || RevenueStatus.Draft,

                // ✅ Relation connect (instead of submittedTo: string)
                submittedTo: submittedToId ? { connect: { id: submittedToId } } : undefined,

                // ✅ Relation connect (instead of createdById scalar)
                createdBy: createdById ? { connect: { id: createdById } } : undefined,
            },
            include: {
                submittedTo: true,
                createdBy: true,
            },
        });

        return res.status(201).json(revenue);
    } catch (err) {
        next(err);
    }
};

export const getRevenues = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;
        const { status, fromDate, toDate } = req.query;

        const where: any = { tenantId, isDeleted: false };

        if (status) {
            if (!isEnumValue(RevenueStatus, status)) {
                return res.status(400).json({ message: 'Invalid status' });
            }
            where.status = status;
        }

        if (fromDate || toDate) {
            where.date = {};
            if (fromDate) {
                const d = parseDate(fromDate as string);
                if (!d) return res.status(400).json({ message: 'Invalid fromDate' });
                where.date.gte = d;
            }
            if (toDate) {
                const d = parseDate(toDate as string);
                if (!d) return res.status(400).json({ message: 'Invalid toDate' });
                where.date.lte = d;
            }
        }

        const revenues = await prisma.revenue.findMany({
            where,
            orderBy: { date: 'desc' },
            include: {
                submittedTo: true,
                createdBy: true,
                updatedBy: true,
            },
        });

        return res.json(revenues);
    } catch (err) {
        next(err);
    }
};

export const getRevenueById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, id } = req.params;

        const revenue = await prisma.revenue.findFirst({
            where: { id, tenantId, isDeleted: false },
            include: {
                submittedTo: true,
                createdBy: true,
                updatedBy: true,
                deletedBy: true,
            },
        });

        if (!revenue) return res.status(404).json({ message: 'Revenue record not found' });
        return res.json(revenue);
    } catch (err) {
        next(err);
    }
};

export const updateRevenue = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, id } = req.params;
        const updatedById = (req as any).userId;

        const {
            date,
            title,
            description,
            quantity,
            unit,
            rate,
            amount,
            status,
            submittedToId, // ✅ allow updating submittedTo via id
            ...rest
        } = req.body;

        // Block unexpected fields from blindly spreading
        if (Object.keys(rest || {}).length > 0) {
            return res.status(400).json({
                message: `Unknown/unsupported fields: ${Object.keys(rest).join(', ')}`,
            });
        }

        const existing = await prisma.revenue.findFirst({
            where: { id, tenantId, isDeleted: false },
            select: { id: true },
        });
        if (!existing) return res.status(404).json({ message: 'Revenue record not found' });

        if (status && !isEnumValue(RevenueStatus, status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        const parsedDate = date !== undefined ? parseDate(date) : undefined;
        if (date !== undefined && !parsedDate) {
            return res.status(400).json({ message: 'Invalid date' });
        }

        const q = quantity !== undefined ? toNumber(quantity) : undefined;
        const r = rate !== undefined ? toNumber(rate) : undefined;
        const a = amount !== undefined ? toNumber(amount) : undefined;

        if (quantity !== undefined && q === null) return res.status(400).json({ message: 'Invalid quantity' });
        if (rate !== undefined && r === null) return res.status(400).json({ message: 'Invalid rate' });
        if (amount !== undefined && a === null) return res.status(400).json({ message: 'Invalid amount' });

        // Optional: Validate submittedTo belongs to same tenant
        if (submittedToId !== undefined && submittedToId !== null && submittedToId !== '') {
            const user = await prisma.user.findFirst({
                where: { id: submittedToId, tenantId, isDeleted: false },
                select: { id: true },
            });
            if (!user) {
                return res.status(400).json({ message: 'Invalid submittedToId (user not found for this tenant)' });
            }
        }

        const updated = await prisma.revenue.update({
            where: { id },
            data: {
                // scalars
                ...(parsedDate !== undefined ? { date: parsedDate } : {}),
                ...(title !== undefined ? { title } : {}),
                ...(description !== undefined ? { description } : {}),
                ...(q !== undefined ? { quantity: q } : {}),
                ...(unit !== undefined ? { unit } : {}),
                ...(r !== undefined ? { rate: r } : {}),
                ...(a !== undefined ? { amount: a } : {}),
                ...(status !== undefined ? { status } : {}),

                // ✅ relation: submittedTo
                ...(submittedToId !== undefined
                    ? submittedToId
                        ? { submittedTo: { connect: { id: submittedToId } } }
                        : { submittedTo: { disconnect: true } }
                    : {}),

                // ✅ relation: updatedBy
                updatedBy: updatedById ? { connect: { id: updatedById } } : undefined,
            },
            include: {
                submittedTo: true,
                createdBy: true,
                updatedBy: true,
            },
        });

        return res.json(updated);
    } catch (err) {
        next(err);
    }
};

export const deleteRevenue = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, id } = req.params;
        const deletedById = (req as any).userId;

        const existing = await prisma.revenue.findFirst({
            where: { id, tenantId, isDeleted: false },
            select: { id: true },
        });
        if (!existing) return res.status(404).json({ message: 'Revenue record not found' });

        await prisma.revenue.update({
            where: { id },
            data: {
                isDeleted: true,
                deletedBy: deletedById ? { connect: { id: deletedById } } : undefined, // ✅ relation connect
            },
        });

        return res.json({ message: 'Revenue record deleted' });
    } catch (err) {
        next(err);
    }
};

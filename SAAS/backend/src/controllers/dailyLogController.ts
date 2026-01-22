import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

// Helper to validate date (yyyy-mm-dd) and normalize to date-only UTC
const parseDateOnly = (value: any): Date | null => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

// ------------------------------
// Decimal safety helpers
// ------------------------------

// Converts "1,234.56" -> 1234.56, blocks NaN/Infinity, empty -> null
const toNumberOrNull = (v: any): number | null => {
    if (v === null || v === undefined || v === '') return null;
    const s = String(v).replace(/,/g, '').trim();
    if (!s) return null;
    const n = Number(s);
    if (!Number.isFinite(n)) return null;
    return n;
};

const toNumberOrThrow = (name: string, v: any): number => {
    const n = toNumberOrNull(v);
    if (n === null) throw new Error(`${name} must be a valid number`);
    return n;
};

const assertMaxAbs = (name: string, val: number | null, maxAbs: number) => {
    if (val === null) return;
    if (Math.abs(val) > maxAbs) {
        throw new Error(`${name} is too large. Max allowed is ${maxAbs}`);
    }
};

// based on your schema
const MAX_DEC_5_2 = 999.99;          // Decimal(5,2)
const MAX_DEC_10_2 = 99999999.99;    // Decimal(10,2)
const MAX_DEC_4_3 = 9.999;           // Decimal(4,3)

// CREATE Daily Log (with nested readings)
export const createDailyLog = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;
        const { date, flowReadings, powerReadings, loadReadings } = req.body;
        const createdById = (req as any).userId;

        const parsedDate = parseDateOnly(date);
        if (!parsedDate) {
            return res.status(400).json({ message: 'Invalid date (expected yyyy-mm-dd)' });
        }

        // Check if log already exists for this date
        const existing = await prisma.dailyLog.findFirst({
            where: { tenantId, date: parsedDate, isDeleted: false },
        });

        if (existing) {
            return res.status(409).json({ message: 'Daily log already exists for this date' });
        }

        // ------------------------------
        // Sanitize + validate input to avoid numeric overflow
        // ------------------------------
        const safeFlowCreates =
            (flowReadings || []).map((r: any, idx: number) => {
                const initialReading = toNumberOrThrow(`flowReadings[${idx}].initialReading`, r.initialReading);
                const finalReading = toNumberOrThrow(`flowReadings[${idx}].finalReading`, r.finalReading);
                const quantity = toNumberOrThrow(`flowReadings[${idx}].quantity`, r.quantity);

                // FlowReading fields are Float in schema, but still validate finite values
                if (!Number.isFinite(initialReading) || !Number.isFinite(finalReading) || !Number.isFinite(quantity)) {
                    throw new Error(`flowReadings[${idx}] has invalid numeric values`);
                }

                return {
                    description: r.description ? String(r.description).trim() : '',
                    initialReading,
                    finalReading,
                    quantity,
                    category: r.category !== undefined ? (r.category ? String(r.category).trim() : null) : null,
                };
            });

        const safePowerCreates =
            (powerReadings || []).map((r: any, idx: number) => {
                const hoursRun = toNumberOrNull(r.hoursRun);
                const initialReading = toNumberOrNull(r.initialReading);
                const finalReading = toNumberOrNull(r.finalReading);
                const units = toNumberOrThrow(`powerReadings[${idx}].units`, r.units);
                const powerFactor = toNumberOrNull(r.powerFactor);

                // Validate against Decimal limits in schema
                assertMaxAbs(`powerReadings[${idx}].hoursRun`, hoursRun, MAX_DEC_5_2);
                assertMaxAbs(`powerReadings[${idx}].initialReading`, initialReading, MAX_DEC_10_2);
                assertMaxAbs(`powerReadings[${idx}].finalReading`, finalReading, MAX_DEC_10_2);
                assertMaxAbs(`powerReadings[${idx}].units`, units, MAX_DEC_10_2);
                assertMaxAbs(`powerReadings[${idx}].powerFactor`, powerFactor, MAX_DEC_4_3);

                return {
                    description: r.description ? String(r.description).trim() : '',
                    hoursRun,
                    initialReading,
                    finalReading,
                    units,
                    powerFactor,
                };
            });

        const safeLoadCreates =
            (loadReadings || []).map((r: any, idx: number) => {
                const value = toNumberOrThrow(`loadReadings[${idx}].value`, r.value);
                assertMaxAbs(`loadReadings[${idx}].value`, value, MAX_DEC_10_2);

                return {
                    description: r.description ? String(r.description).trim() : '',
                    value,
                    unit: r.unit !== undefined ? (r.unit ? String(r.unit).trim() : null) : null,
                };
            });

        const dailyLog = await prisma.dailyLog.create({
            data: {
                tenantId,
                date: parsedDate,
                createdById: createdById || null,
                updatedById: createdById || null,

                // Create nested relations
                flowReadings: { create: safeFlowCreates },
                powerReadings: { create: safePowerCreates },
                loadReadings: { create: safeLoadCreates },
            },
            include: {
                flowReadings: true,
                powerReadings: true,
                loadReadings: true,
            },
        });

        return res.status(201).json(dailyLog);
    } catch (err: any) {
        // Convert our validation errors into a clean 400 response
        if (err?.message && typeof err.message === 'string') {
            // common prisma numeric overflow still handled by next(err), but our validation covers most
            if (
                err.message.includes('must be a valid number') ||
                err.message.includes('too large') ||
                err.message.includes('invalid numeric')
            ) {
                return res.status(400).json({ message: err.message });
            }
        }
        next(err);
    }
};

// GET Daily Logs (list with filters)
export const getDailyLogs = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;
        const { fromDate, toDate } = req.query;

        const where: any = { tenantId, isDeleted: false };

        if (fromDate || toDate) {
            where.date = {};
            if (fromDate) where.date.gte = parseDateOnly(fromDate);
            if (toDate) where.date.lte = parseDateOnly(toDate);
        }

        const logs = await prisma.dailyLog.findMany({
            where,
            orderBy: { date: 'desc' },
            include: {
                flowReadings: true,
                powerReadings: true,
                loadReadings: true,
            },
        });

        return res.json(logs);
    } catch (err) {
        next(err);
    }
};

// GET Daily Log by ID
export const getDailyLogById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, id } = req.params;

        const log = await prisma.dailyLog.findFirst({
            where: { id, tenantId, isDeleted: false },
            include: {
                flowReadings: true,
                powerReadings: true,
                loadReadings: true,
            },
        });

        if (!log) return res.status(404).json({ message: 'Daily log not found' });
        return res.json(log);
    } catch (err) {
        next(err);
    }
};

// UPDATE Daily Log (PATCH) - replaces nested readings if provided
export const updateDailyLog = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, id } = req.params;
        const updatedById = (req as any).userId;

        const { date, flowReadings, powerReadings, loadReadings, isDeleted } = req.body;

        const existing = await prisma.dailyLog.findFirst({
            where: { id, tenantId, isDeleted: false },
            include: { flowReadings: true, powerReadings: true, loadReadings: true },
        });

        if (!existing) return res.status(404).json({ message: 'Daily log not found' });

        // If date is being updated, validate + prevent duplicate
        let parsedDate: Date | undefined;
        if (date !== undefined) {
            parsedDate = parseDateOnly(date);
            if (!parsedDate) return res.status(400).json({ message: 'Invalid date (expected yyyy-mm-dd)' });

            const dup = await prisma.dailyLog.findFirst({
                where: {
                    tenantId,
                    date: parsedDate,
                    isDeleted: false,
                    NOT: { id },
                },
                select: { id: true },
            });

            if (dup) return res.status(409).json({ message: 'Daily log already exists for this date' });
        }

        // Helper parsers (same rules as create)
        const toNumberOrNull = (v: any): number | null => {
            if (v === null || v === undefined || v === '') return null;
            const s = String(v).replace(/,/g, '').trim();
            if (!s) return null;
            const n = Number(s);
            return Number.isFinite(n) ? n : null;
        };

        const toNumberOrThrow = (name: string, v: any): number => {
            const n = toNumberOrNull(v);
            if (n === null) throw new Error(`${name} must be a valid number`);
            return n;
        };

        const assertMaxAbs = (name: string, val: number | null, maxAbs: number) => {
            if (val === null) return;
            if (Math.abs(val) > maxAbs) throw new Error(`${name} is too large. Max allowed is ${maxAbs}`);
        };

        const MAX_DEC_5_2 = 999.99;
        const MAX_DEC_10_2 = 99999999.99;
        const MAX_DEC_4_3 = 9.999;

        // Build nested create arrays only if client provided them
        const newFlowCreates =
            flowReadings !== undefined
                ? (flowReadings || []).map((r: any, idx: number) => {
                    const initialReading = toNumberOrThrow(`flowReadings[${idx}].initialReading`, r.initialReading);
                    const finalReading = toNumberOrThrow(`flowReadings[${idx}].finalReading`, r.finalReading);
                    const quantity = toNumberOrThrow(`flowReadings[${idx}].quantity`, r.quantity);

                    return {
                        description: r.description ? String(r.description).trim() : '',
                        initialReading,
                        finalReading,
                        quantity,
                        category: r.category !== undefined ? (r.category ? String(r.category).trim() : null) : null,
                    };
                })
                : null;

        const newPowerCreates =
            powerReadings !== undefined
                ? (powerReadings || []).map((r: any, idx: number) => {
                    const hoursRun = toNumberOrNull(r.hoursRun);
                    const initialReading = toNumberOrNull(r.initialReading);
                    const finalReading = toNumberOrNull(r.finalReading);
                    const units = toNumberOrThrow(`powerReadings[${idx}].units`, r.units);
                    const powerFactor = toNumberOrNull(r.powerFactor);

                    assertMaxAbs(`powerReadings[${idx}].hoursRun`, hoursRun, MAX_DEC_5_2);
                    assertMaxAbs(`powerReadings[${idx}].initialReading`, initialReading, MAX_DEC_10_2);
                    assertMaxAbs(`powerReadings[${idx}].finalReading`, finalReading, MAX_DEC_10_2);
                    assertMaxAbs(`powerReadings[${idx}].units`, units, MAX_DEC_10_2);
                    assertMaxAbs(`powerReadings[${idx}].powerFactor`, powerFactor, MAX_DEC_4_3);

                    return {
                        description: r.description ? String(r.description).trim() : '',
                        hoursRun,
                        initialReading,
                        finalReading,
                        units,
                        powerFactor,
                    };
                })
                : null;

        const newLoadCreates =
            loadReadings !== undefined
                ? (loadReadings || []).map((r: any, idx: number) => {
                    const value = toNumberOrThrow(`loadReadings[${idx}].value`, r.value);
                    assertMaxAbs(`loadReadings[${idx}].value`, value, MAX_DEC_10_2);

                    return {
                        description: r.description ? String(r.description).trim() : '',
                        value,
                        unit: r.unit !== undefined ? (r.unit ? String(r.unit).trim() : null) : null,
                    };
                })
                : null;

        // Transaction: update parent + replace nested children if provided
        const updated = await prisma.$transaction(async (tx) => {
            // Replace nested readings only if they were provided in request
            if (newFlowCreates !== null) {
                await tx.flowReading.deleteMany({ where: { dailyLogId: id } });
                if (newFlowCreates.length) {
                    await tx.flowReading.createMany({ data: newFlowCreates.map((x) => ({ ...x, dailyLogId: id })) });
                }
            }

            if (newPowerCreates !== null) {
                await tx.powerReading.deleteMany({ where: { dailyLogId: id } });
                if (newPowerCreates.length) {
                    await tx.powerReading.createMany({ data: newPowerCreates.map((x) => ({ ...x, dailyLogId: id })) });
                }
            }

            if (newLoadCreates !== null) {
                await tx.loadReading.deleteMany({ where: { dailyLogId: id } });
                if (newLoadCreates.length) {
                    await tx.loadReading.createMany({ data: newLoadCreates.map((x) => ({ ...x, dailyLogId: id })) });
                }
            }

            // Update DailyLog itself
            return tx.dailyLog.update({
                where: { id },
                data: {
                    date: parsedDate,
                    isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,
                    updatedById: updatedById || null,
                },
                include: { flowReadings: true, powerReadings: true, loadReadings: true },
            });
        });

        return res.json(updated);
    } catch (err: any) {
        if (err?.message && (err.message.includes('must be a valid number') || err.message.includes('too large'))) {
            return res.status(400).json({ message: err.message });
        }
        next(err);
    }
};

// DELETE Daily Log (soft delete)
export const deleteDailyLog = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, id } = req.params;
        const deletedById = (req as any).userId;

        const existing = await prisma.dailyLog.findFirst({
            where: { id, tenantId, isDeleted: false },
        });

        if (!existing) return res.status(404).json({ message: 'Daily log not found' });

        await prisma.dailyLog.update({
            where: { id },
            data: {
                isDeleted: true,
                deletedById: deletedById || null,
                updatedById: deletedById || null,
            },
        });

        return res.json({ message: 'Daily log deleted successfully' });
    } catch (err) {
        next(err);
    }
};
// End of controller

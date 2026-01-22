import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

// ---------- Helpers ----------
const parseDateOnly = (value: any): Date | null => {
    if (!value) return null;
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;
    // normalize to date-only (UTC midnight)
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

/**
 * Accepts:
 *  - "10:00"
 *  - "10:00:00"
 * Returns a Date object that Prisma can store in @db.Time (time-only)
 * NOTE: Stored time is independent of date; we use a fixed date base.
 */
const parseTimeOnly = (value: any): Date | null => {
    if (!value) return null;
    const s = String(value).trim();
    const match = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/.exec(s);
    if (!match) return null;

    const hh = match[1];
    const mm = match[2];
    const ss = match[4] ?? '00';

    // fixed date base in UTC to avoid local timezone shifts
    const iso = `1970-01-01T${hh}:${mm}:${ss}.000Z`;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    return d;
};

// ------------------------------
// CREATE TaskRecurrence (tenant)
// POST /api/tasks/recurrences/tenant/:tenantId/task/:taskId
// ------------------------------
export const createTaskRecurrence = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, taskId } = req.params;
        const createdById = (req as any).userId as string | undefined;

        const { recurrenceNumber, scheduledDate, scheduledTime, notes } = req.body;

        if (recurrenceNumber === undefined || recurrenceNumber === null) {
            return res.status(400).json({ message: 'recurrenceNumber is required' });
        }
        const recNo = Number(recurrenceNumber);
        if (!Number.isInteger(recNo) || recNo < 1) {
            return res.status(400).json({ message: 'recurrenceNumber must be an integer >= 1' });
        }

        const parsedDate = parseDateOnly(scheduledDate);
        if (!parsedDate) {
            return res.status(400).json({ message: 'Invalid scheduledDate (expected yyyy-mm-dd or ISO date)' });
        }

        const parsedTime = parseTimeOnly(scheduledTime);
        if (!parsedTime) {
            return res.status(400).json({ message: 'Invalid scheduledTime (expected HH:mm or HH:mm:ss)' });
        }

        // Validate task belongs to tenant and is not deleted
        const task = await prisma.task.findFirst({
            where: { id: taskId, tenantId, isDeleted: false },
            select: { id: true },
        });
        if (!task) return res.status(404).json({ message: 'Task not found' });

        // Prevent duplicate recurrenceNumber for same task (also enforced by @@unique)
        const exists = await prisma.taskRecurrence.findFirst({
            where: { tenantId, taskId, recurrenceNumber: recNo, isDeleted: false },
            select: { id: true },
        });
        if (exists) {
            return res.status(409).json({ message: 'TaskRecurrence already exists for this recurrenceNumber' });
        }

        const created = await prisma.taskRecurrence.create({
            data: {
                tenantId,
                taskId,
                recurrenceNumber: recNo,
                scheduledDate: parsedDate,
                scheduledTime: parsedTime,
                notes: notes !== undefined ? (notes ? String(notes).trim() : null) : null,
                // completion defaults
                isCompleted: false,
                completedAt: null,
                completedById: null,
                // audit
                updatedById: createdById || null,
                deletedById: null,
            },
        });

        return res.status(201).json(created);
    } catch (err: any) {
        // Handle Prisma unique constraint race condition
        if (err?.code === 'P2002') {
            return res.status(409).json({ message: 'TaskRecurrence already exists (unique constraint)' });
        }
        next(err);
    }
};

// ------------------------------
// GET all recurrences by tenant + task
// GET /api/tasks/recurrences/tenant/:tenantId/task/:taskId
// ------------------------------
export const getTaskRecurrencesByTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, taskId } = req.params;

        // Optional: validate task exists
        const task = await prisma.task.findFirst({
            where: { id: taskId, tenantId, isDeleted: false },
            select: { id: true },
        });
        if (!task) return res.status(404).json({ message: 'Task not found' });

        const rows = await prisma.taskRecurrence.findMany({
            where: { tenantId, taskId, isDeleted: false },
            orderBy: [{ recurrenceNumber: 'asc' }],
        });

        return res.json(rows);
    } catch (err) {
        next(err);
    }
};

// ------------------------------
// GET recurrence by tenant + recurrenceId
// GET /api/tasks/recurrences/tenant/:tenantId/:taskRecurrenceId
// ------------------------------
export const getTaskRecurrenceById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, taskRecurrenceId } = req.params;

        const row = await prisma.taskRecurrence.findFirst({
            where: { id: taskRecurrenceId, tenantId, isDeleted: false },
        });

        if (!row) return res.status(404).json({ message: 'TaskRecurrence not found' });
        return res.json(row);
    } catch (err) {
        next(err);
    }
};

// ------------------------------
// UPDATE recurrence by tenant + recurrenceId
// PATCH /api/tasks/recurrences/tenant/:tenantId/:taskRecurrenceId
// ------------------------------
export const updateTaskRecurrence = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, taskRecurrenceId } = req.params;
        const updaterId = (req as any).userId as string | undefined;

        const {
            recurrenceNumber,
            scheduledDate,
            scheduledTime,
            notes,
            isCompleted,
            completedAt,
            completedById,
            isDeleted,
        } = req.body;

        const existing = await prisma.taskRecurrence.findFirst({
            where: { id: taskRecurrenceId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'TaskRecurrence not found' });

        // parse fields if present
        let parsedDate: Date | undefined;
        if (scheduledDate !== undefined) {
            const d = parseDateOnly(scheduledDate);
            if (!d) return res.status(400).json({ message: 'Invalid scheduledDate (expected yyyy-mm-dd or ISO date)' });
            parsedDate = d;
        }

        let parsedTime: Date | undefined;
        if (scheduledTime !== undefined) {
            const t = parseTimeOnly(scheduledTime);
            if (!t) return res.status(400).json({ message: 'Invalid scheduledTime (expected HH:mm or HH:mm:ss)' });
            parsedTime = t;
        }

        let recNo: number | undefined;
        if (recurrenceNumber !== undefined) {
            const n = Number(recurrenceNumber);
            if (!Number.isInteger(n) || n < 1) {
                return res.status(400).json({ message: 'recurrenceNumber must be an integer >= 1' });
            }
            recNo = n;

            // prevent duplicates for this taskId
            const dup = await prisma.taskRecurrence.findFirst({
                where: {
                    tenantId,
                    taskId: existing.taskId,
                    recurrenceNumber: n,
                    isDeleted: false,
                    NOT: { id: taskRecurrenceId },
                },
                select: { id: true },
            });
            if (dup) return res.status(409).json({ message: 'Another recurrence already uses this recurrenceNumber' });
        }

        // completedAt handling
        let parsedCompletedAt: Date | null | undefined;
        if (completedAt !== undefined) {
            if (!completedAt) {
                parsedCompletedAt = null;
            } else {
                const d = new Date(completedAt);
                if (Number.isNaN(d.getTime())) {
                    return res.status(400).json({ message: 'Invalid completedAt (expected ISO datetime)' });
                }
                parsedCompletedAt = d;
            }
        }

        const updated = await prisma.taskRecurrence.update({
            where: { id: taskRecurrenceId },
            data: {
                recurrenceNumber: recNo,
                scheduledDate: parsedDate,
                scheduledTime: parsedTime,
                notes: notes !== undefined ? (notes ? String(notes).trim() : null) : undefined,

                isCompleted: isCompleted !== undefined ? Boolean(isCompleted) : undefined,
                completedAt: parsedCompletedAt,
                completedById: completedById !== undefined ? (completedById || null) : undefined,

                isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,

                updatedById: updaterId || null,
            },
        });

        return res.json(updated);
    } catch (err: any) {
        if (err?.code === 'P2002') {
            return res.status(409).json({ message: 'TaskRecurrence already exists (unique constraint)' });
        }
        next(err);
    }
};

// ------------------------------
// DELETE recurrence (soft) by tenant + recurrenceId
// DELETE /api/tasks/recurrences/tenant/:tenantId/:taskRecurrenceId
// ------------------------------
export const deleteTaskRecurrence = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, taskRecurrenceId } = req.params;
        const deleterId = (req as any).userId as string | undefined;

        const existing = await prisma.taskRecurrence.findFirst({
            where: { id: taskRecurrenceId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'TaskRecurrence not found' });

        await prisma.taskRecurrence.update({
            where: { id: taskRecurrenceId },
            data: {
                isDeleted: true,
                deletedById: deleterId || null,
                updatedById: deleterId || null,
            },
        });

        return res.json({ message: 'TaskRecurrence deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

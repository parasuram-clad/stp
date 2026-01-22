import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';
import { TaskPriority, TaskStatus, TaskType, Recurrence } from '@prisma/client';

const isEnumValue = <T extends Record<string, string>>(enm: T, v: any) =>
    v === undefined || v === null || Object.values(enm).includes(v);

const parseDateOnly = (value: any): Date | null => {
    if (!value) return null;

    // Accept: "2026-01-10" or ISO string
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return null;

    // Keep date-only semantics (Prisma @db.Date): normalize to UTC midnight
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

const isValidUuid = (id: string) => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
};

// CREATE Task (tenant)
export const createTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const {
            title,
            description,
            type,
            priority,
            status,
            workflowId,
            currentStepId,
            assignedToId,
            assignedRoleId,
            checklistId,
            dueDate,
            recurrence,
        } = req.body;

        const createdById = (req as any).userId as string | undefined;

        if (!title) return res.status(400).json({ message: 'title is required' });
        if (!dueDate) return res.status(400).json({ message: 'dueDate is required (yyyy-mm-dd)' });

        if (!isEnumValue(TaskType, type)) return res.status(400).json({ message: 'Invalid type' });
        if (!isEnumValue(TaskPriority, priority)) return res.status(400).json({ message: 'Invalid priority' });
        if (!isEnumValue(TaskStatus, status)) return res.status(400).json({ message: 'Invalid status' });
        if (!isEnumValue(Recurrence, recurrence)) return res.status(400).json({ message: 'Invalid recurrence' });

        // Validate UUIDs if provided
        if (workflowId && !isValidUuid(workflowId)) return res.status(400).json({ message: 'Invalid workflowId format (UUID expected)' });
        if (currentStepId && !isValidUuid(currentStepId)) return res.status(400).json({ message: 'Invalid currentStepId format (UUID expected)' });
        if (assignedToId && !isValidUuid(assignedToId)) return res.status(400).json({ message: 'Invalid assignedToId format (UUID expected)' });
        if (assignedRoleId && !isValidUuid(assignedRoleId)) return res.status(400).json({ message: 'Invalid assignedRoleId format (UUID expected)' });
        if (checklistId && !isValidUuid(checklistId)) return res.status(400).json({ message: 'Invalid checklistId format (UUID expected)' });

        const parsedDueDate = parseDateOnly(dueDate);
        if (!parsedDueDate) return res.status(400).json({ message: 'Invalid dueDate (expected yyyy-mm-dd)' });

        const created = await prisma.task.create({
            data: {
                tenantId,
                title: String(title).trim(),
                description: description ? String(description).trim() : null,

                type: (type as TaskType) ?? TaskType.OneTime,
                priority: (priority as TaskPriority) ?? TaskPriority.Medium,
                status: (status as TaskStatus) ?? TaskStatus.Pending,

                workflowId: workflowId || null,
                currentStepId: currentStepId || null,

                assignedToId: assignedToId || null,
                assignedRoleId: assignedRoleId || null,
                checklistId: checklistId || null,

                dueDate: parsedDueDate,
                recurrence: recurrence || null,

                createdById: createdById || null,
            },
        });

        return res.status(201).json(created);
    } catch (err) {
        next(err);
    }
};

// GET all tasks by tenantId
export const getTasksByTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const tasks = await prisma.task.findMany({
            where: { tenantId, isDeleted: false },
            orderBy: { createdAt: 'desc' },
        });

        return res.json(tasks);
    } catch (err) {
        next(err);
    }
};

// GET task by tenantId + taskId
export const getTaskById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, taskId } = req.params;

        const task = await prisma.task.findFirst({
            where: { id: taskId, tenantId, isDeleted: false },
        });

        if (!task) return res.status(404).json({ message: 'Task not found' });
        return res.json(task);
    } catch (err) {
        next(err);
    }
};

// UPDATE task by tenantId + taskId
export const updateTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, taskId } = req.params;

        const {
            title,
            description,
            type,
            priority,
            status,
            workflowId,
            currentStepId,
            assignedToId,
            assignedRoleId,
            checklistId,
            dueDate,
            recurrence,
            completedAt,
            isDeleted,
        } = req.body;

        const existing = await prisma.task.findFirst({
            where: { id: taskId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'Task not found' });

        if (!isEnumValue(TaskType, type)) return res.status(400).json({ message: 'Invalid type' });
        if (!isEnumValue(TaskPriority, priority)) return res.status(400).json({ message: 'Invalid priority' });
        if (!isEnumValue(TaskStatus, status)) return res.status(400).json({ message: 'Invalid status' });
        if (!isEnumValue(Recurrence, recurrence)) return res.status(400).json({ message: 'Invalid recurrence' });

        // Validate UUIDs if provided
        if (workflowId && !isValidUuid(workflowId)) return res.status(400).json({ message: 'Invalid workflowId format (UUID expected)' });
        if (currentStepId && !isValidUuid(currentStepId)) return res.status(400).json({ message: 'Invalid currentStepId format (UUID expected)' });
        if (assignedToId && !isValidUuid(assignedToId)) return res.status(400).json({ message: 'Invalid assignedToId format (UUID expected)' });
        if (assignedRoleId && !isValidUuid(assignedRoleId)) return res.status(400).json({ message: 'Invalid assignedRoleId format (UUID expected)' });
        if (checklistId && !isValidUuid(checklistId)) return res.status(400).json({ message: 'Invalid checklistId format (UUID expected)' });

        const parsedDueDate = dueDate !== undefined ? parseDateOnly(dueDate) : undefined;
        if (dueDate !== undefined && !parsedDueDate) {
            return res.status(400).json({ message: 'Invalid dueDate (expected yyyy-mm-dd)' });
        }

        const parsedCompletedAt =
            completedAt !== undefined ? (completedAt ? new Date(completedAt) : null) : undefined;
        if (completedAt !== undefined && completedAt && Number.isNaN(parsedCompletedAt!.getTime())) {
            return res.status(400).json({ message: 'Invalid completedAt' });
        }

        const updated = await prisma.task.update({
            where: { id: taskId },
            data: {
                title: title !== undefined ? String(title).trim() : undefined,
                description: description !== undefined ? (description ? String(description).trim() : null) : undefined,

                type: type !== undefined ? (type as TaskType) : undefined,
                priority: priority !== undefined ? (priority as TaskPriority) : undefined,
                status: status !== undefined ? (status as TaskStatus) : undefined,

                workflowId: workflowId !== undefined ? (workflowId || null) : undefined,
                currentStepId: currentStepId !== undefined ? (currentStepId || null) : undefined,

                assignedToId: assignedToId !== undefined ? (assignedToId || null) : undefined,
                assignedRoleId: assignedRoleId !== undefined ? (assignedRoleId || null) : undefined,
                checklistId: checklistId !== undefined ? (checklistId || null) : undefined,

                dueDate: parsedDueDate !== undefined ? parsedDueDate : undefined,
                recurrence: recurrence !== undefined ? (recurrence || null) : undefined,

                completedAt: parsedCompletedAt !== undefined ? parsedCompletedAt : undefined,
                isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,
                updatedById: (req as any).userId || null,
            } as any,
        });

        return res.json(updated);
    } catch (err) {
        // Catch foreign key violations
        if ((err as any).code === 'P2003') {
            // We can be more specific, but strict P2003 means one of the IDs is not found in the DB
            return res.status(400).json({ message: 'Foreign key constraint violated. One of the provided IDs (workflow, checklist, user, etc.) does not exist.' });
        }
        next(err);
    }
};

// DELETE task (soft) by tenantId + taskId
export const deleteTask = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, taskId } = req.params;

        const existing = await prisma.task.findFirst({
            where: { id: taskId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'Task not found' });

        await prisma.task.update({
            where: { id: taskId },
            data: {
                isDeleted: true,
                deletedById: (req as any).userId || null,
                updatedById: (req as any).userId || null,
            } as any,
        });

        return res.json({ message: 'Task deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

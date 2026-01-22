import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

const isValidUuid = (id: string) => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
};

// CREATE TaskHistory (tenant)
export const createTaskHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const { taskId, stepId, action, comment, actorId } = req.body;

        // actorId: prefer req.userId if present, else take from body
        const actorIdFinal = ((req as any).userId as string | undefined) || actorId;

        if (!taskId) return res.status(400).json({ message: 'taskId is required' });
        if (!action) return res.status(400).json({ message: 'action is required' });
        if (!actorIdFinal) return res.status(400).json({ message: 'actorId is required' });

        if (!isValidUuid(taskId)) return res.status(400).json({ message: 'Invalid taskId format (UUID expected)' });
        if (stepId && !isValidUuid(stepId)) return res.status(400).json({ message: 'Invalid stepId format (UUID expected)' });
        if (!isValidUuid(actorIdFinal)) return res.status(400).json({ message: 'Invalid actorId format (UUID expected)' });

        // Ensure task belongs to same tenant (avoid cross-tenant linking)
        const task = await prisma.task.findFirst({
            where: { id: taskId, tenantId, isDeleted: false },
            select: { id: true },
        });
        if (!task) return res.status(400).json({ message: 'Invalid taskId: task not found for this tenant' });

        // Ensure actor belongs to same tenant
        const actor = await prisma.user.findFirst({
            where: { id: actorIdFinal, tenantId, isDeleted: false },
            select: { id: true },
        });
        if (!actor) return res.status(400).json({ message: 'Invalid actorId: user not found for this tenant' });

        // If stepId provided, ensure it exists (tenant check depends on your WorkflowStep schema; keeping basic existence)
        if (stepId) {
            const step = await prisma.workflowStep.findFirst({
                where: { id: stepId },
                select: { id: true },
            });
            if (!step) return res.status(400).json({ message: 'Invalid stepId: workflow step not found' });
        }

        const created = await prisma.taskHistory.create({
            data: {
                tenantId,
                taskId,
                stepId: stepId || null,
                action: String(action).trim(),
                actorId: actorIdFinal,
                comment: comment ? String(comment).trim() : null,
            },
        });

        return res.status(201).json(created);
    } catch (err: any) {
        if (err?.code === 'P2003') {
            return res.status(400).json({
                message: 'Foreign key constraint violated. Ensure taskId/stepId/actorId exist.',
            });
        }
        next(err);
    }
};

// GET all task history by tenantId
export const getTaskHistoryByTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const history = await prisma.taskHistory.findMany({
            where: { tenantId, isDeleted: false },
            orderBy: { timestamp: 'desc' },
        });

        return res.json(history);
    } catch (err) {
        next(err);
    }
};

// GET task history by tenantId + historyId
export const getTaskHistoryById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, historyId } = req.params;

        const record = await prisma.taskHistory.findFirst({
            where: { id: historyId, tenantId, isDeleted: false },
        });

        if (!record) return res.status(404).json({ message: 'TaskHistory not found' });
        return res.json(record);
    } catch (err) {
        next(err);
    }
};

// UPDATE task history by tenantId + historyId
export const updateTaskHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, historyId } = req.params;
        const { stepId, action, comment, isDeleted } = req.body;

        const existing = await prisma.taskHistory.findFirst({
            where: { id: historyId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'TaskHistory not found' });

        if (stepId && !isValidUuid(stepId)) return res.status(400).json({ message: 'Invalid stepId format (UUID expected)' });

        // If stepId provided, ensure it exists
        if (stepId !== undefined && stepId) {
            const step = await prisma.workflowStep.findFirst({
                where: { id: stepId },
                select: { id: true },
            });
            if (!step) return res.status(400).json({ message: 'Invalid stepId: workflow step not found' });
        }

        const updated = await prisma.taskHistory.update({
            where: { id: historyId },
            data: {
                stepId: stepId !== undefined ? (stepId || null) : undefined,
                action: action !== undefined ? String(action).trim() : undefined,
                comment: comment !== undefined ? (comment ? String(comment).trim() : null) : undefined,
                isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,
                updatedById: (req as any).userId || null,
            } as any,
        });

        return res.json(updated);
    } catch (err: any) {
        if (err?.code === 'P2003') {
            return res.status(400).json({
                message: 'Foreign key constraint violated. Ensure stepId exists.',
            });
        }
        next(err);
    }
};

// DELETE task history (soft) by tenantId + historyId
export const deleteTaskHistory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, historyId } = req.params;

        const existing = await prisma.taskHistory.findFirst({
            where: { id: historyId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'TaskHistory not found' });

        await prisma.taskHistory.update({
            where: { id: historyId },
            data: {
                isDeleted: true,
                deletedById: (req as any).userId || null,
                updatedById: (req as any).userId || null,
            } as any,
        });

        return res.json({ message: 'TaskHistory deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

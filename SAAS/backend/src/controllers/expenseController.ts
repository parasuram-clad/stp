import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';
import { ExpenseStatus } from '@prisma/client';

const isEnumValue = <T extends Record<string, string>>(enm: T, v: any) =>
    v === undefined || v === null || Object.values(enm).includes(v);

const isValidUuid = (id: string) => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
};

const parseAmount = (v: any): string | null => {
    if (v === undefined || v === null || v === '') return null;
    const num = Number(v);
    if (Number.isNaN(num)) return null;
    if (num < 0) return null;
    // Prisma Decimal accepts string
    return num.toFixed(2);
};

// CREATE Expense (tenant)
export const createExpense = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const {
            description,
            amount,
            status,
            taskId,
            checklistId,     // ✅ if added in schema
            checklistItemId, // ✅ if added in schema
            requestedById,
            approvedById,
            approvedAt,
            rejectionReason,
        } = req.body;

        const ctxUserId = (req as any).userId as string | undefined;

        if (!description) return res.status(400).json({ message: 'description is required' });

        const amt = parseAmount(amount);
        if (amt === null) return res.status(400).json({ message: 'amount is required and must be a valid number' });

        if (!isEnumValue(ExpenseStatus, status)) return res.status(400).json({ message: 'Invalid status' });

        // UUID format validation
        if (taskId && !isValidUuid(taskId)) return res.status(400).json({ message: 'Invalid taskId format (UUID expected)' });
        if (checklistId && !isValidUuid(checklistId)) return res.status(400).json({ message: 'Invalid checklistId format (UUID expected)' });
        if (checklistItemId && !isValidUuid(checklistItemId)) return res.status(400).json({ message: 'Invalid checklistItemId format (UUID expected)' });
        if (requestedById && !isValidUuid(requestedById)) return res.status(400).json({ message: 'Invalid requestedById format (UUID expected)' });
        if (approvedById && !isValidUuid(approvedById)) return res.status(400).json({ message: 'Invalid approvedById format (UUID expected)' });

        // Tenant-scoped FK checks (avoid P2003)
        if (taskId) {
            const t = await prisma.task.findFirst({ where: { id: taskId, tenantId, isDeleted: false }, select: { id: true } });
            if (!t) return res.status(400).json({ message: 'Invalid taskId: task not found for this tenant' });
        }

        if (checklistId) {
            const c = await prisma.checklistTemplate.findFirst({
                where: { id: checklistId, tenantId, isDeleted: false },
                select: { id: true },
            });
            if (!c) return res.status(400).json({ message: 'Invalid checklistId: checklist template not found for this tenant' });
        }

        if (checklistItemId) {
            const ci = await prisma.checklistItem.findFirst({
                where: { id: checklistItemId, tenantId, isDeleted: false },
                select: { id: true },
            });
            if (!ci) return res.status(400).json({ message: 'Invalid checklistItemId: checklist item not found for this tenant' });
        }

        // requester/approver must belong to same tenant (if provided)
        const requestedByFinal = requestedById || ctxUserId || null;

        if (requestedByFinal) {
            const u = await prisma.user.findFirst({ where: { id: requestedByFinal, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid requestedById: user not found for this tenant' });
        }

        if (approvedById) {
            const u = await prisma.user.findFirst({ where: { id: approvedById, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid approvedById: user not found for this tenant' });
        }

        const parsedApprovedAt =
            approvedAt !== undefined ? (approvedAt ? new Date(approvedAt) : null) : undefined;
        if (approvedAt !== undefined && approvedAt && Number.isNaN(parsedApprovedAt!.getTime())) {
            return res.status(400).json({ message: 'Invalid approvedAt (date-time expected)' });
        }

        const created = await prisma.expense.create({
            data: {
                tenantId,
                description: String(description).trim(),
                amount: amt, // Decimal string
                status: (status as ExpenseStatus) ?? ExpenseStatus.Pending,

                taskId: taskId || null,

                // ✅ if you added these fields in schema
                checklistId: checklistId || null,
                checklistItemId: checklistItemId || null,

                requestedById: requestedByFinal,
                approvedById: approvedById || null,
                approvedAt: parsedApprovedAt,
                rejectionReason: rejectionReason ? String(rejectionReason).trim() : null,
            } as any, // "as any" helps during schema transition; remove after prisma generate
        });

        return res.status(201).json(created);
    } catch (err: any) {
        if (err?.code === 'P2003') {
            return res.status(400).json({ message: 'Foreign key constraint violated. One of the provided IDs does not exist.' });
        }
        next(err);
    }
};

// GET all Expenses by tenantId
export const getExpensesByTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const expenses = await prisma.expense.findMany({
            where: { tenantId, isDeleted: false },
            orderBy: { createdAt: 'desc' },
            include: { documents: { where: { isDeleted: false }, orderBy: { uploadedAt: 'desc' } } },
        });

        return res.json(expenses);
    } catch (err) {
        next(err);
    }
};

// GET Expense by tenantId + expenseId
export const getExpenseById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, expenseId } = req.params;

        const expense = await prisma.expense.findFirst({
            where: { id: expenseId, tenantId, isDeleted: false },
            include: { documents: { where: { isDeleted: false }, orderBy: { uploadedAt: 'desc' } } },
        });

        if (!expense) return res.status(404).json({ message: 'Expense not found' });
        return res.json(expense);
    } catch (err) {
        next(err);
    }
};

// UPDATE Expense by tenantId + expenseId
export const updateExpense = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, expenseId } = req.params;

        const {
            description,
            amount,
            status,
            taskId,
            checklistId,     // ✅ if added
            checklistItemId, // ✅ if added
            requestedById,
            approvedById,
            approvedAt,
            rejectionReason,
            isDeleted,
        } = req.body;

        const existing = await prisma.expense.findFirst({
            where: { id: expenseId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'Expense not found' });

        if (!isEnumValue(ExpenseStatus, status)) return res.status(400).json({ message: 'Invalid status' });

        // Validate UUID formats
        if (taskId && !isValidUuid(taskId)) return res.status(400).json({ message: 'Invalid taskId format (UUID expected)' });
        if (checklistId && !isValidUuid(checklistId)) return res.status(400).json({ message: 'Invalid checklistId format (UUID expected)' });
        if (checklistItemId && !isValidUuid(checklistItemId)) return res.status(400).json({ message: 'Invalid checklistItemId format (UUID expected)' });
        if (requestedById && !isValidUuid(requestedById)) return res.status(400).json({ message: 'Invalid requestedById format (UUID expected)' });
        if (approvedById && !isValidUuid(approvedById)) return res.status(400).json({ message: 'Invalid approvedById format (UUID expected)' });

        // FK checks
        if (taskId !== undefined && taskId) {
            const t = await prisma.task.findFirst({ where: { id: taskId, tenantId, isDeleted: false }, select: { id: true } });
            if (!t) return res.status(400).json({ message: 'Invalid taskId: task not found for this tenant' });
        }

        if (checklistId !== undefined && checklistId) {
            const c = await prisma.checklistTemplate.findFirst({
                where: { id: checklistId, tenantId, isDeleted: false },
                select: { id: true },
            });
            if (!c) return res.status(400).json({ message: 'Invalid checklistId: checklist template not found for this tenant' });
        }

        if (checklistItemId !== undefined && checklistItemId) {
            const ci = await prisma.checklistItem.findFirst({
                where: { id: checklistItemId, tenantId, isDeleted: false },
                select: { id: true },
            });
            if (!ci) return res.status(400).json({ message: 'Invalid checklistItemId: checklist item not found for this tenant' });
        }

        if (requestedById !== undefined && requestedById) {
            const u = await prisma.user.findFirst({ where: { id: requestedById, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid requestedById: user not found for this tenant' });
        }

        if (approvedById !== undefined && approvedById) {
            const u = await prisma.user.findFirst({ where: { id: approvedById, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid approvedById: user not found for this tenant' });
        }

        const amt = amount !== undefined ? parseAmount(amount) : undefined;
        if (amount !== undefined && amt === null) return res.status(400).json({ message: 'Invalid amount' });

        const parsedApprovedAt =
            approvedAt !== undefined ? (approvedAt ? new Date(approvedAt) : null) : undefined;
        if (approvedAt !== undefined && approvedAt && Number.isNaN(parsedApprovedAt!.getTime())) {
            return res.status(400).json({ message: 'Invalid approvedAt (date-time expected)' });
        }

        const updated = await prisma.expense.update({
            where: { id: expenseId },
            data: {
                description: description !== undefined ? String(description).trim() : undefined,
                amount: amt !== undefined ? amt : undefined,
                status: status !== undefined ? (status as ExpenseStatus) : undefined,

                taskId: taskId !== undefined ? (taskId || null) : undefined,

                // ✅ if you added these fields in schema
                checklistId: checklistId !== undefined ? (checklistId || null) : undefined,
                checklistItemId: checklistItemId !== undefined ? (checklistItemId || null) : undefined,

                requestedById: requestedById !== undefined ? (requestedById || null) : undefined,
                approvedById: approvedById !== undefined ? (approvedById || null) : undefined,
                approvedAt: parsedApprovedAt !== undefined ? parsedApprovedAt : undefined,
                rejectionReason: rejectionReason !== undefined ? (rejectionReason ? String(rejectionReason).trim() : null) : undefined,
                isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,
                updatedById: (req as any).userId || null,
            } as any,
        });

        return res.json(updated);
    } catch (err: any) {
        if (err?.code === 'P2003') {
            return res.status(400).json({ message: 'Foreign key constraint violated. One of the provided IDs does not exist.' });
        }
        next(err);
    }
};

// DELETE Expense (soft) by tenantId + expenseId
export const deleteExpense = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, expenseId } = req.params;

        const existing = await prisma.expense.findFirst({
            where: { id: expenseId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'Expense not found' });

        await prisma.expense.update({
            where: { id: expenseId },
            data: {
                isDeleted: true,
                deletedById: (req as any).userId || null,
                updatedById: (req as any).userId || null,
            },
        });

        return res.json({ message: 'Expense deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

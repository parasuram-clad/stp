import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

const isValidUuid = (id: string) => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
};

// CREATE ExpenseDocument (tenant)
export const createExpenseDocument = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const {
            expenseId,
            fileName,
            filePath,
            fileSize,
            uploadedById,
            taskId,
            updatedById: _updatedById,
            deletedById: _deletedById,
        } = req.body;

        const ctxUserId = (req as any).userId as string | undefined;
        const uploadedByFinal = uploadedById || ctxUserId || null;

        if (!expenseId) return res.status(400).json({ message: 'expenseId is required' });
        if (!fileName) return res.status(400).json({ message: 'fileName is required' });
        if (!filePath) return res.status(400).json({ message: 'filePath is required' });

        if (!isValidUuid(expenseId)) return res.status(400).json({ message: 'Invalid expenseId format (UUID expected)' });
        if (uploadedByFinal && !isValidUuid(uploadedByFinal)) return res.status(400).json({ message: 'Invalid uploadedById format (UUID expected)' });

        if (taskId && !isValidUuid(taskId)) return res.status(400).json({ message: 'Invalid taskId format (UUID expected)' });
        if (_updatedById && !isValidUuid(_updatedById)) return res.status(400).json({ message: 'Invalid updatedById format (UUID expected)' });
        if (_deletedById && !isValidUuid(_deletedById)) return res.status(400).json({ message: 'Invalid deletedById format (UUID expected)' });

        // Expense must exist under same tenant
        const expense = await prisma.expense.findFirst({
            where: { id: expenseId, tenantId, isDeleted: false },
            select: { id: true },
        });
        if (!expense) return res.status(400).json({ message: 'Invalid expenseId: expense not found for this tenant' });

        // Optional FK checks
        if (uploadedByFinal) {
            const u = await prisma.user.findFirst({ where: { id: uploadedByFinal, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid uploadedById: user not found for this tenant' });
        }

        if (taskId) {
            const t = await prisma.task.findFirst({ where: { id: taskId, tenantId, isDeleted: false }, select: { id: true } });
            if (!t) return res.status(400).json({ message: 'Invalid taskId: task not found for this tenant' });
        }

        if (_updatedById) {
            const u = await prisma.user.findFirst({ where: { id: _updatedById, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid updatedById: user not found for this tenant' });
        }

        if (_deletedById) {
            const u = await prisma.user.findFirst({ where: { id: _deletedById, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid deletedById: user not found for this tenant' });
        }

        const created = await prisma.expenseDocument.create({
            data: {
                tenantId,
                expenseId,
                fileName: String(fileName).trim(),
                filePath: String(filePath).trim(),
                fileSize: fileSize !== undefined && fileSize !== null ? Number(fileSize) : null,
                uploadedById: uploadedByFinal,

                // ✅ if you added these fields in schema
                taskId: taskId || null,
                updatedById: _updatedById || null,
                deletedById: _deletedById || null,
            } as any,
        });

        return res.status(201).json(created);
    } catch (err: any) {
        if (err?.code === 'P2003') {
            return res.status(400).json({ message: 'Foreign key constraint violated. One of the provided IDs does not exist.' });
        }
        next(err);
    }
};

// GET all documents by tenantId
export const getExpenseDocumentsByTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const docs = await prisma.expenseDocument.findMany({
            where: { tenantId, isDeleted: false },
            orderBy: { uploadedAt: 'desc' },
        });

        return res.json(docs);
    } catch (err) {
        next(err);
    }
};

// GET documents by tenantId + expenseId
export const getExpenseDocumentsByExpense = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, expenseId } = req.params;

        const docs = await prisma.expenseDocument.findMany({
            where: { tenantId, expenseId, isDeleted: false },
            orderBy: { uploadedAt: 'desc' },
        });

        return res.json(docs);
    } catch (err) {
        next(err);
    }
};

// GET document by tenantId + docId
export const getExpenseDocumentById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, docId } = req.params;

        const doc = await prisma.expenseDocument.findFirst({
            where: { id: docId, tenantId, isDeleted: false },
        });

        if (!doc) return res.status(404).json({ message: 'ExpenseDocument not found' });
        return res.json(doc);
    } catch (err) {
        next(err);
    }
};

// UPDATE document by tenantId + docId
export const updateExpenseDocument = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, docId } = req.params;

        const {
            fileName,
            filePath,
            fileSize,
            uploadedById,
            isDeleted,

            // ✅ if added in schema
            taskId,
            updatedById: _updatedById,
            deletedById: _deletedById,
        } = req.body;

        const existing = await prisma.expenseDocument.findFirst({
            where: { id: docId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'ExpenseDocument not found' });

        // UUID format validation
        if (uploadedById && !isValidUuid(uploadedById)) return res.status(400).json({ message: 'Invalid uploadedById format (UUID expected)' });

        if (taskId && !isValidUuid(taskId)) return res.status(400).json({ message: 'Invalid taskId format (UUID expected)' });
        if (_updatedById && !isValidUuid(_updatedById)) return res.status(400).json({ message: 'Invalid updatedById format (UUID expected)' });
        if (_deletedById && !isValidUuid(_deletedById)) return res.status(400).json({ message: 'Invalid deletedById format (UUID expected)' });

        // FK checks (tenant scoped where applicable)
        if (uploadedById) {
            const u = await prisma.user.findFirst({ where: { id: uploadedById, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid uploadedById: user not found for this tenant' });
        }

        if (taskId !== undefined && taskId) {
            const t = await prisma.task.findFirst({ where: { id: taskId, tenantId, isDeleted: false }, select: { id: true } });
            if (!t) return res.status(400).json({ message: 'Invalid taskId: task not found for this tenant' });
        }

        if (_updatedById) {
            const u = await prisma.user.findFirst({ where: { id: _updatedById, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid updatedById: user not found for this tenant' });
        }

        if (_deletedById) {
            const u = await prisma.user.findFirst({ where: { id: _deletedById, tenantId, isDeleted: false }, select: { id: true } });
            if (!u) return res.status(400).json({ message: 'Invalid deletedById: user not found for this tenant' });
        }

        const updated = await prisma.expenseDocument.update({
            where: { id: docId },
            data: {
                fileName: fileName !== undefined ? String(fileName).trim() : undefined,
                filePath: filePath !== undefined ? String(filePath).trim() : undefined,
                fileSize: fileSize !== undefined ? (fileSize === null ? null : Number(fileSize)) : undefined,
                uploadedById: uploadedById !== undefined ? (uploadedById || null) : undefined,
                isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,

                // ✅ if added in schema
                taskId: taskId !== undefined ? (taskId || null) : undefined,
                updatedById: (req as any).userId || null,
                deletedById: _deletedById !== undefined ? (_deletedById || null) : undefined,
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

// DELETE document (soft) by tenantId + docId
export const deleteExpenseDocument = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, docId } = req.params;

        const existing = await prisma.expenseDocument.findFirst({
            where: { id: docId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'ExpenseDocument not found' });

        await prisma.expenseDocument.update({
            where: { id: docId },
            data: {
                isDeleted: true,
                deletedById: (req as any).userId || null,
                updatedById: (req as any).userId || null,
            },
        });

        return res.json({ message: 'ExpenseDocument deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

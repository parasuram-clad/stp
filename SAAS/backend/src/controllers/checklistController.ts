import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

// CREATE ChecklistTemplate (tenant)
export const createChecklistTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const { templateName, description, categoryId } = req.body;
        const createdById = (req as any).userId as string | undefined;

        if (!templateName) {
            return res.status(400).json({ message: 'templateName is required' });
        }

        const tpl = await prisma.checklistTemplate.create({
            data: {
                tenantId,
                templateName: String(templateName).trim(),
                description: description ? String(description).trim() : null,
                categoryId: categoryId || null,
                createdById: createdById || null,
                updatedById: createdById || null,
            },
        });

        return res.status(201).json(tpl);
    } catch (err) {
        next(err);
    }
};

// GET all templates by tenantId
export const getChecklistTemplatesByTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const templates = await prisma.checklistTemplate.findMany({
            where: { tenantId, isDeleted: false },
            orderBy: { createdAt: 'desc' },
        });

        return res.json(templates);
    } catch (err) {
        next(err);
    }
};

// GET template by tenantId + checklistTemplateId
export const getChecklistTemplateById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, checklistTemplateId } = req.params;

        const template = await prisma.checklistTemplate.findFirst({
            where: { id: checklistTemplateId, tenantId, isDeleted: false },
        });

        if (!template) return res.status(404).json({ message: 'ChecklistTemplate not found' });
        return res.json(template);
    } catch (err) {
        next(err);
    }
};

// UPDATE template by tenantId + checklistTemplateId
export const updateChecklistTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, checklistTemplateId } = req.params;
        const { templateName, description, categoryId, isDeleted } = req.body;

        const existing = await prisma.checklistTemplate.findFirst({
            where: { id: checklistTemplateId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'ChecklistTemplate not found' });

        const updated = await prisma.checklistTemplate.update({
            where: { id: checklistTemplateId },
            data: {
                templateName: templateName !== undefined ? String(templateName).trim() : undefined,
                description:
                    description !== undefined ? (description ? String(description).trim() : null) : undefined,
                categoryId: categoryId !== undefined ? (categoryId || null) : undefined,
                isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,
                updatedById: (req as any).userId || null,
            },
        });

        return res.json(updated);
    } catch (err) {
        next(err);
    }
};

// DELETE template (soft) by tenantId + checklistTemplateId
export const deleteChecklistTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, checklistTemplateId } = req.params;

        const existing = await prisma.checklistTemplate.findFirst({
            where: { id: checklistTemplateId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'ChecklistTemplate not found' });

        await prisma.checklistTemplate.update({
            where: { id: checklistTemplateId },
            data: {
                isDeleted: true,
                deletedById: (req as any).userId || null,
                updatedById: (req as any).userId || null,
            },
        });

        return res.json({ message: 'ChecklistTemplate deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

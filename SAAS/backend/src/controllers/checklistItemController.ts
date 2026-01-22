
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

// CREATE ChecklistItem (tenant)
export const createChecklistItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId: rawTenantId, checklistTemplateId: rawTplId } = req.params;
        const tenantId = rawTenantId?.trim();
        const checklistTemplateId = rawTplId?.trim();

        const { text, isRequired, displayOrder } = req.body;
        const createdById = (req as any).userId as string | undefined;

        console.log('createChecklistItem params:', { tenantId, checklistTemplateId });
        console.log('createChecklistItem body:', { text, isRequired, displayOrder });

        if (!text) {
            return res.status(400).json({ message: 'text is required' });
        }

        // Verify template exists and belongs to tenant
        const template = await prisma.checklistTemplate.findFirst({
            where: { id: checklistTemplateId, tenantId, isDeleted: false },
        });

        console.log('Found template:', template);

        if (!template) {
            // Debugging: Check if template exists at all or in another tenant
            const anyTemplate = await prisma.checklistTemplate.findUnique({
                where: { id: checklistTemplateId }
            });

            if (!anyTemplate) {
                return res.status(404).json({ message: `ChecklistTemplate with ID ${checklistTemplateId} does not exist.` });
            }
            if (anyTemplate.isDeleted) {
                return res.status(404).json({ message: `ChecklistTemplate with ID ${checklistTemplateId} has been deleted.` });
            }
            if (anyTemplate.tenantId !== tenantId) {
                return res.status(404).json({ message: `ChecklistTemplate exists but belongs to a different tenant (Expected: ${tenantId}, Actual: ${anyTemplate.tenantId}).` });
            }

            return res.status(404).json({ message: 'ChecklistTemplate not found (unknown reason)' });
        }

        const newItem = await prisma.checklistItem.create({
            data: {
                tenantId,
                checklistTemplateId,
                text: String(text).trim(),
                isRequired: isRequired !== undefined ? Boolean(isRequired) : false,
                displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
                createdById: createdById || null,
                updatedById: createdById || null,
            },
        });

        return res.status(201).json(newItem);
    } catch (err) {
        next(err);
    }
};

// GET all items for a template
export const getChecklistItems = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, checklistTemplateId } = req.params;

        // Verify template exists and belongs to tenant (optional, but good practice)
        // If we just query `checklistItem` with tenantId and checklistTemplateId it is also safe.

        const items = await prisma.checklistItem.findMany({
            where: {
                tenantId,
                checklistTemplateId,
                isDeleted: false,
            },
            orderBy: { displayOrder: 'asc' },
        });

        return res.json(items);
    } catch (err) {
        next(err);
    }
};

// GET single item
export const getChecklistItemById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, checklistItemId } = req.params;

        const item = await prisma.checklistItem.findFirst({
            where: {
                id: checklistItemId,
                tenantId,
                isDeleted: false,
            },
        });

        if (!item) return res.status(404).json({ message: 'ChecklistItem not found' });
        return res.json(item);
    } catch (err) {
        next(err);
    }
};

// UPDATE item
export const updateChecklistItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, checklistItemId } = req.params;
        const { text, isRequired, displayOrder, isDeleted } = req.body;
        const updatedById = (req as any).userId as string | undefined;

        const existing = await prisma.checklistItem.findFirst({
            where: { id: checklistItemId, tenantId, isDeleted: false },
        });

        if (!existing) return res.status(404).json({ message: 'ChecklistItem not found' });

        const updated = await prisma.checklistItem.update({
            where: { id: checklistItemId },
            data: {
                text: text !== undefined ? String(text).trim() : undefined,
                isRequired: isRequired !== undefined ? Boolean(isRequired) : undefined,
                displayOrder: displayOrder !== undefined ? Number(displayOrder) : undefined,
                isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,
                updatedById: updatedById || null,
            },
        });

        return res.json(updated);
    } catch (err) {
        next(err);
    }
};

// DELETE item (soft)
export const deleteChecklistItem = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, checklistItemId } = req.params;
        const updatedById = (req as any).userId as string | undefined;

        const existing = await prisma.checklistItem.findFirst({
            where: { id: checklistItemId, tenantId, isDeleted: false },
        });

        if (!existing) return res.status(404).json({ message: 'ChecklistItem not found' });

        await prisma.checklistItem.update({
            where: { id: checklistItemId },
            data: {
                isDeleted: true,
                updatedById: updatedById || null,
                deletedById: updatedById || null,
            },
        });

        return res.json({ message: 'ChecklistItem deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

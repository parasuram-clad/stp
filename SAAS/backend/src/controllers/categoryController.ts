import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';



// CREATE Category (tenant)
export const createCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;

        const { key, categoryName } = req.body;
        const createdById = (req as any).userId as string | undefined;

        if (!key || !categoryName) {
            return res.status(400).json({ message: 'key and categoryName are required' });
        }

        const category = await prisma.category.create({
            data: {
                tenantId,
                key: String(key).trim(),
                categoryName: String(categoryName).trim(),
                createdById: createdById || null,
                updatedById: createdById || null,
            },
        });

        return res.status(201).json(category);
    } catch (err: any) {
        if (err?.code === 'P2002') {
            // @@unique([tenantId, key])
            return res.status(409).json({ message: 'Category key already exists for this tenant' });
        }
        if (err?.status === 403) {
            return res.status(403).json({ message: err.message });
        }
        next(err);
    }
};

// GET all Categories by tenantId
export const getCategoriesByTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;


        const categories = await prisma.category.findMany({
            where: { tenantId, isDeleted: false },
            orderBy: { createdAt: 'desc' },
        });

        return res.json(categories);
    } catch (err: any) {
        if (err?.status === 403) return res.status(403).json({ message: err.message });
        next(err);
    }
};

// GET Category by tenantId + categoryId
export const getCategoryById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, categoryId } = req.params;

        const category = await prisma.category.findFirst({
            where: { id: categoryId, tenantId, isDeleted: false },
        });

        if (!category) return res.status(404).json({ message: 'Category not found' });
        return res.json(category);
    } catch (err: any) {
        if (err?.status === 403) return res.status(403).json({ message: err.message });
        next(err);
    }
};

// UPDATE Category by tenantId + categoryId
export const updateCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, categoryId } = req.params;

        const { key, categoryName, isDeleted } = req.body;

        // Ensure exists first
        const existing = await prisma.category.findFirst({
            where: { id: categoryId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'Category not found' });

        const updated = await prisma.category.update({
            where: { id: categoryId },
            data: {
                key: key !== undefined ? String(key).trim() : undefined,
                categoryName: categoryName !== undefined ? String(categoryName).trim() : undefined,
                isDeleted: isDeleted !== undefined ? Boolean(isDeleted) : undefined,
                updatedById: (req as any).userId || null,
            },
        });

        return res.json(updated);
    } catch (err: any) {
        if (err?.code === 'P2002') {
            return res.status(409).json({ message: 'Category key already exists for this tenant' });
        }
        if (err?.status === 403) return res.status(403).json({ message: err.message });
        next(err);
    }
};

// DELETE Category (soft) by tenantId + categoryId
export const deleteCategory = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId, categoryId } = req.params;

        const existing = await prisma.category.findFirst({
            where: { id: categoryId, tenantId, isDeleted: false },
        });
        if (!existing) return res.status(404).json({ message: 'Category not found' });

        await prisma.category.update({
            where: { id: categoryId },
            data: {
                isDeleted: true,
                deletedById: (req as any).userId || null,
                updatedById: (req as any).userId || null,
            },
        });

        return res.json({ message: 'Category soft deleted' });
    } catch (err: any) {
        if (err?.status === 403) return res.status(403).json({ message: err.message });
        next(err);
    }
};

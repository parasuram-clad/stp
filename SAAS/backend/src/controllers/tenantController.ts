// SAAS\backend\src\controllers\tenantController.ts

import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

/**
 * ==========================================================
 * PLATFORM (SuperAdmin) — Tenant (Organization) CRUD
 * Mounted via routes like:
 *  POST   /api/tenant/platform
 *  GET    /api/tenant/platform
 *  GET    /api/tenant/platform/:id
 *  GET    /api/tenant/platform/by-code/:code
 *  PATCH  /api/tenant/platform/:id
 *  DELETE /api/tenant/platform/:id
 * ==========================================================
 */

// Create tenant (SuperAdmin)
export const createTenantPlatform = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { name, code, status } = req.body;

        if (!name || !code) {
            return res.status(400).json({ message: 'name and code are required' });
        }

        const tenant = await prisma.tenant.create({
            data: {
                name: String(name).trim(),
                code: String(code).trim().toLowerCase(),
                status: status || 'Active',
            },
        });

        return res.status(201).json(tenant);
    } catch (err: any) {
        if (err?.code === 'P2002') {
            return res.status(409).json({ message: 'Tenant code already exists' });
        }
        next(err);
    }
};

// Get all tenants (SuperAdmin)
export const getTenantsPlatform = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { search, status, includeDeleted } = req.query as any;

        const tenants = await prisma.tenant.findMany({
            where: {
                ...(includeDeleted === 'true' ? {} : { isDeleted: false }),
                ...(status ? { status } : {}),
                ...(search
                    ? {
                        OR: [
                            { name: { contains: String(search), mode: 'insensitive' } },
                            { code: { contains: String(search), mode: 'insensitive' } },
                        ],
                    }
                    : {}),
            },
            orderBy: { createdAt: 'desc' },
        });

        return res.json(tenants);
    } catch (err) {
        next(err);
    }
};

// Get tenant by ID (SuperAdmin)
export const getTenantByIdPlatform = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenant = await prisma.tenant.findFirst({
            where: { id: req.params.id, isDeleted: false },
        });

        if (!tenant) return res.status(404).json({ message: 'Tenant not found' });

        return res.json(tenant);
    } catch (err) {
        next(err);
    }
};

// Get tenant by CODE (SuperAdmin)
export const getTenantByCodePlatform = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const code = String(req.params.code).trim().toLowerCase();

        const tenant = await prisma.tenant.findFirst({
            where: { code, isDeleted: false },
        });

        if (!tenant) return res.status(404).json({ message: 'Tenant not found' });

        return res.json(tenant);
    } catch (err) {
        next(err);
    }
};

// Update tenant (SuperAdmin)
export const updateTenantPlatform = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data: any = { ...(req.body || {}) };

        // avoid updating system-managed fields
        delete data.id;
        delete data.createdAt;
        delete data.updatedAt;

        // If status or isDeleted are present, they will be updated (data is `any`).
        // Optionally validate status enum here if wanted, but Prisma will error if invalid enum value.

        if (data.code) data.code = String(data.code).trim().toLowerCase();

        const updated = await prisma.tenant.updateMany({
            where: { id: req.params.id }, // ID only, to allow restoring soft-deleted record
            data,
        });

        if (updated.count === 0) return res.status(404).json({ message: 'Tenant not found' });

        const tenant = await prisma.tenant.findUnique({ where: { id: req.params.id } });
        return res.json(tenant);
    } catch (err: any) {
        if (err?.code === 'P2002') {
            return res.status(409).json({ message: 'Tenant code already exists' });
        }
        next(err);
    }
};

// Soft delete tenant (SuperAdmin)
export const deleteTenantPlatform = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const deleted = await prisma.tenant.updateMany({
            where: { id: req.params.id, isDeleted: false },
            data: { isDeleted: true, status: 'Suspended' },
        });

        if (deleted.count === 0) return res.status(404).json({ message: 'Tenant not found' });

        return res.json({ message: 'Tenant is soft deleted successfully..' });
    } catch (err) {
        next(err);
    }
};

/**
 * ==========================================================
 * TENANT SELF-SERVICE (Tenant scope) — used by Tenant users
 * Mounted via routes like:
 *  GET   /api/tenant/me
 *  GET   /api/tenant/modules
 *  PATCH /api/tenant/modules
 *  GET   /api/tenant/features
 *  PATCH /api/tenant/features
 * ==========================================================
 */

export const getCurrentTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId missing in request context' });

        const tenant = await prisma.tenant.findFirst({
            where: { id: tenantId, isDeleted: false },
        });

        return res.json(tenant);
    } catch (err) {
        next(err);
    }
};

export const getTenantModules = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId missing in request context' });

        const modules = await prisma.tenantModule.findMany({
            where: { tenantId },
            include: { module: true },
        });

        return res.json(modules.map((m: any) => ({ key: m.module.key, name: m.module.name, enabled: m.enabled })));
    } catch (err) {
        next(err);
    }
};

export const updateTenantModules = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId missing in request context' });

        const updates: { moduleKey: string; enabled: boolean }[] = req.body;

        if (!Array.isArray(updates)) {
            return res.status(400).json({ message: 'Body must be an array of { moduleKey, enabled }' });
        }

        const results: { moduleKey: string; enabled: boolean }[] = [];

        for (const upd of updates) {
            if (!upd?.moduleKey) continue;

            const mod = await prisma.module.findUnique({
                where: { key: String(upd.moduleKey).trim() },
            });

            if (!mod) continue;

            const tm = await prisma.tenantModule.upsert({
                where: { tenantId_moduleId: { tenantId, moduleId: mod.id } },
                create: { tenantId, moduleId: mod.id, enabled: !!upd.enabled },
                update: { enabled: !!upd.enabled },
            });

            results.push({ moduleKey: mod.key, enabled: tm.enabled });
        }

        return res.json(results);
    } catch (err) {
        next(err);
    }
};

export const getTenantFeatures = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId missing in request context' });

        const features = await prisma.tenantFeature.findMany({
            where: { tenantId },
            include: { feature: true },
        });

        return res.json(features.map((f: any) => ({ key: f.feature.key, name: f.feature.name, enabled: f.enabled })));
    } catch (err) {
        next(err);
    }
};

export const updateTenantFeatures = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId missing in request context' });

        const updates: { featureKey: string; enabled: boolean }[] = req.body;

        if (!Array.isArray(updates)) {
            return res.status(400).json({ message: 'Body must be an array of { featureKey, enabled }' });
        }

        const results: { featureKey: string; enabled: boolean }[] = [];

        for (const upd of updates) {
            if (!upd?.featureKey) continue;

            const feat = await prisma.feature.findUnique({
                where: { key: String(upd.featureKey).trim() },
            });

            if (!feat) continue;

            const tf = await prisma.tenantFeature.upsert({
                where: { tenantId_featureId: { tenantId, featureId: feat.id } },
                create: { tenantId, featureId: feat.id, enabled: !!upd.enabled },
                update: { enabled: !!upd.enabled },
            });

            results.push({ featureKey: feat.key, enabled: tf.enabled });
        }

        return res.json(results);
    } catch (err) {
        next(err);
    }
};

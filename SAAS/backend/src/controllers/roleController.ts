import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';
import { RoleScope, Prisma } from '@prisma/client';

// Helper
const isPrismaUniqueError = (err: any) => err?.code === 'P2002';
const isPrismaNotFoundError = (err: any) => err?.code === 'P2025';

// ------------------------------
// TENANT ROLES (Role table, scope=TENANT)
// Primary routes take tenantId in path params:
//  - GET    /api/roles/tenant/:tenantId
//  - POST   /api/roles/tenant/:tenantId
//  - GET    /api/roles/tenant/:tenantId/:id
//  - PATCH  /api/roles/tenant/:tenantId/:id
//  - DELETE /api/roles/tenant/:tenantId/:id
// ------------------------------

/**
 * GET /api/roles/tenant/:tenantId
 * Get all roles for a tenant
 */
export const getRoles = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });

        const roles = await prisma.role.findMany({
            where: {
                tenantId,
                scope: RoleScope.TENANT,
                isDeleted: false,
            },
            orderBy: [{ level: 'asc' }, { createdAt: 'asc' }],
        });

        return res.json(roles);
    } catch (err) {
        next(err);
    }
};

/**
 * POST /api/roles/tenant/:tenantId
 * Create role under a tenant
 */
export const createRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        const { userId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });

        const { key, name, description, level, parentRoleId } = req.body ?? {};
        if (!key || !name) return res.status(400).json({ message: 'key and name are required' });

        const role = await prisma.role.create({
            data: {
                scope: RoleScope.TENANT,
                tenantId,
                key: String(key).trim(),
                name: String(name).trim(),
                description: description ? String(description).trim() : null,
                level: typeof level === 'number' ? level : 1,
                parentRoleId: parentRoleId ?? null,
                isSystem: false,
                createdById: userId ?? null,
                updatedById: userId ?? null,
                // deletedById stays null on create
            },
        });

        return res.status(201).json(role);
    } catch (err: any) {
        if (isPrismaUniqueError(err)) {
            return res.status(409).json({ message: 'Role key already exists for this tenant' });
        }
        next(err);
    }
};

/**
 * GET /api/roles/tenant/:tenantId/:id
 * Get a role by id under a tenant
 */
export const getRoleById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        const id = String(req.params.id || '').trim();

        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });
        if (!id) return res.status(400).json({ message: 'roleId is required' });

        const role = await prisma.role.findFirst({
            where: {
                id,
                tenantId,
                scope: RoleScope.TENANT,
                isDeleted: false,
            },
        });

        if (!role) return res.status(404).json({ message: 'Role not found' });
        return res.json(role);
    } catch (err) {
        next(err);
    }
};

/**
 * PATCH /api/roles/tenant/:tenantId/:id
 * Update a role under a tenant
 */
export const updateRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        const id = String(req.params.id || '').trim();
        const { userId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });
        if (!id) return res.status(400).json({ message: 'roleId is required' });

        const existing = await prisma.role.findFirst({
            where: { id, tenantId, scope: RoleScope.TENANT, isDeleted: false },
            select: { id: true, isSystem: true },
        });

        if (!existing) return res.status(404).json({ message: 'Role not found' });
        if (existing.isSystem) return res.status(403).json({ message: 'System role cannot be updated' });

        const body = req.body ?? {};

        // Use UncheckedUpdateInput so FK scalars like parentRoleId are always accepted
        const data: Prisma.RoleUncheckedUpdateInput = {};

        if (body.key !== undefined) data.key = String(body.key).trim();
        if (body.name !== undefined) data.name = String(body.name).trim();
        if (body.description !== undefined) data.description = body.description ? String(body.description).trim() : null;
        if (body.level !== undefined) data.level = Number(body.level);

        // ✅ present in your schema: parentRoleId String?
        if (body.parentRoleId !== undefined) data.parentRoleId = body.parentRoleId ?? null;

        data.updatedById = userId ?? null;

        const role = await prisma.role.update({
            where: { id },
            data,
        });

        return res.json(role);
    } catch (err: any) {
        if (isPrismaUniqueError(err)) {
            return res.status(409).json({ message: 'Role key already exists for this tenant' });
        }
        if (isPrismaNotFoundError(err)) {
            return res.status(404).json({ message: 'Role not found' });
        }
        next(err);
    }
};

/**
 * DELETE /api/roles/tenant/:tenantId/:id
 * Soft delete a role under a tenant
 */
export const deleteRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        const id = String(req.params.id || '').trim();
        const { userId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });
        if (!id) return res.status(400).json({ message: 'roleId is required' });

        const existing = await prisma.role.findFirst({
            where: { id, tenantId, scope: RoleScope.TENANT, isDeleted: false },
            select: { id: true, isSystem: true },
        });

        if (!existing) return res.status(404).json({ message: 'Role not found' });
        if (existing.isSystem) return res.status(403).json({ message: 'System role cannot be deleted' });

        const data: Prisma.RoleUncheckedUpdateInput = {
            isDeleted: true,
            deletedAt: new Date(),
            deletedById: userId ?? null,
            updatedById: userId ?? null,
        };

        await prisma.role.update({
            where: { id },
            data,
        });

        return res.json({ message: 'Role is soft deleted successfully.' });
    } catch (err) {
        next(err);
    }
};

// --------------------------------------------------------------------
// BACKWARD COMPATIBILITY (Optional)
//  - GET  /api/roles?tenantId=...
//  - POST /api/roles?tenantId=...
// --------------------------------------------------------------------

export const getRolesFromQueryTenantId = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String((req.query.tenantId as string) || '').trim();
        if (!tenantId) return res.status(400).json({ message: 'tenantId is required in query' });

        const roles = await prisma.role.findMany({
            where: {
                tenantId,
                scope: RoleScope.TENANT,
                isDeleted: false,
            },
            orderBy: [{ level: 'asc' }, { createdAt: 'asc' }],
        });

        return res.json(roles);
    } catch (err) {
        next(err);
    }
};

export const createRoleFromQueryTenantId = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String((req.query.tenantId as string) || '').trim();
        const { userId } = req as any;

        if (!tenantId) return res.status(400).json({ message: 'tenantId is required in query' });

        const { key, name, description, level, parentRoleId } = req.body ?? {};
        if (!key || !name) return res.status(400).json({ message: 'key and name are required' });

        const role = await prisma.role.create({
            data: {
                scope: RoleScope.TENANT,
                tenantId,
                key: String(key).trim(),
                name: String(name).trim(),
                description: description ? String(description).trim() : null,
                level: typeof level === 'number' ? level : 1,
                parentRoleId: parentRoleId ?? null,
                isSystem: false,
                createdById: userId ?? null,
                updatedById: userId ?? null,
            },
        });

        return res.status(201).json(role);
    } catch (err: any) {
        if (isPrismaUniqueError(err)) {
            return res.status(409).json({ message: 'Role key already exists for this tenant' });
        }
        next(err);
    }
};

// ------------------------------
// PLATFORM ROLES (platform_roles table)
// ------------------------------

export const getPlatformRoles = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const roles = await prisma.platformRole.findMany({
            where: { isDeleted: false },
            orderBy: [{ createdAt: 'asc' }],
        });
        return res.json(roles);
    } catch (err) {
        next(err);
    }
};

export const createPlatformRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { key, name, description } = req.body ?? {};
        if (!key || !name) return res.status(400).json({ message: 'key and name are required' });

        const role = await prisma.platformRole.create({
            data: {
                key: String(key).trim(),
                name: String(name).trim(),
                description: description ? String(description).trim() : null,
                isSystem: false,
            },
        });

        return res.status(201).json(role);
    } catch (err: any) {
        if (isPrismaUniqueError(err)) return res.status(409).json({ message: 'Platform role key already exists' });
        next(err);
    }
};

export const getPlatformRoleById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = String(req.params.id || '').trim();
        if (!id) return res.status(400).json({ message: 'roleId is required' });

        const role = await prisma.platformRole.findFirst({
            where: { id, isDeleted: false },
        });

        if (!role) return res.status(404).json({ message: 'Platform role not found' });
        return res.json(role);
    } catch (err) {
        next(err);
    }
};

export const updatePlatformRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = String(req.params.id || '').trim();
        if (!id) return res.status(400).json({ message: 'roleId is required' });

        const existing = await prisma.platformRole.findFirst({
            where: { id, isDeleted: false },
            select: { id: true, isSystem: true },
        });

        if (!existing) return res.status(404).json({ message: 'Platform role not found' });
        if (existing.isSystem) return res.status(403).json({ message: 'System platform role cannot be updated' });

        const body = req.body ?? {};
        const data: any = {};
        if (body.key !== undefined) data.key = String(body.key).trim();
        if (body.name !== undefined) data.name = String(body.name).trim();
        if (body.description !== undefined) data.description = body.description ? String(body.description).trim() : null;

        const role = await prisma.platformRole.update({ where: { id }, data });
        return res.json(role);
    } catch (err: any) {
        if (isPrismaUniqueError(err)) return res.status(409).json({ message: 'Platform role key already exists' });
        if (isPrismaNotFoundError(err)) return res.status(404).json({ message: 'Platform role not found' });
        next(err);
    }
};

export const deletePlatformRole = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const id = String(req.params.id || '').trim();
        if (!id) return res.status(400).json({ message: 'roleId is required' });

        const existing = await prisma.platformRole.findFirst({
            where: { id, isDeleted: false },
            select: { id: true, isSystem: true },
        });

        if (!existing) return res.status(404).json({ message: 'Platform role not found' });
        if (existing.isSystem) return res.status(403).json({ message: 'System platform role cannot be deleted' });

        await prisma.platformRole.update({
            where: { id },
            data: { isDeleted: true },
        });

        return res.json({ message: 'Platform role is soft deleted successfully.' });
    } catch (err) {
        next(err);
    }
};

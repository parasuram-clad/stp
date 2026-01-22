// SAAS\backend\src\controllers\userController.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';
import { hashPassword } from '../utils/password';

const isUniqueError = (err: any) => err?.code === 'P2002';

// ---------------------------------------------
// TENANT USERS (table: users)
// ---------------------------------------------

// 1) GET /api/users/tenant/:tenantId
export const getTenantUsersByTenantId = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });

        const users = await prisma.user.findMany({
            where: { tenantId, isDeleted: false },
            orderBy: { createdAt: 'desc' },
        });

        return res.json(users);
    } catch (err) {
        next(err);
    }
};

// 2) GET /api/users/tenant/:tenantId/:userId
export const getTenantUserById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        const userId = String(req.params.userId || '').trim();

        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });
        if (!userId) return res.status(400).json({ message: 'userId is required' });

        const user = await prisma.user.findFirst({
            where: { id: userId, tenantId, isDeleted: false },
        });

        if (!user) return res.status(404).json({ message: 'Tenant user not found' });
        return res.json(user);
    } catch (err) {
        next(err);
    }
};

// 3) POST /api/users/tenant/:tenantId
export const createTenantUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });

        const { name, email, password, contactNo, biometricId, isActive, roleId } = req.body ?? {};

        if (!name || !email || !password || !roleId) {
            return res.status(400).json({ message: 'name, email, password, roleId are required' });
        }

        // validate tenant role exists (roles table)
        const role = await prisma.role.findFirst({
            where: { id: String(roleId), tenantId, isDeleted: false },
            select: { id: true },
        });

        if (!role) return res.status(400).json({ message: 'Invalid roleId for this tenant' });

        const hashed = await hashPassword(String(password));

        const user = await prisma.user.create({
            data: {
                tenantId,
                name: String(name).trim(),
                email: String(email).trim().toLowerCase(),
                password: hashed,
                contactNo: contactNo ?? null,
                biometricId: biometricId ?? null,
                isActive: isActive === undefined ? true : Boolean(isActive),
                resetRequired: true,

                // create membership with roleId
                memberships: {
                    create: {
                        tenantId,
                        roleId,
                        status: 'Active',
                    },
                },
            },
        });

        return res.status(201).json(user);
    } catch (err: any) {
        if (isUniqueError(err)) {
            return res.status(409).json({ message: 'Email or biometricId already exists' });
        }
        next(err);
    }
};

// 4) PATCH /api/users/tenant/:tenantId/:userId
export const updateTenantUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        const userId = String(req.params.userId || '').trim();
        const requestUserId = (req as any).userId as string | undefined;

        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });
        if (!userId) return res.status(400).json({ message: 'userId is required' });

        // ensure user exists and not deleted
        const exists = await prisma.user.findFirst({
            where: { id: userId, tenantId, isDeleted: false },
            select: { id: true },
        });
        if (!exists) return res.status(404).json({ message: 'Tenant user not found' });

        const body = req.body ?? {};
        const data: any = {};

        if (body.name !== undefined) data.name = String(body.name).trim();
        if (body.email !== undefined) data.email = String(body.email).trim().toLowerCase();
        if (body.contactNo !== undefined) data.contactNo = body.contactNo ?? null;
        if (body.biometricId !== undefined) data.biometricId = body.biometricId ?? null;
        if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
        if (body.resetRequired !== undefined) data.resetRequired = Boolean(body.resetRequired);

        if (body.password) {
            data.password = await hashPassword(String(body.password));
            if (data.resetRequired === undefined) data.resetRequired = false;
        }

        // if roleId is provided, validate it belongs to this tenant
        if (body.roleId !== undefined) {
            const role = await prisma.role.findFirst({
                where: { id: String(body.roleId), tenantId, isDeleted: false },
                select: { id: true },
            });
            if (!role) return res.status(400).json({ message: 'Invalid roleId for this tenant' });
        }

        data.updatedById = requestUserId || null;

        // update user (scalar fields)
        await prisma.user.update({
            where: { id: userId },
            data,
        });

        // update membership roleId if roleId changed
        if (body.roleId !== undefined) {
            await prisma.membership.updateMany({
                where: { userId, tenantId, isDeleted: false },
                data: { roleId: body.roleId },
            });
        }

        const user = await prisma.user.findFirst({
            where: { id: userId, tenantId, isDeleted: false },
        });

        return res.json(user);
    } catch (err: any) {
        if (isUniqueError(err)) {
            return res.status(409).json({ message: 'Email or biometricId already exists' });
        }
        next(err);
    }
};

// 5) DELETE /api/users/tenant/:tenantId/:userId
export const deleteTenantUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const tenantId = String(req.params.tenantId || '').trim();
        const userId = String(req.params.userId || '').trim();
        const requestUserId = (req as any).userId as string | undefined;

        if (!tenantId) return res.status(400).json({ message: 'tenantId is required' });
        if (!userId) return res.status(400).json({ message: 'userId is required' });

        const exists = await prisma.user.findFirst({
            where: { id: userId, tenantId, isDeleted: false },
            select: { id: true },
        });

        if (!exists) return res.status(404).json({ message: 'Tenant user not found' });

        await prisma.user.update({
            where: { id: userId },
            data: {
                isDeleted: true,
                deletedById: requestUserId || null,
                updatedById: requestUserId || null,
            },
        });

        return res.json({ message: 'Tenant user deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

// ---------------------------------------------
// PLATFORM USERS (table: platform_users)
// ---------------------------------------------

// 6) GET /api/users/platform
export const getPlatformUsers = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const users = await prisma.platformUser.findMany({
            where: { isDeleted: false },
            orderBy: { createdAt: 'desc' },
        });

        return res.json(users);
    } catch (err) {
        next(err);
    }
};

// 7) GET /api/users/platform/:platformUserId
export const getPlatformUserById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const platformUserId = String(req.params.platformUserId || '').trim();
        if (!platformUserId) return res.status(400).json({ message: 'platformUserId is required' });

        const user = await prisma.platformUser.findFirst({
            where: { id: platformUserId, isDeleted: false },
        });

        if (!user) return res.status(404).json({ message: 'Platform user not found' });
        return res.json(user);
    } catch (err) {
        next(err);
    }
};

// 8) POST /api/users/platform
export const createPlatformUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { name, email, password, isActive, roleId } = req.body ?? {};

        if (!name || !email || !password || !roleId) {
            return res.status(400).json({ message: 'name, email, password, roleId are required' });
        }

        // validate role exists and is not deleted
        const role = await prisma.platformRole.findFirst({
            where: { id: String(roleId), isDeleted: false },
            select: { id: true },
        });

        if (!role) return res.status(400).json({ message: 'Invalid roleId' });

        const hashed = await hashPassword(String(password));

        const user = await prisma.platformUser.create({
            data: {
                name: String(name).trim(),
                email: String(email).trim().toLowerCase(),
                password: hashed,
                isActive: isActive === undefined ? true : Boolean(isActive),
                resetRequired: true,
                role: { connect: { id: roleId } },
            } as any,
        });

        return res.status(201).json(user);
    } catch (err: any) {
        if (isUniqueError(err)) {
            return res.status(409).json({ message: 'Platform user email already exists' });
        }
        next(err);
    }
};

// 9) PATCH /api/users/platform/:platformUserId
export const updatePlatformUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const platformUserId = String(req.params.platformUserId || '').trim();
        if (!platformUserId) return res.status(400).json({ message: 'platformUserId is required' });

        // ensure platform user exists and not deleted
        const exists = await prisma.platformUser.findFirst({
            where: { id: platformUserId, isDeleted: false },
            select: { id: true },
        });
        if (!exists) return res.status(404).json({ message: 'Platform user not found' });

        const body = req.body ?? {};
        const data: any = {};

        if (body.name !== undefined) data.name = String(body.name).trim();
        if (body.email !== undefined) data.email = String(body.email).trim().toLowerCase();
        if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
        if (body.resetRequired !== undefined) data.resetRequired = Boolean(body.resetRequired);

        if (body.password) {
            data.password = await hashPassword(String(body.password));
            if (data.resetRequired === undefined) data.resetRequired = false;
        }

        // if roleId is provided, validate & connect (nested write allowed in update())
        if (body.roleId !== undefined) {
            const role = await prisma.platformRole.findFirst({
                where: { id: String(body.roleId), isDeleted: false },
                select: { id: true },
            });
            if (!role) return res.status(400).json({ message: 'Invalid roleId' });

            data.role = { connect: { id: body.roleId } };
        }

        // ✅ use update(), not updateMany() (updateMany can't do nested role connect)
        const user = await prisma.platformUser.update({
            where: { id: platformUserId },
            data,
        });

        return res.json(user);
    } catch (err: any) {
        if (isUniqueError(err)) {
            return res.status(409).json({ message: 'Platform user email already exists' });
        }
        next(err);
    }
};

// 10) DELETE /api/users/platform/:platformUserId
export const deletePlatformUser = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const platformUserId = String(req.params.platformUserId || '').trim();
        if (!platformUserId) return res.status(400).json({ message: 'platformUserId is required' });

        const deleted = await prisma.platformUser.updateMany({
            where: { id: platformUserId, isDeleted: false },
            data: { isDeleted: true },
        });

        if (deleted.count === 0) return res.status(404).json({ message: 'Platform user not found' });

        return res.json({ message: 'Platform user deleted (soft)' });
    } catch (err) {
        next(err);
    }
};

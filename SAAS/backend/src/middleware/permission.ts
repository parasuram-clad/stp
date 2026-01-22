// SAAS\backend\src\middleware\permission.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';
import { PermissionAction } from "@prisma/client";
import { RoleScope } from '@prisma/client';

/**
 * Middleware to check if the authenticated user has a specific permission.
 * Usage: requirePermission('TASKS', 'READ')
 */
export const requirePermission = (moduleKey: string, action: PermissionAction) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { userId, tenantId, membershipId, scope } = req as any;

            // Only TENANT users should be validated here
            if (scope !== RoleScope.TENANT) {
                return res.status(403).json({ error: 'Forbidden: tenant access required' });
            }

            if (!userId || !tenantId || !membershipId) {
                return res.status(401).json({ error: 'Unauthenticated' });
            }

            // 1) Find permission record
            const permission = await prisma.permission.findFirst({
                where: {
                    module: { key: moduleKey },
                    action,
                    isDeleted: false,
                },
                select: { id: true },
            });

            if (!permission) {
                return res.status(403).json({ error: 'Permission not defined' });
            }

            // 2) Get the user's membership (already checked in authMiddleware, but re-check lightweight)
            const membership = await prisma.membership.findFirst({
                where: {
                    id: membershipId,
                    tenantId,
                    userId,
                    isDeleted: false,
                    status: 'Active',
                },
                select: { roleId: true },
            });

            if (!membership) {
                return res.status(403).json({ error: 'Membership invalid or inactive' });
            }

            // 3) Check rolePermission for THAT ROLE
            const rolePerm = await prisma.rolePermission.findFirst({
                where: {
                    tenantId,
                    roleId: membership.roleId,
                    permissionId: permission.id,
                    allowed: true,
                    isDeleted: false,
                    role: { isDeleted: false },
                },
                select: { id: true },
            });

            if (!rolePerm) {
                return res.status(403).json({ error: 'Forbidden: missing permission' });
            }

            return next();
        } catch (err) {
            next(err);
        }
    };
};

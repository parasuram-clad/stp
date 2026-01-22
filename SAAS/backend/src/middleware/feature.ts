// SAAS\backend\src\middleware\feature.ts
import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

/**
 * Middleware to enforce a tenant feature flag.
 * Usage: requireFeature('EXPORT_EXCEL')
 */
export const requireFeature = (featureKey: string) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { tenantId, scope } = req as any;

            if (scope !== 'TENANT') {
                return res.status(403).json({ error: 'Forbidden: tenant access required' });
            }

            if (!tenantId) {
                return res.status(401).json({ error: 'Unauthenticated' });
            }

            const tenantFeature = await prisma.tenantFeature.findFirst({
                where: {
                    tenantId,
                    feature: { key: featureKey },
                    enabled: true,
                    isDeleted: false,
                },
                select: { id: true },
            });

            if (!tenantFeature) {
                return res.status(403).json({ error: `Feature ${featureKey} not enabled for this tenant` });
            }

            return next();
        } catch (err) {
            next(err);
        }
    };
};

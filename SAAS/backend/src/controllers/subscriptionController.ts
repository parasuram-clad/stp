import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';

export const getMySubscription = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req;
        // Get active subscription
        const sub = await prisma.subscription.findFirst({
            where: { tenantId: tenantId!, status: 'Active' },
            include: { plan: true }
        });
        if (!sub) {
            // Try to find any subscription (e.g. trialing)
            const anySub = await prisma.subscription.findFirst({
                where: { tenantId: tenantId! },
                orderBy: { createdAt: 'desc' },
                include: { plan: true }
            });
            if (!anySub) return res.status(404).json({ error: 'No subscription found' });
            return res.json(anySub);
        }
        res.json(sub);
    } catch (err) {
        next(err);
    }
};

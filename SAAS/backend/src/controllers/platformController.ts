import { Request, Response, NextFunction } from 'express';
import { prisma } from '../db/prisma';
import { signPlatformJwt } from '../utils/jwt';
import { comparePassword } from '../utils/password';

export const platformLogin = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email, password } = req.body;
        const admin = await prisma.platformUser.findUnique({
            where: { email },
            include: { role: true }
        });
        if (!admin) return res.status(401).json({ error: 'Invalid credentials' });
        const ok = await comparePassword(password, admin.password);
        if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

        const token = signPlatformJwt({
            platformUserId: admin.id,
            roleId: admin.roleId,
            roleKey: admin.role.key
        });
        res.json({ accessToken: token });
    } catch (err) {
        next(err);
    }
};

export const createTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { name, code } = req.body;
        const tenant = await prisma.tenant.create({
            data: { name, code },
        });
        res.status(201).json(tenant);
    } catch (err) {
        next(err);
    }
};

export const getAllTenants = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const tenants = await prisma.tenant.findMany();
        res.json(tenants);
    } catch (err) {
        next(err);
    }
};

export const getTenantById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;
        const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
        if (!tenant) return res.status(404).json({ error: 'Tenant not found' });
        res.json(tenant);
    } catch (err) {
        next(err);
    }
};

export const updateTenant = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;
        const data = req.body;
        const tenant = await prisma.tenant.update({ where: { id: tenantId }, data });
        res.json(tenant);
    } catch (err) {
        next(err);
    }
};

export const createTenantSubscription = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { tenantId } = req.params;
        const { planId, status, startAt, endAt } = req.body;
        const subscription = await prisma.subscription.create({
            data: { tenantId, planId, status, startAt, endAt },
        });
        res.status(201).json(subscription);
    } catch (err) {
        next(err);
    }
};

export const updateTenantSubscription = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { id, ...data } = req.body; // subscription id must be supplied
        const subscription = await prisma.subscription.update({ where: { id }, data });
        res.json(subscription);
    } catch (err) {
        next(err);
    }
};

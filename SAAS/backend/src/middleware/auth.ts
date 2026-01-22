import type { Request, Response, NextFunction } from 'express';
import { verifyJwt, JwtPayload } from '../utils/jwt';
import { prisma } from '../db/prisma';
import { RoleScope } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      auth?: JwtPayload;

      // Tenant context
      userId?: string;
      tenantId?: string;
      membershipId?: string;
      role?: string;

      // Platform context
      platformUserId?: string;
      platformRole?: string; // platform role key (dynamic role key from DB)

      // Common
      // scope?: 'TENANT' | 'PLATFORM';
      scope?: RoleScope;
    }
  }
}

const getBearerToken = (req: Request): string | null => {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) return null;
  return h.slice(7);
};

export const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
  const token = getBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }

  try {
    const payload = verifyJwt(token);
    req.auth = payload;

    // ✅ Block refresh tokens from being used as Authorization
    if ((payload as any).type !== 'access') {
      return res.status(401).json({ error: 'Invalid token type (access token required)' });
    }

    // ✅ PLATFORM (SuperAdmin + Platform Admins)
    if (payload.scope === RoleScope.PLATFORM) {
      req.scope = 'PLATFORM';
      req.platformUserId = payload.platformUserId;

      const platformUser = await prisma.platformUser.findUnique({
        where: { id: payload.platformUserId },
        select: {
          id: true,
          isActive: true,
          isDeleted: true,
          roleId: true,
          role: {
            select: {
              id: true,
              key: true,
              isDeleted: true,
            },
          },
        },
      });

      if (!platformUser || platformUser.isDeleted) {
        return res.status(401).json({ error: 'Platform user no longer exists' });
      }

      if (!platformUser.isActive) {
        return res.status(403).json({ error: 'Platform account is inactive' });
      }

      // If you support deleting/disabled platform roles, block those too
      if (!platformUser.role || platformUser.role.isDeleted) {
        return res.status(403).json({ error: 'Platform role is not active or no longer exists' });
      }
      req.platformRole = platformUser.role.key;
      return next();
    }

    // ✅ TENANT
    req.scope = RoleScope.TENANT;
    req.userId = payload.userId;
    req.tenantId = payload.tenantId;
    req.membershipId = payload.membershipId;
    req.role = payload.role;

    // 1) User check
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, isActive: true, isDeleted: true, tenantId: true },
    });

    if (!user || user.isDeleted) {
      return res.status(401).json({ error: 'User no longer exists' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'User account is inactive' });
    }

    if (user.tenantId && user.tenantId !== payload.tenantId) {
      return res.status(403).json({ error: 'Tenant mismatch' });
    }

    // 2) Membership check
    const membership = await prisma.membership.findUnique({
      where: { id: payload.membershipId },
      select: { id: true, userId: true, tenantId: true, status: true, isDeleted: true },
    });

    if (!membership || membership.isDeleted) {
      return res.status(401).json({ error: 'Membership no longer exists' });
    }

    if (membership.userId !== payload.userId || membership.tenantId !== payload.tenantId) {
      return res.status(403).json({ error: 'Membership mismatch' });
    }

    if (membership.status !== 'Active') {
      return res.status(403).json({ error: 'Membership is not active' });
    }

    return next();
  } catch (err) {
    console.error('Auth error:', err);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

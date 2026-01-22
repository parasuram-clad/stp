// SAAS\backend\src\controllers\authController.ts
import type { Request, Response } from 'express';
import { prisma } from '../db/prisma';
import {
  signPlatformJwt,
  signPlatformRefreshJwt,
  signTenantJwt,
  signTenantRefreshJwt,
  verifyJwt,
  JwtPayload,
} from '../utils/jwt';
import { comparePassword } from '../utils/password';
import { RoleScope } from '@prisma/client';

/**
 * Helper: Prefer refresh token from body only.
 * (So Swagger "Authorize" is used ONLY for access token.)
 */
const getRefreshTokenFromBody = (req: Request): string => {
  return String((req.body as any)?.refreshToken || '').trim();
};

/**
 * ✅ Unified Login - Handles both Platform Users and Tenant Users
 * POST /api/auth/login
 */
export const login = async (req: Request, res: Response) => {
  try {
    const email = String((req.body as any)?.email || '').toLowerCase();
    const password = String((req.body as any)?.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // ============================================
    // Step 1: Check PlatformUser (SuperAdmin + Platform Admins)
    // ============================================
    const platformUser = await prisma.platformUser.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        name: true,
        password: true,
        isActive: true,
        isDeleted: true,
        createdAt: true,
        updatedAt: true,
        role: { select: { id: true, key: true, name: true, isDeleted: true } },
      },
    });

    if (platformUser && !platformUser.isDeleted) {
      if (!platformUser.isActive) {
        return res.status(403).json({ message: 'Account is inactive' });
      }

      // ✅ Role must exist and not be deleted/disabled
      if (!platformUser.role || platformUser.role.isDeleted) {
        return res.status(403).json({ message: 'Role is inactive or removed' });
      }

      const ok = await comparePassword(password, platformUser.password);
      if (!ok) {
        return res.status(401).json({ message: 'Invalid credentials' });
      }

      // ✅ IMPORTANT: Your jwt.ts expects (platformUserId, roleId, optional roleKey)
      const accessToken = signPlatformJwt({
        platformUserId: platformUser.id,
        roleId: platformUser.role.id,
        roleKey: platformUser.role.key,
      });

      const refreshToken = signPlatformRefreshJwt({
        platformUserId: platformUser.id,
        roleId: platformUser.role.id,
        roleKey: platformUser.role.key,
      });

      return res.json({
        message: 'Login successful',
        scope: RoleScope.PLATFORM,
        data: {
          user: {
            id: platformUser.id,
            email: platformUser.email,
            name: platformUser.name,
            role: platformUser.role.key,
            roleName: platformUser.role.name,
            isActive: platformUser.isActive,
            createdAt: platformUser.createdAt,
            updatedAt: platformUser.updatedAt,
          },
          accessToken,
          refreshToken,
        },
      });
    }

    // ============================================
    // Step 2: Check Tenant User
    // ============================================
    const tenantUser = await prisma.user.findFirst({
      where: { email, isDeleted: false },
      select: {
        id: true,
        name: true,
        email: true,
        password: true,
        isActive: true,
        isDeleted: true,
        tenantId: true,
        contactNo: true,
        createdAt: true,
        updatedAt: true,
        tenant: {
          select: { id: true, name: true, code: true, status: true, isDeleted: true },
        },
      },
    });

    if (!tenantUser) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (tenantUser.tenant.isDeleted) {
      return res.status(403).json({ message: 'Tenant account no longer exists' });
    }

    if (tenantUser.tenant.status !== 'Active') {
      return res.status(403).json({ message: 'Tenant account is not active' });
    }

    if (!tenantUser.isActive) {
      return res.status(403).json({ message: 'User account is inactive' });
    }

    const ok = await comparePassword(password, tenantUser.password);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const membership = await prisma.membership.findFirst({
      where: {
        tenantId: tenantUser.tenantId,
        userId: tenantUser.id,
        status: 'Active',
        isDeleted: false,
      },
      include: {
        role: { select: { id: true, key: true, name: true, level: true, isDeleted: true } },
      },
    });

    if (!membership) {
      return res.status(403).json({ message: 'No active membership found for this user' });
    }

    // ✅ Role must not be deleted
    if (membership.role.isDeleted) {
      return res.status(403).json({ message: 'Role is inactive or removed' });
    }

    const accessToken = signTenantJwt({
      userId: tenantUser.id,
      tenantId: tenantUser.tenantId,
      membershipId: membership.id,
      role: membership.role.key,
    });

    const refreshToken = signTenantRefreshJwt({
      userId: tenantUser.id,
      tenantId: tenantUser.tenantId,
      membershipId: membership.id,
      role: membership.role.key,
    });

    return res.json({
      message: 'Login successful',
      scope: RoleScope.TENANT,
      data: {
        user: {
          id: tenantUser.id,
          name: tenantUser.name,
          email: tenantUser.email,
          contactNo: tenantUser.contactNo,
          isActive: tenantUser.isActive,
          createdAt: tenantUser.createdAt,
          updatedAt: tenantUser.updatedAt,
        },
        tenant: {
          id: tenantUser.tenant.id,
          name: tenantUser.tenant.name,
          code: tenantUser.tenant.code,
          status: tenantUser.tenant.status,
        },
        role: {
          id: membership.role.id,
          key: membership.role.key,
          name: membership.role.name,
          level: membership.role.level,
        },
        membershipId: membership.id,
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    console.error('login error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

/**
 * ✅ Refresh Token → New Access Token (+ rotates refresh token)
 * POST /api/auth/refresh
 * body: { refreshToken: "..." }
 *
 * NOTE:
 * - We only accept refreshToken from BODY (not Authorization header)
 * - Your authMiddleware already blocks refresh tokens for protected routes
 */
export const refresh = async (req: Request, res: Response) => {
  try {
    const refreshToken = getRefreshTokenFromBody(req);

    if (!refreshToken) {
      return res.status(400).json({ message: 'refreshToken is required in request body' });
    }

    const payload = verifyJwt(refreshToken) as JwtPayload;

    // ✅ Must be refresh token
    if ((payload as any).type !== 'refresh') {
      return res.status(401).json({ message: 'Invalid token type (refresh token required)' });
    }

    // =========================
    // PLATFORM refresh
    // =========================
    if (payload.scope === 'PLATFORM') {
      const platformUser = await prisma.platformUser.findUnique({
        where: { id: payload.platformUserId },
        select: {
          id: true,
          isActive: true,
          isDeleted: true,
          roleId: true,
          role: { select: { id: true, key: true, isDeleted: true } },
        },
      });

      if (!platformUser || platformUser.isDeleted) {
        return res.status(401).json({ message: 'Platform user no longer exists' });
      }

      if (!platformUser.isActive) {
        return res.status(403).json({ message: 'Platform account is inactive' });
      }

      if (!platformUser.role || platformUser.role.isDeleted) {
        return res.status(403).json({ message: 'Role is inactive or removed' });
      }

      const newToken = signPlatformJwt({
        platformUserId: platformUser.id,
        roleId: platformUser.role.id,
        roleKey: platformUser.role.key,
      });

      const newRefreshToken = signPlatformRefreshJwt({
        platformUserId: platformUser.id,
        roleId: platformUser.role.id,
        roleKey: platformUser.role.key,
      });

      return res.json({
        message: 'Token refreshed',
        scope: RoleScope.PLATFORM,
        data: { token: newToken, refreshToken: newRefreshToken },
      });
    }

    // =========================
    // TENANT refresh
    // =========================
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, isActive: true, isDeleted: true, tenantId: true },
    });

    if (!user || user.isDeleted) {
      return res.status(401).json({ message: 'User no longer exists' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'User account is inactive' });
    }
    if (user.tenantId !== payload.tenantId) {
      return res.status(403).json({ message: 'Tenant mismatch' });
    }

    const membership = await prisma.membership.findUnique({
      where: { id: payload.membershipId },
      select: { id: true, userId: true, tenantId: true, status: true, isDeleted: true },
    });

    if (!membership || membership.isDeleted) {
      return res.status(401).json({ message: 'Membership no longer exists' });
    }
    if (membership.userId !== payload.userId || membership.tenantId !== payload.tenantId) {
      return res.status(403).json({ message: 'Membership mismatch' });
    }
    if (membership.status !== 'Active') {
      return res.status(403).json({ message: 'Membership is not active' });
    }

    const newToken = signTenantJwt({
      userId: payload.userId,
      tenantId: payload.tenantId,
      membershipId: payload.membershipId,
      role: payload.role,
    });

    const newRefreshToken = signTenantRefreshJwt({
      userId: payload.userId,
      tenantId: payload.tenantId,
      membershipId: payload.membershipId,
      role: payload.role,
    });

    return res.json({
      message: 'Token refreshed',
      scope: RoleScope.TENANT,
      data: { token: newToken, refreshToken: newRefreshToken },
    });
  } catch (err) {
    console.error('refresh error:', err);
    return res.status(401).json({ message: 'Invalid or expired refresh token' });
  }
};

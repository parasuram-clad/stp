import jwt from 'jsonwebtoken';
import { RoleScope } from '@prisma/client';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key';
const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN || '1h') as any;
const REFRESH_EXPIRES_IN = (process.env.JWT_REFRESH_EXPIRES_IN || '30d') as any;

// export type TokenScope = 'PLATFORM' | 'TENANT';
export type TokenScope = RoleScope; // ✅ "PLATFORM" | "TENANT"
export type TokenType = 'access' | 'refresh';

// ✅ Tenant token
export interface TenantJwtPayload {
  // scope: 'TENANT';
  scope: typeof RoleScope.TENANT;     // ✅ literal "TENANT"
  type: TokenType;
  userId: string;
  tenantId: string;
  membershipId: string;
  role: string;
}

// ✅ Platform token
export interface PlatformJwtPayload {
  // scope: 'PLATFORM';
  scope: typeof RoleScope.PLATFORM;   // ✅ literal "PLATFORM"
  type: TokenType;
  platformUserId: string;
  roleId: string;
  roleKey?: string;
}

// ✅ Union
export type JwtPayload = TenantJwtPayload | PlatformJwtPayload;

// ✅ Access tokens
export const signTenantJwt = (payload: Omit<TenantJwtPayload, 'scope' | 'type'>): string => {
  return jwt.sign({ scope: RoleScope.TENANT, type: 'access', ...payload }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

export const signPlatformJwt = (payload: Omit<PlatformJwtPayload, 'scope' | 'type'>): string => {
  return jwt.sign({ scope: RoleScope.PLATFORM, type: 'access', ...payload }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

// ✅ Refresh tokens
export const signTenantRefreshJwt = (payload: Omit<TenantJwtPayload, 'scope' | 'type'>): string => {
  return jwt.sign({ scope: RoleScope.TENANT, type: 'refresh', ...payload }, JWT_SECRET, { expiresIn: REFRESH_EXPIRES_IN });
};

export const signPlatformRefreshJwt = (payload: Omit<PlatformJwtPayload, 'scope' | 'type'>): string => {
  return jwt.sign({ scope: RoleScope.PLATFORM, type: 'refresh', ...payload }, JWT_SECRET, { expiresIn: REFRESH_EXPIRES_IN });
};

export const verifyJwt = (token: string): JwtPayload => {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
};

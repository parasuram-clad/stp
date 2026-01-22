# 🔐 Multi-Tenant Authentication Guide

## Overview

This SAAS backend supports **two types of authentication**:

1. **SuperAdmin (Platform User)** - Manages the entire platform and all tenants
2. **Tenant Users** - Users belonging to specific organizations/tenants

---

## 🏗️ Architecture

### Database Models

- **`PlatformUser`** - SuperAdmin accounts (platform-level)
- **`Tenant`** - Organizations/companies using the platform
- **`User`** - Tenant-specific users
- **`Role`** - Tenant-specific roles (ADMIN, MANAGER, ENGINEER, etc.)
- **`Membership`** - Links Users to Roles within a Tenant

### JWT Token Structure

#### Platform Token (SuperAdmin)
```json
{
  "scope": "PLATFORM",
  "platformUserId": "uuid",
  "role": "SUPER_ADMIN"
}
```

#### Tenant Token
```json
{
  "scope": "TENANT",
  "userId": "uuid",
  "tenantId": "uuid",
  "membershipId": "uuid",
  "role": "ADMIN"
}
```

---

## 🚀 Getting Started

### 1. Setup Database

Make sure your `.env` file has the correct `DATABASE_URL`:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/saas_db"
JWT_SECRET="your-super-secret-key"
JWT_EXPIRES_IN="1h"
JWT_REFRESH_EXPIRES_IN="30d"
```

### 2. Run Migrations

```bash
cd SAAS/backend
npx prisma migrate dev
```

### 3. Seed Initial Data

```bash
npm run seed
# or
npx tsx prisma/seed.ts
```

This will create:
- ✅ SuperAdmin account
- ✅ Demo tenant organization
- ✅ Admin role for demo tenant
- ✅ Tenant admin user
- ✅ Membership linking user to role

---

## 📋 Default Credentials

After running the seed script, you'll have:

### 🔐 SuperAdmin Login
- **Email**: `superadmin@stp.com`
- **Password**: `Super@123`
- **Endpoint**: `POST /api/auth/platform/login`

### 🏢 Tenant Admin Login
- **Email**: `admin@demo.com`
- **Password**: `Admin@123`
- **Tenant Code**: `demo`
- **Endpoint**: `POST /api/auth/tenant/login`

---

## 🔌 API Endpoints

### 1. SuperAdmin Login

**Endpoint**: `POST /api/auth/platform/login`

**Request Body**:
```json
{
  "email": "superadmin@stp.com",
  "password": "Super@123"
}
```

**Success Response** (200):
```json
{
  "message": "Platform login successful",
  "scope": "PLATFORM",
  "data": {
    "user": {
      "id": "uuid",
      "email": "superadmin@stp.com",
      "name": "Platform Superadmin",
      "role": "SUPER_ADMIN",
      "isActive": true,
      "createdAt": "2026-01-05T...",
      "updatedAt": "2026-01-05T..."
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Responses**:
- `400` - Missing email or password
- `401` - Invalid credentials
- `403` - Account is inactive

---

### 2. Tenant User Login

**Endpoint**: `POST /api/auth/tenant/login`

**Request Body**:
```json
{
  "email": "admin@demo.com",
  "password": "Admin@123",
  "tenantCode": "demo"
}
```

**Success Response** (200):
```json
{
  "message": "Tenant login successful",
  "scope": "TENANT",
  "data": {
    "user": {
      "id": "uuid",
      "name": "Demo Admin",
      "email": "admin@demo.com",
      "contactNo": null,
      "isActive": true,
      "createdAt": "2026-01-05T...",
      "updatedAt": "2026-01-05T..."
    },
    "tenant": {
      "id": "uuid",
      "name": "Demo Organization",
      "code": "demo",
      "status": "Active"
    },
    "role": {
      "id": "uuid",
      "key": "ADMIN",
      "name": "Administrator",
      "level": 1
    },
    "membershipId": "uuid",
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Responses**:
- `400` - Missing email, password, or tenant code
- `401` - Invalid credentials or tenant code
- `403` - Account is inactive or tenant is not active
- `403` - No active membership found

---

## 🛡️ Using Authentication Middleware

### Protected Routes

To protect routes, use the `authMiddleware`:

```typescript
import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';

const router = Router();

// Protected route - requires authentication
router.get('/profile', authMiddleware, async (req, res) => {
  // Access user info from req object
  if (req.scope === 'PLATFORM') {
    // SuperAdmin access
    const platformUserId = req.platformUserId;
    const role = req.platformRole; // 'SUPER_ADMIN'
    // ...
  } else {
    // Tenant user access
    const userId = req.userId;
    const tenantId = req.tenantId;
    const membershipId = req.membershipId;
    const role = req.role; // 'ADMIN', 'MANAGER', etc.
    // ...
  }
});

export default router;
```

### Request Headers

Include the JWT token in the Authorization header:

```
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 🧪 Testing with cURL

### SuperAdmin Login
```bash
curl -X POST http://localhost:5000/api/auth/platform/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "superadmin@stp.com",
    "password": "Super@123"
  }'
```

### Tenant Login
```bash
curl -X POST http://localhost:5000/api/auth/tenant/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@demo.com",
    "password": "Admin@123",
    "tenantCode": "demo"
  }'
```

### Using the Token
```bash
curl -X GET http://localhost:5000/api/some-protected-route \
  -H "Authorization: Bearer YOUR_JWT_TOKEN_HERE"
```

---

## 🧪 Testing with Postman

### 1. Create a Collection

Create a new collection called "SAAS Auth"

### 2. Add Environment Variables

Create an environment with:
- `baseUrl`: `http://localhost:5000`
- `platformToken`: (will be set after login)
- `tenantToken`: (will be set after login)

### 3. SuperAdmin Login Request

- **Method**: POST
- **URL**: `{{baseUrl}}/api/auth/platform/login`
- **Body** (JSON):
```json
{
  "email": "superadmin@stp.com",
  "password": "Super@123"
}
```
- **Tests** (to save token):
```javascript
const response = pm.response.json();
pm.environment.set("platformToken", response.data.token);
```

### 4. Tenant Login Request

- **Method**: POST
- **URL**: `{{baseUrl}}/api/auth/tenant/login`
- **Body** (JSON):
```json
{
  "email": "admin@demo.com",
  "password": "Admin@123",
  "tenantCode": "demo"
}
```
- **Tests** (to save token):
```javascript
const response = pm.response.json();
pm.environment.set("tenantToken", response.data.token);
```

### 5. Protected Request

- **Method**: GET
- **URL**: `{{baseUrl}}/api/protected-route`
- **Headers**:
  - `Authorization`: `Bearer {{tenantToken}}`

---

## 🔑 Key Features

### ✅ Multi-Tenant Isolation
- Each tenant has completely isolated data
- Users can only access data within their tenant
- Tenant code is required for login

### ✅ Role-Based Access Control (RBAC)
- Flexible role hierarchy per tenant
- Roles are tenant-specific
- Membership links users to roles

### ✅ Secure Password Handling
- Passwords are hashed using bcrypt
- Salt rounds: 10
- Never store plain text passwords

### ✅ JWT Token Security
- Tokens expire after 1 hour (configurable)
- Refresh tokens expire after 30 days (configurable)
- Tokens include scope to distinguish platform vs tenant

### ✅ Account Status Checks
- Inactive accounts cannot login
- Deleted accounts are filtered out
- Tenant status is validated

---

## 🛠️ Creating Additional Users

### Create a New Tenant

```typescript
const newTenant = await prisma.tenant.create({
  data: {
    name: 'Acme Corporation',
    code: 'acme',
    status: 'Active'
  }
});
```

### Create a Role for the Tenant

```typescript
const managerRole = await prisma.role.create({
  data: {
    tenantId: newTenant.id,
    key: 'MANAGER',
    name: 'Plant Manager',
    level: 2,
    isSystem: false
  }
});
```

### Create a User

```typescript
import { hashPassword } from './utils/password';

const hashedPassword = await hashPassword('UserPassword@123');

const newUser = await prisma.user.create({
  data: {
    tenantId: newTenant.id,
    name: 'John Doe',
    email: 'john@acme.com',
    password: hashedPassword,
    isActive: true
  }
});
```

### Create Membership

```typescript
await prisma.membership.create({
  data: {
    tenantId: newTenant.id,
    userId: newUser.id,
    roleId: managerRole.id,
    status: 'Active'
  }
});
```

---

## 🐛 Troubleshooting

### "Invalid credentials" Error
- ✅ Check email is correct and lowercase
- ✅ Verify password matches
- ✅ For tenant login, ensure tenant code is correct

### "Account is inactive" Error
- ✅ Check `isActive` field in database
- ✅ For tenant login, check tenant status is 'Active'

### "No active membership found" Error
- ✅ Verify membership exists in database
- ✅ Check membership status is 'Active'
- ✅ Ensure membership is not deleted

### "Invalid or expired token" Error
- ✅ Token may have expired (default: 1 hour)
- ✅ Check JWT_SECRET matches in .env
- ✅ Verify token is properly formatted in Authorization header

---

## 📚 Additional Resources

- **Prisma Schema**: `SAAS/backend/prisma/schema.prisma`
- **Auth Controller**: `SAAS/backend/src/controllers/authController.ts`
- **Auth Middleware**: `SAAS/backend/src/middleware/auth.ts`
- **JWT Utils**: `SAAS/backend/src/utils/jwt.ts`
- **Password Utils**: `SAAS/backend/src/utils/password.ts`

---

## 🎯 Next Steps

1. ✅ Test both login endpoints
2. ✅ Create additional tenants and users
3. ✅ Implement role-based permissions
4. ✅ Add refresh token rotation
5. ✅ Implement password reset functionality
6. ✅ Add email verification
7. ✅ Implement 2FA (optional)

---

**Happy Coding! 🚀**

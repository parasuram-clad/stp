# 🔐 Unified Login Flow Diagram

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     UNIFIED LOGIN ENDPOINT                       │
│                   POST /api/auth/login                           │
│                 { email, password }                              │
└────────────────────────┬────────────────────────────────────────┘
                         │
                         ▼
         ┌───────────────────────────────┐
         │  1. Validate Input            │
         │  - Email present?             │
         │  - Password present?          │
         └───────────┬───────────────────┘
                     │
                     ▼
         ┌───────────────────────────────┐
         │  2. Check PlatformUser Table  │
         │  WHERE email = ?              │
         └───────────┬───────────────────┘
                     │
            ┌────────┴────────┐
            │                 │
         FOUND            NOT FOUND
            │                 │
            ▼                 ▼
    ┌───────────────┐  ┌──────────────────┐
    │ SuperAdmin    │  │ 3. Check User    │
    │ Flow          │  │    Table         │
    └───────┬───────┘  │ WHERE email = ?  │
            │          │ (all tenants)    │
            │          └────────┬─────────┘
            │                   │
            │          ┌────────┴────────┐
            │          │                 │
            │       FOUND            NOT FOUND
            │          │                 │
            │          ▼                 ▼
            │   ┌──────────────┐  ┌──────────────┐
            │   │ Tenant User  │  │ Return 401   │
            │   │ Flow         │  │ Invalid      │
            │   └──────┬───────┘  │ Credentials  │
            │          │          └──────────────┘
            │          │
            ▼          ▼
    ┌───────────────────────────────────┐
    │  Validate Account Status          │
    │  - isActive?                      │
    │  - isDeleted?                     │
    │  - (Tenant) Tenant Active?        │
    └───────────┬───────────────────────┘
                │
                ▼
    ┌───────────────────────────────────┐
    │  Verify Password                  │
    │  bcrypt.compare()                 │
    └───────────┬───────────────────────┘
                │
       ┌────────┴────────┐
       │                 │
    VALID           INVALID
       │                 │
       │                 ▼
       │          ┌──────────────┐
       │          │ Return 401   │
       │          │ Invalid      │
       │          │ Credentials  │
       │          └──────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  Generate JWT Token                  │
│                                      │
│  Platform:                           │
│  - scope: PLATFORM                   │
│  - platformUserId                    │
│  - role: SUPER_ADMIN                 │
│                                      │
│  Tenant:                             │
│  - scope: TENANT                     │
│  - userId, tenantId                  │
│  - membershipId, role                │
└──────────────┬───────────────────────┘
               │
               ▼
    ┌──────────────────────┐
    │  Return Success      │
    │  200 OK              │
    │  {                   │
    │    message,          │
    │    scope,            │
    │    data: {           │
    │      user,           │
    │      token,          │
    │      ...             │
    │    }                 │
    │  }                   │
    └──────────────────────┘
```

---

## Database Lookup Strategy

```
┌─────────────────────────────────────────────────────────────┐
│                      EMAIL LOOKUP                            │
└─────────────────────────────────────────────────────────────┘

Step 1: PlatformUser Table
┌──────────────────────────────────────┐
│ PlatformUser                         │
├──────────────────────────────────────┤
│ id          | email                  │
├──────────────────────────────────────┤
│ uuid-1      | superadmin@stp.com    │ ← UNIQUE GLOBALLY
│ uuid-2      | admin@platform.com    │
└──────────────────────────────────────┘
         ↓
    Email found? → SuperAdmin Flow
         ↓
    Email not found? → Continue to Step 2


Step 2: User Table (All Tenants)
┌──────────────────────────────────────────────────────────┐
│ User                                                      │
├──────────────────────────────────────────────────────────┤
│ id     | tenantId | email            | password | ...    │
├──────────────────────────────────────────────────────────┤
│ uuid-3 | tenant-1 | admin@demo.com   | hash...  | ...    │ ← UNIQUE PER TENANT
│ uuid-4 | tenant-1 | user@demo.com    | hash...  | ...    │
│ uuid-5 | tenant-2 | admin@acme.com   | hash...  | ...    │
│ uuid-6 | tenant-2 | admin@demo.com   | hash...  | ...    │ ← Same email, different tenant
└──────────────────────────────────────────────────────────┘
         ↓
    Email found? → Tenant User Flow
         ↓
    Email not found? → Return 401
```

---

## Response Structure Comparison

### SuperAdmin Response
```json
{
  "message": "Login successful",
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
    "token": "eyJhbGci...",
    "refreshToken": "eyJhbGci..."
  }
}
```

### Tenant User Response
```json
{
  "message": "Login successful",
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
    "token": "eyJhbGci..."
  }
}
```

---

## JWT Token Payload Comparison

### Platform Token
```json
{
  "scope": "PLATFORM",
  "platformUserId": "uuid",
  "role": "SUPER_ADMIN",
  "iat": 1704461804,
  "exp": 1704465404
}
```

### Tenant Token
```json
{
  "scope": "TENANT",
  "userId": "uuid",
  "tenantId": "uuid",
  "membershipId": "uuid",
  "role": "ADMIN",
  "iat": 1704461804,
  "exp": 1704465404
}
```

---

## Middleware Processing

```
┌─────────────────────────────────────────────────────────┐
│  Incoming Request with Authorization Header             │
│  Authorization: Bearer eyJhbGci...                       │
└────────────────────┬────────────────────────────────────┘
                     │
                     ▼
         ┌───────────────────────────┐
         │  authMiddleware           │
         │  1. Extract token         │
         │  2. Verify JWT            │
         │  3. Decode payload        │
         └───────────┬───────────────┘
                     │
            ┌────────┴────────┐
            │                 │
      scope=PLATFORM    scope=TENANT
            │                 │
            ▼                 ▼
    ┌───────────────┐  ┌──────────────────┐
    │ Load Platform │  │ Load Tenant User │
    │ User          │  │ + Membership     │
    └───────┬───────┘  └────────┬─────────┘
            │                   │
            ▼                   ▼
    ┌───────────────────────────────────┐
    │  Inject into Request              │
    │                                   │
    │  Platform:                        │
    │  - req.scope = 'PLATFORM'         │
    │  - req.platformUserId             │
    │  - req.platformRole               │
    │                                   │
    │  Tenant:                          │
    │  - req.scope = 'TENANT'           │
    │  - req.userId                     │
    │  - req.tenantId                   │
    │  - req.membershipId               │
    │  - req.role                       │
    └───────────────┬───────────────────┘
                    │
                    ▼
         ┌──────────────────────┐
         │  Call next()         │
         │  Continue to route   │
         └──────────────────────┘
```

---

## Security Considerations

### 1. Email Priority
```
PlatformUser emails have PRIORITY
↓
If email exists in both PlatformUser and User tables,
PlatformUser will be matched first
↓
Recommendation: Use distinct email domains
- SuperAdmin: @platform.com, @admin.com
- Tenants: @company.com, @organization.com
```

### 2. Password Verification
```
Password is ONLY checked AFTER user lookup
↓
Prevents timing attacks
↓
Generic "Invalid credentials" message
(doesn't reveal if email exists)
```

### 3. Account Status Checks
```
Multiple validation layers:
1. isDeleted = false
2. isActive = true
3. (Tenant) Tenant.status = 'Active'
4. (Tenant) Membership.status = 'Active'
```

---

**Created**: January 5, 2026  
**Purpose**: Visual guide for unified login architecture

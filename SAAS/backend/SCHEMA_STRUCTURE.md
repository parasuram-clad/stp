# 🏢 Database Schema - Tenant & User Structure

## ✅ Your Schema is Correctly Designed!

Your Prisma schema already follows the correct multi-tenant architecture with proper separation of concerns.

---

## 📊 Schema Overview

### 1. **Tenant Model** - Organization/Company Details

```prisma
model Tenant {
  id          String       @id @default(uuid())
  name        String                              // Organization name
  code        String       @unique                // Unique tenant code (e.g., "acme", "demo")
  status      TenantStatus @default(Active)       // Active, Suspended, Cancelled
  isDeleted   Boolean      @default(false)
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  // Relations - All tenant-owned data
  users          User[]                           // ← All users belong to this tenant
  roles          Role[]
  memberships    Membership[]
  tasks          Task[]
  expenses       Expense[]
  attendance     AttendanceRecord[]
  // ... and more
  
  @@map("tenants")
}
```

**Purpose:** Stores organization/company information
- Company name
- Unique tenant code
- Status (Active/Suspended/Cancelled)
- Timestamps

---

### 2. **User Model** - Individual Users (Admin, Engineer, etc.)

```prisma
model User {
  id            String   @id @default(uuid())
  tenantId      String                            // ← Links to Tenant
  name          String                            // User's full name
  email         String                            // User's email
  password      String                            // Hashed password
  biometricId   String?                           // For biometric attendance
  contactNo     String?                           // Phone number
  isActive      Boolean  @default(true)
  resetRequired Boolean  @default(false)
  otp           String?
  otpExpires    DateTime?
  isDeleted     Boolean  @default(false)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  // Belongs to a Tenant
  tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

  // User's role(s) via Membership
  memberships Membership[]

  // User's activities
  createdTasks              Task[]                   @relation("TaskCreator")
  assignedTasks             Task[]                   @relation("TaskAssignee")
  taskHistory               TaskHistory[]
  createdChecklists         ChecklistTemplate[]
  requestedExpenses         Expense[]                @relation("ExpenseRequester")
  approvedExpenses          Expense[]                @relation("ExpenseApprover")
  attendanceRecords         AttendanceRecord[]
  // ... and more

  @@unique([tenantId, email])        // Email is unique per tenant
  @@unique([tenantId, biometricId])  // Biometric ID unique per tenant
  @@map("users")
}
```

**Purpose:** Stores individual user information
- Personal details (name, email, contact)
- Authentication (password, OTP)
- Biometric ID for attendance
- Linked to a specific Tenant
- Can have multiple roles via Membership

---

## 🔗 How They Connect

### Relationship Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                         Tenant                               │
│  (Organization/Company)                                      │
├─────────────────────────────────────────────────────────────┤
│  id: "tenant-uuid-1"                                        │
│  name: "Acme Corporation"                                   │
│  code: "acme"                                               │
│  status: "Active"                                           │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Has Many Users
                     │
         ┌───────────┼───────────┐
         │           │           │
         ▼           ▼           ▼
┌─────────────┐ ┌─────────────┐ ┌─────────────┐
│    User     │ │    User     │ │    User     │
│   (Admin)   │ │ (Engineer)  │ │ (Manager)   │
├─────────────┤ ├─────────────┤ ├─────────────┤
│ tenantId: → │ │ tenantId: → │ │ tenantId: → │
│ name: "..."  │ │ name: "..."  │ │ name: "..."  │
│ email: "..." │ │ email: "..." │ │ email: "..." │
└─────────────┘ └─────────────┘ └─────────────┘
```

---

## 📋 Example Data Structure

### Tenant Table
```
┌──────────────┬─────────────────────┬──────────┬────────┐
│ id           │ name                │ code     │ status │
├──────────────┼─────────────────────┼──────────┼────────┤
│ tenant-1     │ Acme Corporation    │ acme     │ Active │
│ tenant-2     │ Demo Organization   │ demo     │ Active │
│ tenant-3     │ XYZ Industries      │ xyz      │ Active │
└──────────────┴─────────────────────┴──────────┴────────┘
```

### User Table
```
┌──────────┬──────────┬─────────────────┬──────────────────┬──────────────┐
│ id       │ tenantId │ name            │ email            │ role (via    │
│          │          │                 │                  │ Membership)  │
├──────────┼──────────┼─────────────────┼──────────────────┼──────────────┤
│ user-1   │ tenant-1 │ John Admin      │ admin@acme.com   │ ADMIN        │
│ user-2   │ tenant-1 │ Jane Engineer   │ jane@acme.com    │ ENGINEER     │
│ user-3   │ tenant-1 │ Bob Manager     │ bob@acme.com     │ MANAGER      │
│ user-4   │ tenant-2 │ Demo Admin      │ admin@demo.com   │ ADMIN        │
│ user-5   │ tenant-2 │ Test Engineer   │ test@demo.com    │ ENGINEER     │
└──────────┴──────────┴─────────────────┴──────────────────┴──────────────┘
```

**Note:** Same email can exist in different tenants!
- `admin@acme.com` in tenant-1
- `admin@demo.com` in tenant-2
- Both are valid because email is unique **per tenant**

---

## 🎯 Key Features of Your Schema

### ✅ 1. Multi-Tenant Isolation
```prisma
// User MUST belong to a Tenant
tenant Tenant @relation(fields: [tenantId], references: [id], onDelete: Cascade)

// Email is unique per tenant (not globally)
@@unique([tenantId, email])
```

**Benefits:**
- Complete data isolation between tenants
- Same email can exist in different organizations
- Deleting a tenant cascades to all users

### ✅ 2. Flexible Role System
```prisma
// User can have multiple roles via Membership
memberships Membership[]
```

**How it works:**
```
User ←→ Membership ←→ Role
```

A user can be:
- Admin in one department
- Engineer in another
- Manager in a third

### ✅ 3. Comprehensive User Data
```prisma
model User {
  // Identity
  name          String
  email         String
  password      String
  
  // Contact
  contactNo     String?
  
  // Biometric Integration
  biometricId   String?
  
  // Security
  otp           String?
  otpExpires    DateTime?
  resetRequired Boolean
  
  // Status
  isActive      Boolean
  isDeleted     Boolean
}
```

---

## 🔐 Authentication Flow

### Unified Login Process

```
1. User enters email + password
   ↓
2. System searches User table:
   WHERE email = ? AND isDeleted = false
   ↓
3. Found user → Get tenant info
   ↓
4. Verify password
   ↓
5. Get membership & role
   ↓
6. Return token with:
   - userId
   - tenantId (from user.tenantId)
   - tenant details (from user.tenant)
   - role (from membership)
```

**This is exactly what the unified login does!**

---

## 📝 Creating New Data

### Create a New Tenant (Organization)
```typescript
const tenant = await prisma.tenant.create({
  data: {
    name: 'New Company Inc.',
    code: 'newco',
    status: 'Active'
  }
});
```

### Create a User in that Tenant
```typescript
const user = await prisma.user.create({
  data: {
    tenantId: tenant.id,           // ← Links to tenant
    name: 'John Doe',
    email: 'john@newco.com',
    password: await hashPassword('password123'),
    isActive: true
  }
});
```

### Assign Role to User
```typescript
// First create a role for the tenant
const adminRole = await prisma.role.create({
  data: {
    tenantId: tenant.id,
    key: 'ADMIN',
    name: 'Administrator',
    level: 1,
    isSystem: true
  }
});

// Then create membership
await prisma.membership.create({
  data: {
    tenantId: tenant.id,
    userId: user.id,
    roleId: adminRole.id,
    status: 'Active'
  }
});
```

---

## 🎓 Best Practices

### ✅ DO:
1. **Always filter by tenantId** when querying user data
   ```typescript
   const users = await prisma.user.findMany({
     where: { tenantId: currentTenantId }
   });
   ```

2. **Use cascade delete** (already configured)
   - Deleting a tenant automatically deletes all users

3. **Validate tenant status** before operations
   ```typescript
   if (tenant.status !== 'Active') {
     throw new Error('Tenant is not active');
   }
   ```

### ❌ DON'T:
1. **Don't query users without tenantId filter**
   ```typescript
   // BAD - crosses tenant boundaries
   const user = await prisma.user.findFirst({
     where: { email: 'admin@example.com' }
   });
   
   // GOOD - respects tenant isolation
   const user = await prisma.user.findFirst({
     where: { 
       tenantId: currentTenantId,
       email: 'admin@example.com' 
     }
   });
   ```

2. **Don't store tenant data in User model**
   - Organization details belong in Tenant model
   - User model is for individual user data only

---

## 📊 Summary

### Tenant Model Stores:
- ✅ Organization/Company name
- ✅ Unique tenant code
- ✅ Organization status
- ✅ Subscription details (via relations)
- ✅ Organization-level settings

### User Model Stores:
- ✅ Individual user details (name, email, contact)
- ✅ Authentication credentials (password, OTP)
- ✅ Biometric ID for attendance
- ✅ User status (active, deleted)
- ✅ Link to their organization (tenantId)
- ✅ User's activities (tasks, expenses, attendance)

### Membership Model Links:
- ✅ User ↔ Role ↔ Tenant
- ✅ Enables flexible role assignment
- ✅ Supports multiple roles per user

---

## ✅ Your Schema is Perfect!

Your current schema **already follows best practices** for multi-tenant SaaS:

1. ✅ Clear separation: Tenant = Organization, User = Individual
2. ✅ Proper relationships with foreign keys
3. ✅ Cascade deletes configured
4. ✅ Unique constraints per tenant
5. ✅ Flexible role system via Membership
6. ✅ Comprehensive user data fields

**No changes needed!** Your schema is production-ready. 🚀

---

**Schema Version**: Current (Correct)  
**Multi-Tenant**: ✅ Yes  
**Data Isolation**: ✅ Complete  
**Status**: ✅ Production Ready

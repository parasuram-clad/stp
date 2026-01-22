# 📊 Tenant & User Model - Quick Visual Guide

## Your Current Schema Structure ✅

```
┌─────────────────────────────────────────────────────────────────────┐
│                            TENANT                                    │
│                    (Organization/Company)                            │
├─────────────────────────────────────────────────────────────────────┤
│  ✅ id: UUID                                                         │
│  ✅ name: "Acme Corporation"      ← Organization name               │
│  ✅ code: "acme"                  ← Unique tenant code              │
│  ✅ status: Active/Suspended      ← Organization status             │
│  ✅ createdAt, updatedAt                                            │
└────────────────────────┬────────────────────────────────────────────┘
                         │
                         │ ONE-TO-MANY
                         │
         ┌───────────────┼───────────────┬───────────────┐
         │               │               │               │
         ▼               ▼               ▼               ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│      USER       │ │      USER       │ │      USER       │ │      USER       │
│    (Admin)      │ │   (Engineer)    │ │   (Manager)     │ │  (Lab Tech)     │
├─────────────────┤ ├─────────────────┤ ├─────────────────┤ ├─────────────────┤
│ ✅ id: UUID     │ │ ✅ id: UUID     │ │ ✅ id: UUID     │ │ ✅ id: UUID     │
│ ✅ tenantId: →  │ │ ✅ tenantId: →  │ │ ✅ tenantId: →  │ │ ✅ tenantId: →  │
│ ✅ name         │ │ ✅ name         │ │ ✅ name         │ │ ✅ name         │
│ ✅ email        │ │ ✅ email        │ │ ✅ email        │ │ ✅ email        │
│ ✅ password     │ │ ✅ password     │ │ ✅ password     │ │ ✅ password     │
│ ✅ contactNo    │ │ ✅ contactNo    │ │ ✅ contactNo    │ │ ✅ contactNo    │
│ ✅ biometricId  │ │ ✅ biometricId  │ │ ✅ biometricId  │ │ ✅ biometricId  │
│ ✅ isActive     │ │ ✅ isActive     │ │ ✅ isActive     │ │ ✅ isActive     │
└─────────────────┘ └─────────────────┘ └─────────────────┘ └─────────────────┘
         │                   │                   │                   │
         └───────────────────┴───────────────────┴───────────────────┘
                                      │
                                      │ MEMBERSHIP
                                      ▼
                              ┌───────────────┐
                              │     ROLE      │
                              ├───────────────┤
                              │ ADMIN         │
                              │ ENGINEER      │
                              │ MANAGER       │
                              │ LAB_TECH      │
                              └───────────────┘
```

---

## Data Example

### Tenant Table (Organizations)
```
┌──────────────┬─────────────────────┬──────────┬────────────┐
│ id           │ name                │ code     │ status     │
├──────────────┼─────────────────────┼──────────┼────────────┤
│ tenant-1     │ Acme Corporation    │ acme     │ Active     │
│ tenant-2     │ Demo Organization   │ demo     │ Active     │
│ tenant-3     │ XYZ Industries      │ xyz      │ Suspended  │
└──────────────┴─────────────────────┴──────────┴────────────┘
```

### User Table (Individual Users)
```
┌──────────┬──────────┬──────────────┬──────────────────┬──────────────┬──────────────┐
│ id       │ tenantId │ name         │ email            │ contactNo    │ biometricId  │
├──────────┼──────────┼──────────────┼──────────────────┼──────────────┼──────────────┤
│ user-1   │ tenant-1 │ John Admin   │ admin@acme.com   │ +1234567890  │ BIO001       │
│ user-2   │ tenant-1 │ Jane Eng     │ jane@acme.com    │ +1234567891  │ BIO002       │
│ user-3   │ tenant-1 │ Bob Manager  │ bob@acme.com     │ +1234567892  │ BIO003       │
│ user-4   │ tenant-2 │ Demo Admin   │ admin@demo.com   │ +9876543210  │ BIO101       │
│ user-5   │ tenant-2 │ Test Eng     │ test@demo.com    │ +9876543211  │ BIO102       │
└──────────┴──────────┴──────────────┴──────────────────┴──────────────┴──────────────┘
```

---

## What Goes Where?

### 🏢 TENANT Model (Organization Data)
```
✅ Organization name
✅ Tenant code (for URLs, login)
✅ Organization status (Active/Suspended/Cancelled)
✅ Subscription details (via relations)
✅ Organization-level settings
✅ Created/Updated timestamps
```

### 👤 USER Model (Individual User Data)
```
✅ User's full name
✅ User's email address
✅ User's password (hashed)
✅ User's phone number
✅ User's biometric ID (for attendance)
✅ User's status (active/inactive)
✅ User's OTP for 2FA
✅ Link to their organization (tenantId)
```

---

## ✅ This is CORRECT!

Your schema **already follows this structure perfectly**:

1. ✅ **Tenant** = Organization/Company details
2. ✅ **User** = Individual user details (admin, engineer, manager, etc.)
3. ✅ **Membership** = Links users to roles within their organization
4. ✅ **Role** = Defines what users can do (ADMIN, ENGINEER, etc.)

**No changes needed!** 🎉

---

## Quick Reference

| Model | Purpose | Example Data |
|-------|---------|--------------|
| **Tenant** | Organization info | "Acme Corporation", code: "acme" |
| **User** | Individual person | "John Doe", email: "john@acme.com" |
| **Role** | Job function | "ADMIN", "ENGINEER", "MANAGER" |
| **Membership** | User's role in org | John is ADMIN in Acme |

---

**Your schema is production-ready!** ✅

# 🔐 Quick Reference - Unified Authentication

## ✨ NEW: Unified Login (Recommended)
```bash
POST /api/auth/login
```
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Works for both SuperAdmin and Tenant users!**

---

## 🧪 Test Credentials

### SuperAdmin
```json
{
  "email": "superadmin@stp.com",
  "password": "Super@123"
}
```

### Tenant Admin
```json
{
  "email": "admin@demo.com",
  "password": "Admin@123"
}
```

---

## 🚀 Quick Test

```bash
# Test SuperAdmin
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"superadmin@stp.com","password":"Super@123"}'

# Test Tenant User
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@demo.com","password":"Admin@123"}'
```

---

## 🔑 Using the Token
```bash
Authorization: Bearer <your-jwt-token>
```

---

## 📖 Documentation Files
- 📘 `UNIFIED_LOGIN_GUIDE.md` - Complete unified login guide
- 📗 `AUTH_GUIDE.md` - Full authentication documentation
- 📋 `IMPLEMENTATION_SUMMARY.md` - What was implemented

---

## ⚡ Quick Setup
```bash
# 1. Run migrations
npx prisma migrate dev

# 2. Seed database
npm run seed

# 3. Start server
npm run dev
```

---

## 🎯 Key Features
✅ Single endpoint for all users  
✅ Automatic user type detection  
✅ No tenant code required  
✅ Backward compatible  
✅ Simple frontend integration  

---

**Endpoint**: `POST /api/auth/login`  
**Updated**: January 5, 2026

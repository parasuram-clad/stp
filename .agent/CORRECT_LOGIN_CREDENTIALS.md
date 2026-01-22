# ✅ CORRECT LOGIN CREDENTIALS

## The password is: **password123** (NOT admin123)

### Default User Accounts:

| Role | Email | Password |
|------|-------|----------|
| **Admin** | admin@stp.com | **password123** |
| **Plant Manager** | rajesh@stp.com | **password123** |
| **Process Engineer** | priya@stp.com | **password123** |
| **Mechanical Engineer** | amit@stp.com | **password123** |
| **Inactive User** | sneha@stp.com | **password123** |

---

## Steps to Fix Login Issue:

### 1. Make sure the database migration is complete:
```bash
cd d:/Cumulus Clad/STP_NTC_infra/Backend
npx prisma migrate dev --name add_task_approval_workflow
```

### 2. Run the seed file to create users:
```bash
node prisma/seed.js
```

### 3. If you get "Database already contains data" message:
The seed script skips if users already exist. You have two options:

**Option A: Reset the database completely**
```bash
npx prisma migrate reset
```
This will:
- Drop all tables
- Run all migrations
- Run the seed file automatically

**Option B: Manually delete users and re-seed**
```bash
npx prisma studio
```
Then delete all users in the UI and run:
```bash
node prisma/seed.js
```

### 4. Restart the backend server:
```bash
npm run dev
```

### 5. Try logging in with:
- **Email:** admin@stp.com
- **Password:** password123

---

## If Still Not Working:

### Check Backend Server:
1. Is the backend running on http://localhost:5000?
2. Check the terminal for any errors
3. Check if PostgreSQL is running

### Check Frontend:
1. Is the frontend connecting to http://localhost:5000?
2. Check browser console for errors
3. Check Network tab in DevTools for failed requests

### Check Database:
```bash
npx prisma studio
```
This opens a GUI to view your database. Check if:
- Users table exists
- Users have been created
- Passwords are hashed (should start with $2a$ or $2b$)

---

## Common Issues:

### "Database already contains data"
- The seed script won't run if users already exist
- Solution: Run `npx prisma migrate reset` to start fresh

### "Migration failed"
- Make sure PostgreSQL is running
- Check DATABASE_URL in .env file
- Try: `npx prisma db push --force-reset`

### "Invalid credentials"
- Make sure you're using **password123** not admin123
- Email is case-sensitive: use lowercase
- Check if backend is actually running

---

## Quick Test:

Open a new terminal and test the API directly:
```bash
curl -X POST http://localhost:5000/api/auth/login ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"admin@stp.com\",\"password\":\"password123\"}"
```

If this returns a token, the backend is working and the issue is in the frontend.

# Fix Login Issue - Database Migration Steps

## Problem
Login not working after schema changes due to incomplete database migration.

## Solution - Follow These Steps:

### Step 1: Stop the Backend Server
If the backend server is running, stop it (Ctrl+C in the terminal).

### Step 2: Generate Prisma Client
```bash
cd d:/Cumulus Clad/STP_NTC_infra/Backend
npx prisma generate
```

### Step 3: Create Migration
```bash
npx prisma migrate dev --name add_task_approval_workflow
```
- When prompted, press Enter to continue
- This will create the migration and apply it

### Step 4: Run Database Seed (Re-create Users)
```bash
npx prisma db seed
```
OR if that doesn't work:
```bash
node prisma/seed.js
```

### Step 5: Restart Backend Server
```bash
npm run dev
```

### Step 6: Test Login
Try logging in with these default credentials:

**Admin:**
- Email: admin@stp.com
- Password: admin123

**Plant Manager:**
- Email: plantmanager@stp.com
- Password: manager123

**Process Engineer:**
- Email: processengineer@stp.com
- Password: engineer123

**Mechanical Engineer:**
- Email: mechanicalengineer@stp.com
- Password: engineer123

**Lab Engineer:**
- Email: labengineer@stp.com
- Password: engineer123

---

## Alternative: Quick Database Reset (If Above Doesn't Work)

If the above steps don't work, you can reset the entire database:

### Option A: Using Prisma Migrate Reset
```bash
cd d:/Cumulus Clad/STP_NTC_infra/Backend
npx prisma migrate reset
```
- Type 'y' and press Enter when prompted
- This will drop the database, recreate it, run all migrations, and run the seed

### Option B: Manual Reset
```bash
# 1. Drop and recreate database
npx prisma db push --force-reset

# 2. Run migrations
npx prisma migrate deploy

# 3. Seed the database
npx prisma db seed
```

---

## What Changed?

The schema was updated to add approval workflow fields to the Task model:
- New task statuses (SubmittedToPlantManager, ApprovedByPlantManager, etc.)
- New approval tracking fields (submittedById, plantManagerApprovedById, etc.)
- New user relations for approval workflow

These changes require the database to be migrated to the new schema.

---

## If Still Having Issues

1. **Check if PostgreSQL is running**
2. **Check DATABASE_URL in .env file**
3. **Check backend server logs for errors**
4. **Verify the backend is running on http://localhost:5000**

## Need to Rollback?

If you want to rollback the changes:
```bash
# This will undo the last migration
npx prisma migrate resolve --rolled-back add_task_approval_workflow
```

Then you'll need to manually revert the schema.prisma changes.

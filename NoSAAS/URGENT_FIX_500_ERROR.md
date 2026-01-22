# URGENT FIX - Notification 500 Error

## The Problem
Backend is returning 500 error because `notification_read_status` table doesn't exist.

## IMMEDIATE FIX - Run This SQL NOW

**Option 1: Using psql command line**
```bash
psql -U postgres -d stp_operations
```

Then paste this SQL:

```sql
CREATE TABLE IF NOT EXISTS notification_read_status (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, task_id)
);

CREATE INDEX IF NOT EXISTS idx_notification_read_status_user_id ON notification_read_status(user_id);
CREATE INDEX IF NOT EXISTS idx_notification_read_status_task_id ON notification_read_status(task_id);
CREATE INDEX IF NOT EXISTS idx_notification_read_status_is_read ON notification_read_status(is_read);

-- Verify it was created
\dt notification_read_status
```

**Option 2: Using pgAdmin**
1. Open pgAdmin
2. Connect to your database
3. Right-click on your database > Query Tool
4. Paste the SQL above (without the \dt command)
5. Click Execute

**Option 3: One-line command (if psql is in your PATH)**
```bash
psql -U postgres -d stp_operations -c "CREATE TABLE IF NOT EXISTS notification_read_status (id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, is_read BOOLEAN DEFAULT false, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id, task_id)); CREATE INDEX IF NOT EXISTS idx_notification_read_status_user_id ON notification_read_status(user_id); CREATE INDEX IF NOT EXISTS idx_notification_read_status_task_id ON notification_read_status(task_id); CREATE INDEX IF NOT EXISTS idx_notification_read_status_is_read ON notification_read_status(is_read);"
```

## After Creating Table

### Step 1: Verify Table Exists
```bash
cd d:\Cumulus Clad\STP_NTC_infra\backend
node test-notifications.js
```

This should show:
```
✓ Table exists: true
```

### Step 2: Restart Backend (IMPORTANT!)
```bash
# Stop backend (Ctrl+C)
npm run dev
```

### Step 3: Test in Browser
1. Hard refresh (Ctrl+Shift+R)
2. Click notification bell
3. Should work now!

## What Credentials to Use

**Default PostgreSQL:**
- Username: `postgres`
- Password: (your postgres password)
- Database: `stp_operations`
- Host: `localhost`
- Port: `5432`

**If you don't remember the password:**
Check your `.env` file in the backend directory:
```
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/DATABASE_NAME"
```

## Still Getting Errors?

Share the output of:
```bash
node test-notifications.js
```

This will tell us exactly what's wrong.

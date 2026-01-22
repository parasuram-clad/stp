# Notification System - Prisma Migration Guide

## ✅ Changes Made to Prisma Schema

I've updated your `schema.prisma` file with the following:

### 1. Added NotificationReadStatus Model

```prisma
model NotificationReadStatus {
  id        String   @id @default(uuid())
  userId    String
  taskId    String
  isRead    Boolean  @default(false)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  // Relations
  user User @relation("NotificationReadStatus", fields: [userId], references: [id], onDelete: Cascade)
  task Task @relation("NotificationReadStatus", fields: [taskId], references: [id], onDelete: Cascade)

  @@unique([userId, taskId])
  @@index([userId])
  @@index([taskId])
  @@index([isRead])
  @@map("notification_read_status")
}
```

### 2. Updated User Model
- Added: `notificationReadStatus NotificationReadStatus[] @relation("NotificationReadStatus")`

### 3. Updated Task Model
- Added: `notificationReadStatus NotificationReadStatus[] @relation("NotificationReadStatus")`

## 🚀 Run the Migration

Execute the following commands in your terminal:

### Step 1: Navigate to Backend Directory
```bash
cd d:\Cumulus Clad\STP_NTC_infra\backend
```

### Step 2: Create and Apply Migration
```bash
npx prisma migrate dev --name add_notification_read_status
```

This command will:
- ✅ Create a new migration file
- ✅ Apply the migration to your database
- ✅ Create the `notification_read_status` table
- ✅ Update Prisma Client

### Step 3: Restart Backend Server

After the migration completes:
```bash
# Stop the current server (Ctrl+C)
# Then restart:
npm run dev
```

## 📋 What the Migration Does

The migration will create a new table `notification_read_status` with:

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `user_id` | UUID | Foreign key to users |
| `task_id` | UUID | Foreign key to tasks |
| `is_read` | Boolean | Read status flag |
| `created_at` | Timestamp | Creation timestamp |
| `updated_at` | Timestamp | Last update timestamp |

**Constraints:**
- Unique constraint on (user_id, task_id) - prevents duplicates
- Indexes on user_id, task_id, and is_read for performance

## ✅ Verification Steps

After running the migration:

### 1. Check Database
```bash
npx prisma studio
```
You should see the new `notification_read_status` table

### 2. Test Notifications

**As Process Engineer:**
1. Complete a task
2. Submit it to Plant Manager

**As Plant Manager:**
1. Login and check notification bell
2. Should see the submitted task notification
3. Click to view notification
4. Mark as read
5. Badge count should update

## 🔍 Troubleshooting

### If migration fails:
1. Check your DATABASE_URL in `.env` file
2. Ensure PostgreSQL is running
3. Check for existing table conflicts

### If "relation already exists" error:
```bash
# Reset the database (⚠️ This will delete all data!)
npx prisma migrate reset

# Then run the migration again
npx prisma migrate dev
```

### To check migration status:
```bash
npx prisma migrate status
```

## 📊 Current Notification Flow

### Admin & Plant Manager
1. See tasks submitted to them (status-based)
2. See all overdue tasks
3. Can mark notifications as read
4. Read status tracked in `notification_read_status`

### Engineers
1. See tasks assigned to them (last 7 days)
2. See their overdue tasks
3. Can mark notifications as read
4. Read status tracked in `notification_read_status`

## 🎯 Next Steps

After successful migration:
1. ✅ Backend server will use Prisma for all database operations
2. ✅ Notifications will work with proper read tracking
3. ✅ Badge count will show accurate unread count
4. ✅ All notification features will be functional

## 📝 Notes

- The migration is **safe** - it only adds a new table
- Existing data is **not affected**
- The table uses UUID for consistency with your schema
- Cascade delete ensures data integrity
- Indexes are added for query performance

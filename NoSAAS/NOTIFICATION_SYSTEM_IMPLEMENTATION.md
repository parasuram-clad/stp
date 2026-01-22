# Notification System Implementation Summary

## Overview
Implemented a comprehensive role-based notification system that dynamically generates notifications based on task states and user roles.

## Changes Made

### 1. Backend Changes

#### Database Migration (`backend/src/database/migrate.js`)
- Added `notification_read_status` table to track which task-based notifications each user has read
- Table structure:
  - `id`: UUID primary key
  - `user_id`: Foreign key to users table
  - `task_id`: Foreign key to tasks table
  - `is_read`: Boolean flag
  - `created_at` and `updated_at`: Timestamps
  - Unique constraint on (user_id, task_id)

#### Notification Controller (`backend/src/controllers/notificationController.js`)
Completely refactored to generate dynamic notifications:

**`getNotifications()`**:
- **For Admin:**
  - Tasks with status 'SubmittedToAdmin'
  - All overdue tasks (due_date < NOW() and not completed/verified/approved)

- **For Plant Manager:**
  - Tasks with status 'SubmittedToPlantManager'
  - All overdue tasks

- **For Engineers (Mechanical, Process, Lab):**
  - Tasks assigned to them (created in last 7 days)
  - Overdue tasks assigned to them or created by them

**`markAsRead()`**:
- Stores read status in `notification_read_status` table
- Uses task_id as identifier instead of notification_id

**`markAllAsRead()`**:
- Marks all relevant tasks for the user's role as read
- Bulk inserts/updates in `notification_read_status` table

**`deleteNotification()`**:
- Removes entry from `notification_read_status` table
- Effectively dismisses the notification for that user

**`getUnreadCount()`**:
- Calculates unread count dynamically based on role
- Joins tasks with notification_read_status to exclude read notifications

### 2. Frontend Changes

#### App Component (`STP/src/App.tsx`)
- Added `notificationService` import
- Added `unreadCount` state
- Added `fetchUnreadCount()` function
- Auto-refreshes notification count every 30 seconds
- Refreshes count when notification panel closes
- Updated notification badge to show actual count

 (only appears when count > 0)
- Shows "99+" for counts over 99

#### Notification Center (`STP/src/components/NotificationCenter.tsx`)
- Updated `handleMarkAsRead()` to use task_id
- Updated `handleDeleteNotification()` to use task_id
- Added notification types:
  - `task_assigned` (blue)
  - `task_submitted` (purple) - NEW
  - `task_overdue` (red)
- Updated icon colors to differentiate notification types
- Added null checks for task_id before handler calls

#### Type Definitions (`STP/src/utils/mockData.ts`)
- Updated `Notification` interface:
  - Added `task_submitted` to type union
  - Added optional `task_id` field

### 3. Notification Display Rules

#### Admin
1. **Submitted Tasks**: Shows tasks submitted to admin for final approval
2. **Overdue Tasks**: Shows ALL overdue tasks in the system

#### Plant Manager
1. **Submitted Tasks**: Shows tasks submitted to plant manager for review
2. **Overdue Tasks**: Shows ALL overdue tasks in the system

#### Engineers (Mechanical, Process, Lab)
1. **Assigned Tasks**: Shows tasks assigned to them (last 7 days)
2. **Overdue Tasks**: Shows only THEIR overdue tasks (assigned to or created by them)

### 4. Key Features

#### Dynamic Notifications
- Notifications are NOT stored persistently
- Generated in real-time based on current task states
- Always reflects the latest data

#### Smart Read Tracking
- Uses separate `notification_read_status` table
- Tracks by (user_id, task_id) combination
- Survives across notification refreshes

#### Performance Optimized
- Uses indexed queries on tasks table
- Limits results to prevent overwhelming the UI
- Efficient JOIN queries for unread count

#### User Experience
- Auto-refresh every 30 seconds
- Immediate updates when panel closes
- Visual badges show unread count
- Color-coded notifications by type
- One-click mark as read
- Dismissible notifications

## Migration Instructions

### Database Setup
1. Run the migration to create the `notification_read_status` table:
   ```bash
   cd backend
   node src/database/migrate.js
   ```

### Restart Backend
After running the migration, restart the backend server:
```bash
npm run dev
```

## Testing Checklist

### Admin User
- [ ] See tasks submitted to admin
- [ ] See all overdue tasks
- [ ] Badge count updates correctly
- [ ] Mark as read works
- [ ] Mark all as read works
- [ ] Delete notification works

### Plant Manager
- [ ] See tasks submitted to plant manager
- [ ] See all overdue tasks
- [ ] Badge count updates correctly
- [ ] Mark as read works
- [ ] Mark all as read works
- [ ] Delete notification works

### Engineers
- [ ] See newly assigned tasks
- [ ] See only their overdue tasks
- [ ] Badge count updates correctly
- [ ] Mark as read works
- [ ] Mark all as read works
- [ ] Delete notification works

## Notes

- Notifications auto-refresh every 30 seconds
- Read state persists across sessions (stored in database)
- Dismissed notifications won't show up again until task state changes
- Overdue calculation: `due_date < NOW() AND status NOT IN ('Completed', 'Verified', 'ApprovedByAdmin')`
- Task assignment notifications show only tasks from last 7 days to avoid overwhelming engineers

## Future Enhancements (Optional)

1. Add WebSocket support for real-time notifications
2. Add email notifications for critical tasks
3. Add notification preferences per user
4. Add notification history view
5. Add more notification types (task completion, approval, rejection, etc.)

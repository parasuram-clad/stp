# Task Recurrence - Quick Reference Card

## 📋 Overview
Handle recurring tasks with multiple scheduled instances using the `TaskRecurrence` model.

## 🗄️ Database Models

### Task (Parent)
- Stores the main recurring task information
- `type`: "Recurring" or "OneTime"
- `recurrence`: "Daily", "Weekly", "Monthly", "Quarterly"
- `recurrenceCount`: Total number of instances (e.g., 3)

### TaskRecurrence (Child)
- Stores individual scheduled instances
- Each instance has its own scheduled time and completion tracking

## 🔑 Key Fields

| Field | Type | Description |
|-------|------|-------------|
| `recurrenceNumber` | Int | Which occurrence (1, 2, 3, ...) |
| `scheduledDate` | Date | Date when this instance should occur |
| `scheduledTime` | Time | Time when this instance should occur |
| `isCompleted` | Boolean | Completion status |
| `completedAt` | DateTime? | System datetime when marked complete |
| `completedById` | String? | User who completed it |
| `updatedById` | String? | User who last updated it (audit) |
| `deletedById` | String? | User who deleted it (audit) |

## 💡 Common Queries

### Create Recurring Task
```typescript
// 1. Create task
const task = await prisma.task.create({
  data: { type: "Recurring", recurrenceCount: 3, ... }
});

// 2. Create instances
await prisma.taskRecurrence.createMany({
  data: [
    { taskId: task.id, recurrenceNumber: 1, scheduledDate: new Date("2026-01-12"), scheduledTime: new Date("1970-01-01T10:00:00") },
    { taskId: task.id, recurrenceNumber: 2, scheduledDate: new Date("2026-01-12"), scheduledTime: new Date("1970-01-01T14:00:00") },
    { taskId: task.id, recurrenceNumber: 3, scheduledDate: new Date("2026-01-12"), scheduledTime: new Date("1970-01-01T18:00:00") },
  ]
});
```

### Get Task with Recurrences
```typescript
const task = await prisma.task.findUnique({
  where: { id: taskId },
  include: {
    recurrences: {
      orderBy: { recurrenceNumber: 'asc' }
    }
  }
});
```

### Complete a Recurrence
```typescript
await prisma.taskRecurrence.update({
  where: { id: recurrenceId },
  data: {
    isCompleted: true,
    completedAt: new Date(),
    completedById: userId,
    updatedById: userId  // Track who updated it
  }
});
```

### Find Pending Recurrences
```typescript
await prisma.taskRecurrence.findMany({
  where: {
    tenantId: tenantId,
    isCompleted: false,
    isDeleted: false
  }
});
```

### Find Overdue Recurrences
```typescript
await prisma.taskRecurrence.findMany({
  where: {
    tenantId: tenantId,
    isCompleted: false,
    scheduledDate: { lt: new Date() }
  }
});
```

## 📊 Example Data

**Task:**
```json
{
  "id": "task-123",
  "title": "Water Quality Check",
  "type": "Recurring",
  "recurrence": "Daily",
  "recurrenceCount": 3
}
```

**TaskRecurrence Instances:**
```json
[
  {
    "recurrenceNumber": 1,
    "scheduledDate": "2026-01-12",
    "scheduledTime": "10:00:00",
    "isCompleted": true,
    "completedAt": "2026-01-12T10:15:00"
  },
  {
    "recurrenceNumber": 2,
    "scheduledDate": "2026-01-12",
    "scheduledTime": "14:00:00",
    "isCompleted": true,
    "completedAt": "2026-01-12T14:20:00"
  },
  {
    "recurrenceNumber": 3,
    "scheduledDate": "2026-01-12",
    "scheduledTime": "18:00:00",
    "isCompleted": false,
    "completedAt": null
  }
]
```

## 🎯 Use Cases

1. **Daily Checks**: Multiple checks throughout the day
2. **Shift-based Tasks**: Different times for different shifts
3. **Periodic Maintenance**: Regular intervals with tracking
4. **Quality Control**: Multiple sampling times per day

## ⚡ Next Steps

1. Run migration: `npx prisma migrate dev --name add_task_recurrence`
2. Generate client: `npx prisma generate`
3. Update controllers to create recurrences when creating recurring tasks
4. Update UI to display recurrence progress
5. Add notifications for upcoming/overdue recurrences

## 📚 Full Documentation

See `TASK_RECURRENCE_GUIDE.md` for complete implementation details.

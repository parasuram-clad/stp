# Task Recurrence Implementation Guide

## Overview
This document explains how to implement and use the `TaskRecurrence` model for handling recurring tasks with multiple scheduled instances.

## Database Schema

### TaskRecurrence Model
The `TaskRecurrence` model stores individual scheduled instances for recurring tasks. Each record represents one occurrence of a recurring task.

**Fields:**
- `id`: Unique identifier (UUID)
- `tenantId`: Tenant identifier
- `taskId`: Reference to the parent Task
- `recurrenceNumber`: Sequential number (1, 2, 3, etc.) indicating which occurrence this is
- `scheduledDate`: Date when this specific instance should occur (Date type)
- `scheduledTime`: Time when this specific instance should occur (Time type)
- `isCompleted`: Boolean flag indicating completion status
- `completedAt`: Actual completion timestamp (system datetime when marked complete)
- `completedById`: User who completed this instance
- `notes`: Optional notes for this specific instance
- `isDeleted`: Soft delete flag
- `updatedById`: User who last updated this instance (audit trail)
- `deletedById`: User who deleted this instance (audit trail)
- `createdAt`: Record creation timestamp
- `updatedAt`: Record update timestamp

**Relations:**
- `tenant`: Belongs to a Tenant
- `task`: Belongs to a Task
- `completedBy`: Belongs to a User (who completed it)
- `updatedBy`: Belongs to a User (who last updated it)
- `deletedBy`: Belongs to a User (who deleted it)

## Usage Examples

### 1. Creating a Recurring Task with Multiple Instances

When a user creates a recurring task with `recurrenceCount = 3`, you should:

```typescript
// Example: Create a recurring task
const task = await prisma.task.create({
  data: {
    tenantId: "tenant-uuid",
    title: "Daily Water Quality Check",
    description: "Check water quality parameters",
    type: "Recurring",
    priority: "High",
    status: "Pending",
    recurrence: "Daily",
    recurrenceCount: 3,
    dueDate: new Date("2026-01-12"),
    assignedToId: "user-uuid",
    createdById: "creator-uuid",
    // ... other fields
  }
});

// Create individual recurrence instances
const recurrenceInstances = [
  {
    tenantId: "tenant-uuid",
    taskId: task.id,
    recurrenceNumber: 1,
    scheduledDate: new Date("2026-01-12"),
    scheduledTime: new Date("1970-01-01T10:00:00"), // 10am
  },
  {
    tenantId: "tenant-uuid",
    taskId: task.id,
    recurrenceNumber: 2,
    scheduledDate: new Date("2026-01-12"),
    scheduledTime: new Date("1970-01-01T14:00:00"), // 2pm
  },
  {
    tenantId: "tenant-uuid",
    taskId: task.id,
    recurrenceNumber: 3,
    scheduledDate: new Date("2026-01-12"),
    scheduledTime: new Date("1970-01-01T18:00:00"), // 6pm
  },
];

await prisma.taskRecurrence.createMany({
  data: recurrenceInstances,
});
```

### 2. Fetching a Task with All Recurrence Instances

```typescript
const taskWithRecurrences = await prisma.task.findUnique({
  where: { id: "task-uuid" },
  include: {
    recurrences: {
      where: { isDeleted: false },
      orderBy: { recurrenceNumber: 'asc' },
      include: {
        completedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          }
        }
      }
    },
    assignedTo: true,
    checklist: true,
  }
});

// Access recurrence instances
console.log(`Task has ${taskWithRecurrences.recurrences.length} recurrences`);
taskWithRecurrences.recurrences.forEach(recurrence => {
  console.log(`Recurrence ${recurrence.recurrenceNumber}: 
    Scheduled: ${recurrence.scheduledDate} at ${recurrence.scheduledTime}
    Completed: ${recurrence.isCompleted}
    ${recurrence.completedAt ? `Completed at: ${recurrence.completedAt}` : 'Not completed yet'}
  `);
});
```

### 3. Marking a Recurrence Instance as Complete

```typescript
const completeRecurrence = async (
  recurrenceId: string, 
  userId: string
) => {
  return await prisma.taskRecurrence.update({
    where: { id: recurrenceId },
    data: {
      isCompleted: true,
      completedAt: new Date(), // System datetime
      completedById: userId,
      updatedById: userId, // Track who updated it
    }
  });
};

// Usage
await completeRecurrence("recurrence-uuid", "user-uuid");
```

### 4. Querying Pending Recurrences

```typescript
// Get all pending recurrences for a tenant
const pendingRecurrences = await prisma.taskRecurrence.findMany({
  where: {
    tenantId: "tenant-uuid",
    isCompleted: false,
    isDeleted: false,
    scheduledDate: {
      lte: new Date(), // Past or current date
    }
  },
  include: {
    task: {
      include: {
        assignedTo: true,
      }
    }
  },
  orderBy: [
    { scheduledDate: 'asc' },
    { scheduledTime: 'asc' },
  ]
});
```

### 5. Querying Overdue Recurrences

```typescript
// Get overdue recurrences (scheduled date/time passed but not completed)
const overdueRecurrences = await prisma.taskRecurrence.findMany({
  where: {
    tenantId: "tenant-uuid",
    isCompleted: false,
    isDeleted: false,
    scheduledDate: {
      lt: new Date(), // Past date
    }
  },
  include: {
    task: true,
  }
});
```

### 6. Getting Completion Statistics

```typescript
// Get completion stats for a task
const getTaskCompletionStats = async (taskId: string) => {
  const recurrences = await prisma.taskRecurrence.findMany({
    where: {
      taskId,
      isDeleted: false,
    }
  });

  const total = recurrences.length;
  const completed = recurrences.filter(r => r.isCompleted).length;
  const pending = total - completed;
  const completionRate = total > 0 ? (completed / total) * 100 : 0;

  return {
    total,
    completed,
    pending,
    completionRate: completionRate.toFixed(2) + '%',
  };
};
```

## Frontend Implementation

### Creating Recurring Task Form

```typescript
interface RecurrenceInput {
  recurrenceNumber: number;
  scheduledDate: Date;
  scheduledTime: Date;
}

const handleCreateRecurringTask = async (formData: any) => {
  // 1. Create the task
  const taskResponse = await fetch('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({
      ...formData,
      type: 'Recurring',
      recurrenceCount: formData.recurrenceCount,
    }),
  });
  
  const task = await taskResponse.json();

  // 2. Create recurrence instances
  const recurrences: RecurrenceInput[] = formData.recurrenceTimes.map(
    (item: { date: Date, time: Date }, index: number) => ({
      recurrenceNumber: index + 1,
      scheduledDate: item.date,
      scheduledTime: item.time,
    })
  );

  await fetch(`/api/tasks/${task.id}/recurrences`, {
    method: 'POST',
    body: JSON.stringify({ recurrences }),
  });
};
```

### Displaying Recurrence Progress

```tsx
interface TaskRecurrenceProps {
  task: Task & { recurrences: TaskRecurrence[] };
}

const TaskRecurrenceProgress: React.FC<TaskRecurrenceProps> = ({ task }) => {
  const completed = task.recurrences.filter(r => r.isCompleted).length;
  const total = task.recurrences.length;

  return (
    <div>
      <h3>{task.title}</h3>
      <p>Progress: {completed} / {total} completed</p>
      
      <div className="recurrence-list">
        {task.recurrences.map(recurrence => (
          <div key={recurrence.id} className="recurrence-item">
            <span>Recurrence {recurrence.recurrenceNumber}</span>
            <span>Scheduled: {new Date(recurrence.scheduledDate).toLocaleDateString()} at {new Date(recurrence.scheduledTime).toLocaleTimeString()}</span>
            <span>
              {recurrence.isCompleted ? (
                <>✓ Completed at {new Date(recurrence.completedAt!).toLocaleString()}</>
              ) : (
                <>⏳ Pending</>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
```

## Backend API Endpoints

### Suggested Controller Methods

```typescript
// taskController.ts

// Create task with recurrences
export const createRecurringTask = async (req: Request, res: Response) => {
  const { recurrences, ...taskData } = req.body;
  
  const task = await prisma.task.create({
    data: taskData,
  });

  if (taskData.type === 'Recurring' && recurrences?.length > 0) {
    await prisma.taskRecurrence.createMany({
      data: recurrences.map((r: any, index: number) => ({
        tenantId: taskData.tenantId,
        taskId: task.id,
        recurrenceNumber: index + 1,
        scheduledDate: r.scheduledDate,
        scheduledTime: r.scheduledTime,
      })),
    });
  }

  return res.status(201).json(task);
};

// Get task with recurrences
export const getTaskWithRecurrences = async (req: Request, res: Response) => {
  const { taskId } = req.params;
  
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      recurrences: {
        where: { isDeleted: false },
        orderBy: { recurrenceNumber: 'asc' },
        include: { completedBy: true },
      },
    },
  });

  return res.json(task);
};

// Complete a recurrence instance
export const completeRecurrence = async (req: Request, res: Response) => {
  const { recurrenceId } = req.params;
  const { userId, notes } = req.body;

  const recurrence = await prisma.taskRecurrence.update({
    where: { id: recurrenceId },
    data: {
      isCompleted: true,
      completedAt: new Date(),
      completedById: userId,
      updatedById: userId, // Track who updated it
      notes,
    },
  });

  return res.json(recurrence);
};
```

## Migration Steps

1. **Update Prisma Schema**: Already done ✓
2. **Generate Prisma Client**: Run `npx prisma generate`
3. **Create Migration**: Run `npx prisma migrate dev --name add_task_recurrence`
4. **Update Controllers**: Add methods to handle recurrence creation and completion
5. **Update API Routes**: Add endpoints for recurrence management
6. **Update Frontend**: Add UI for creating and tracking recurrences
7. **Update Documentation**: Update API documentation (Swagger/OpenAPI)

## Best Practices

1. **Always create recurrence instances when creating a recurring task**
2. **Use transactions when creating tasks with recurrences** to ensure data consistency
3. **Index scheduledDate and isCompleted** for efficient querying (already done in schema)
4. **Soft delete recurrences** instead of hard deleting them
5. **Track completedById** to maintain audit trail
6. **Use scheduledDate and scheduledTime for notifications** to remind users of upcoming recurrences
7. **Consider timezone handling** when storing and displaying dates and times
8. **Track audit fields (updatedById, deletedById)** to maintain complete audit trail

## Notifications Integration

```typescript
// Example: Create notifications for upcoming recurrences
const createRecurrenceNotifications = async (taskId: string) => {
  const recurrences = await prisma.taskRecurrence.findMany({
    where: {
      taskId,
      isCompleted: false,
      isDeleted: false,
    },
    include: {
      task: {
        include: {
          assignedTo: true,
        }
      }
    }
  });

  for (const recurrence of recurrences) {
    // Combine date and time for notification scheduling
    const scheduledDateTime = new Date(recurrence.scheduledDate);
    const timeOnly = new Date(recurrence.scheduledTime);
    scheduledDateTime.setHours(timeOnly.getHours(), timeOnly.getMinutes());
    
    // Create notification 1 hour before scheduled time
    const notificationTime = new Date(scheduledDateTime);
    notificationTime.setHours(notificationTime.getHours() - 1);

    await prisma.notification.create({
      data: {
        tenantId: recurrence.tenantId,
        userId: recurrence.task.assignedToId!,
        type: 'TaskAssigned',
        message: `Upcoming task: ${recurrence.task.title} - Recurrence ${recurrence.recurrenceNumber} on ${recurrence.scheduledDate} at ${recurrence.scheduledTime}`,
        // Schedule notification for 1 hour before
      }
    });
  }
};
```

## Summary

The `TaskRecurrence` model provides a flexible and scalable way to handle recurring tasks with multiple scheduled instances. Each recurrence instance can be tracked independently with its own scheduled date, scheduled time, completion status, and completion timestamp. The model also includes comprehensive audit fields (updatedById, deletedById) to maintain a complete audit trail, making it easy to monitor task progress, track changes, and send timely notifications.

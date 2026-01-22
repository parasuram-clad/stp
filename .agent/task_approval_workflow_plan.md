# Task Approval Workflow Implementation Plan

## Overview
Implement a multi-level approval workflow for completed tasks with Plant Manager and Admin approval stages.

## Requirements Summary

### Workflow Flow:
1. **Task Completion & Submission**:
   - When a task status is changed to "Completed", show "Submit" button instead of "Save Changes"
   - Submitted by: Process Manager, Mechanical Engineer, or Lab Engineer
   - Submission sends task to Plant Manager for approval

2. **Plant Manager Review**:
   - Can Approve → Sends to Admin
   - Can Reject → Sends back to submitter with ability to edit checklists, expenses, documents
   - Re-submission is marked as "Re-submitted"

3. **Admin Review (after Plant Manager approval)**:
   - Can Approve → Task fully approved, notifications sent to Plant Manager and submitter
   - Can Reject → Sends back to both Plant Manager and submitter
     - Submitter edits and re-submits to Plant Manager
     - Plant Manager can approve/reject again

4. **Notifications**:
   - On Admin approval: Notify Plant Manager and submitter
   - On rejection: Notify relevant parties

## Database Schema Changes

### 1. Update TaskStatus Enum
Add new statuses:
- `SubmittedToPlantManager`
- `ApprovedByPlantManager`
- `RejectedByPlantManager`
- `SubmittedToAdmin`
- `ApprovedByAdmin`
- `RejectedByAdmin`

### 2. Add Task Approval Fields
```prisma
model Task {
  // ... existing fields
  
  // Approval workflow fields
  submittedById          String?
  submittedAt            DateTime?
  plantManagerApprovedById String?
  plantManagerApprovedAt   DateTime?
  plantManagerRejectedById String?
  plantManagerRejectedAt   DateTime?
  plantManagerRejectionReason String?
  adminApprovedById      String?
  adminApprovedAt        DateTime?
  adminRejectedById      String?
  adminRejectedAt        DateTime?
  adminRejectionReason   String?
  submissionCount        Int @default(0) // Track re-submissions
  
  // Relations
  submittedBy            User? @relation("TaskSubmitter", fields: [submittedById], references: [id])
  plantManagerApprovedBy User? @relation("TaskPlantManagerApprover", fields: [plantManagerApprovedById], references: [id])
  plantManagerRejectedBy User? @relation("TaskPlantManagerRejecter", fields: [plantManagerRejectedById], references: [id])
  adminApprovedBy        User? @relation("TaskAdminApprover", fields: [adminApprovedById], references: [id])
  adminRejectedBy        User? @relation("TaskAdminRejecter", fields: [adminRejectedById], references: [id])
}
```

### 3. Update User Model Relations
```prisma
model User {
  // ... existing relations
  
  submittedTasks              Task[] @relation("TaskSubmitter")
  plantManagerApprovedTasks   Task[] @relation("TaskPlantManagerApprover")
  plantManagerRejectedTasks   Task[] @relation("TaskPlantManagerRejecter")
  adminApprovedTasks          Task[] @relation("TaskAdminApprover")
  adminRejectedTasks          Task[] @relation("TaskAdminRejecter")
}
```

### 4. Update NotificationType Enum
Add new notification types:
- `TaskSubmittedForApproval`
- `TaskApprovedByPlantManager`
- `TaskRejectedByPlantManager`
- `TaskApprovedByAdmin`
- `TaskRejectedByAdmin`

## Backend Implementation

### 1. New API Endpoints

#### Submit Task for Approval
```
POST /api/tasks/:id/submit
Body: { }
Response: Updated task with status "SubmittedToPlantManager"
```

#### Plant Manager Approve/Reject
```
POST /api/tasks/:id/plant-manager-approve
Body: { }
Response: Updated task with status "ApprovedByPlantManager" → "SubmittedToAdmin"

POST /api/tasks/:id/plant-manager-reject
Body: { reason: string }
Response: Updated task with status "RejectedByPlantManager"
```

#### Admin Approve/Reject
```
POST /api/tasks/:id/admin-approve
Body: { }
Response: Updated task with status "ApprovedByAdmin"

POST /api/tasks/:id/admin-reject
Body: { reason: string }
Response: Updated task with status "RejectedByAdmin"
```

### 2. Controller Functions
- `submitTaskForApproval(req, res)`
- `plantManagerApproveTask(req, res)`
- `plantManagerRejectTask(req, res)`
- `adminApproveTask(req, res)`
- `adminRejectTask(req, res)`

### 3. Notification Service
Create helper function to send notifications:
```javascript
async function sendTaskApprovalNotification(taskId, type, recipientIds, message)
```

## Frontend Implementation

### 1. Update TaskManagement.tsx

#### Modify TaskDetailsModal
- Detect when status is "Completed"
- Show "Submit" button instead of "Save Changes"
- Handle submission flow
- Show approval/rejection UI for Plant Manager and Admin
- Show rejection reason and allow re-editing

#### Add Approval Actions Component
```tsx
<TaskApprovalActions 
  task={task}
  currentUser={currentUser}
  onApprove={handleApprove}
  onReject={handleReject}
/>
```

### 2. Update Task Service (taskService.ts)
Add new methods:
- `submitTask(taskId)`
- `plantManagerApprove(taskId)`
- `plantManagerReject(taskId, reason)`
- `adminApprove(taskId)`
- `adminReject(taskId, reason)`

### 3. UI States to Handle
- **Submitter View**:
  - Can submit when status is "Completed"
  - Can see rejection reason
  - Can edit and re-submit when rejected
  - See "Re-submitted" badge when submissionCount > 1

- **Plant Manager View**:
  - See tasks with status "SubmittedToPlantManager"
  - Approve/Reject buttons
  - See "Re-submitted" badge

- **Admin View**:
  - See tasks with status "SubmittedToAdmin"
  - Approve/Reject buttons
  - Final approval sends notifications

## Implementation Steps

1. ✅ Update Prisma schema
2. ✅ Run migration
3. ✅ Update backend task controller
4. ✅ Add new API routes
5. ✅ Update frontend task service
6. ✅ Update TaskManagement component
7. ✅ Add approval UI components
8. ✅ Implement notification system
9. ✅ Test complete workflow
10. ✅ Handle edge cases

## Testing Checklist

- [ ] Process Engineer can submit completed task
- [ ] Mechanical Engineer can submit completed task
- [ ] Lab Engineer can submit completed task
- [ ] Plant Manager receives submission
- [ ] Plant Manager can approve → goes to Admin
- [ ] Plant Manager can reject → goes back to submitter
- [ ] Submitter can edit and re-submit
- [ ] Re-submission shows "Re-submitted" badge
- [ ] Admin receives approved tasks
- [ ] Admin can approve → notifications sent
- [ ] Admin can reject → goes to both Plant Manager and submitter
- [ ] Final approval notifications work
- [ ] Cannot submit without completing checklist
- [ ] Cannot submit without expense amounts (if applicable)

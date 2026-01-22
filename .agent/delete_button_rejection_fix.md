# Delete Button Fix in Rejection Flow

## Issue
When a task was rejected by Admin or Plant Manager and sent back to the user (e.g., Process Engineer), the Delete button was incorrectly showing in the task details modal.

## Root Cause
The issue had two components:

1. **State Synchronization Issue**: The `currentTask` state in the `TaskDetailsModal` component was initialized with the `task` prop but was not being updated when the full task details were fetched from the server. This meant that the Delete button visibility logic was checking against stale task data.

2. **Condition Structure**: While the original code included rejected statuses in the exclusion array, making the checks more explicit improves code clarity and maintainability.

## Changes Made

### 1. Updated State Synchronization (Line 430)
**File**: `STP/src/components/TaskManagement.tsx`

Added `setCurrentTask(fullTask)` to ensure the `currentTask` state is updated with the latest task data when fetching task details:

```typescript
// Sync local status and currentTask with fetched task
setLocalStatus(fullTask.status);
setCurrentTask(fullTask);  // Added this line
```

### 2. Improved Delete Button Visibility Logic (Lines 946-949)
**File**: `STP/src/components/TaskManagement.tsx`

Made the rejection status checks more explicit by separating them from the array check:

```typescript
{(currentUser.role === 'Admin' || (task.createdById && task.createdById === currentUser.id)) &&
  !['SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager', 'ApprovedByAdmin'].includes(currentTask.status) &&
  currentTask.status !== 'RejectedByPlantManager' &&
  currentTask.status !== 'RejectedByAdmin' && (
    <button
      onClick={() => onDelete(task.id)}
      className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
    >
      Delete Task
    </button>
  )}
```

## Expected Behavior After Fix

1. **For Rejected Tasks**: When a task has status `'RejectedByPlantManager'` or `'RejectedByAdmin'`, the Delete button will NOT be displayed, regardless of who is viewing the task.

2. **For Normal Tasks**: The Delete button will only show for:
   - Admin users (can delete any task)
   - The user who created the task
   - Only when the task is NOT in any of these statuses:
     - SubmittedToPlantManager
     - SubmittedToAdmin
     - ApprovedByPlantManager
     - ApprovedByAdmin
     - RejectedByPlantManager
     - RejectedByAdmin

## Testing Recommendations

1. Create a task as a Process Engineer
2. Complete the task and submit for approval
3. Have Plant Manager reject the task
4. Log back in as the Process Engineer
5. Open the rejected task
6. Verify that the Delete button is NOT visible
7. Repeat the test with Admin rejection

## Related Files
- `STP/src/components/TaskManagement.tsx` - Main component with the fix
- `Backend/src/controllers/taskController.js` - Backend rejection logic (no changes needed)

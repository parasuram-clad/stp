# Dashboard - Complete Code Flow Documentation

This document provides a comprehensive overview of the Dashboard ("Control Center"), which serving as the operational hub of the STP application. It details how stats are aggregated, how recent activity is fetched, and how role-based insights are displayed.

---

## 📁 File Structure Overview

### **Frontend (STP)**
- **Component**: `STP/src/components/Dashboard.tsx` - The central dashboard UI.
- **Services**: 
    - `taskService.ts`: Fetches task statistics and the full task list for the "Recent Tasks" section.
    - `expenseService.ts`: Fetches expense statistics and the list for "Recent Expense Requests".
- **Navigation**: Uses `react-router-dom` to link to specific actions (e.g., Create Task).

### **Backend**
- **Controllers**:
    - `taskController.js`: Handles `getTaskStats` (high-level counts).
    - `expenseController.js`: Handles `getExpenseStats` (monetary sums).
- **Database**: Aggregation of `tasks`, `expenses`, and `task_checklist_progress` tables.

---

## 🔄 Complete Flow for Each Operation

### 1️⃣ **INITIAL DATA LOAD (Dashboard Stats)**

The dashboard performs multiple parallel API calls on mount to populate the status cards and recent activity lists.

#### **Frontend Flow**

**File**: `STP/src/components/Dashboard.tsx`

```typescript
// Initial State (Lines 14-28)
const [stats, setStats] = useState({
    totalTasks: 0, completedTasks: 0, overdueTasks: 0,
    totalExpenseAmount: 0, approvedByAdminTasks: 0, ...
});

// Fetch Data Hook (Lines 34-80)
useEffect(() => {
    const fetchData = async () => {
        // Parallel execution for performance
        const [taskStats, expenseStats, tasks, expenses] = await Promise.all([
            taskService.getTaskStats(),
            expenseService.getExpenseStats(),
            taskService.getAllTasks(),
            expenseService.getAllExpenses()
        ]);

        // Mapping backend response to frontend state (Lines 44-58)
        setStats({
            totalTasks: taskStats.total,
            completedTasks: taskStats.completed,
            pendingTasks: taskStats.pending,
            inProgressTasks: taskStats.inProgress,
            overdueTasks: taskStats.overdue,
            totalExpenseAmount: expenseStats.totalAmount,
            approvedExpenseAmount: expenseStats.approvedAmount,
            ...approvalSpecificStats
        });

        // Processing Recent Tasks (Lines 60-71)
        const processedTasks = tasks
            .filter((t: any) => t.status !== 'ApprovedByAdmin')
            .sort((a: any, b: any) => ...); // Sort by Due Date ASC
        
        setRecentTasks(processedTasks.slice(0, 5));
        setRecentExpenses(expenses.slice(0, 3));
    };
    fetchData();
}, []);
```

---

#### **Backend Flow (Status Aggregation)**

**File**: `Backend/src/controllers/taskController.js`

```javascript
// getTaskStats (Lines 586-637)
exports.getTaskStats = async (req, res) => {
    // 1. Role-Based Filter: Only see what's relevant to your role
    // 2. Aggregate Query:
    // SELECT 
    //    COUNT(*) as total,
    //    COUNT(*) FILTER (WHERE status = 'Completed') as completed,
    //    COUNT(*) FILTER (WHERE status = 'InProgress') as inProgress,
    //    COUNT(*) FILTER (WHERE "dueDate" < CURRENT_DATE AND ...) as overdue
    // FROM tasks...
};
```

**File**: `Backend/src/controllers/expenseController.js`

```javascript
// getExpenseStats (Lines 554-603)
exports.getExpenseStats = async (req, res) => {
    // Aggregates SUM(expenseAmount) from task_checklist_progress
    // 'totalAmount' is everything recorded
    // 'approvedAmount' is only for tasks with status 'ApprovedByAdmin'
};
```

---

### 2️⃣ **APPROVAL WORKFLOW MONITORING**

The dashboard specifically exposes the internal state of the 4-tier approval workflow for Admins and Plant Managers.

- **Submitted to Plant Manager**: Tasks pending the first level of approval.
- **Approved by Plant Manager**: Tasks that moved to the next stage but aren't yet at the Admin level.
- **Submitted to Admin**: Tasks pending the final level of approval.
- **Approved by Admin**: Completed and verified tasks.

**Frontend Mapping (Lines 53-57)**:
- `submittedTasks`: Overall tasks awaiting action.
- `submittedToAdminTasks`: Specifically targets the `/tasks/stats` field of the same name.

---

### 3️⃣ **QUICK ACTIONS & NAVIGATION**

The dashboard provides contextual buttons based on the user's role.

- **Create New Task**: Navigates to `/tasks` with an `action: 'create'` state.
- **Generate Report**: Navigates to the Reports & Analytics module.
- **Sync SCADA**: (Admin/PM Only) Navigates to the SCADA monitoring section.

```typescript
// Navigation Handler (Lines 319-341)
<button onClick={() => navigate('/tasks', { state: { action: 'create' } })}>
    Create New Task
</button>
```

---

## 📊 Business Logic Definitions

### **Financial Metrics**
- **Total Expenses**: The non-monetary value sum of all checklist items recorded in the system for the user's visible tasks.
- **Approved Amount**: Specifically counts expenses from tasks that have reached the `ApprovedByAdmin` final status.

### **Urgency Metrics (The "Red" Card)**
- **Overdue**: Calculated as `(status = 'Pending' OR status = 'InProgress') AND dueDate < NOW()`.

---

## 🔐 Role-Based Visibility (RBAC)

- **Admin/PM**: View system-wide stats, all financial totals, and all pending approval submissions.
- **Engineers**: View stats for tasks they created or are assigned to. Financial totals reflect only their project scope.
- **Employees**: View stats limited strictly to their assigned checks and tasks.

---

## 📝 Design Patterns

1.  **Parallel Loading**: Uses `Promise.all` to avoid waterfalling API requests, reducing total dashboard load time.
2.  **Graceful Degrating**: If an API fails (e.g., Mock SCADA), the dashboard continues to load other stats.
3.  **Visual Feedback**: Uses `lucide-react` icons (Clock, DollarSign, Activity) matched with tailwind gradients to provide high glanceability for status.

---

**End of Documentation**

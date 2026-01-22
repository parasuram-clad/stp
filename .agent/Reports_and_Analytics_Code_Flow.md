# Reports & Analytics - Complete Code Flow Documentation

This document provides a comprehensive overview of the Reports & Analytics system, showing how the system aggregates data from tasks and expenses to generate operational insights and exports.

---

## 📁 File Structure Overview

### **Frontend (STP)**
- **Component**: `STP/src/components/Reports.tsx` - Main reporting UI, filtering logic, and export triggers.
- **Library (PDF)**: `jspdf` & `jspdf-autotable` - Used for generating PDF reports.
- **Library (Excel)**: `xlsx` - Used for generating Excel spreadsheets.
- **Services**: 
    - `taskService.ts`: Fetches task data and granular details.
    - `expenseService.ts`: Fetches expense data.

### **Backend**
- **Controllers**:
    - `taskController.js`: Provides `getAllTasks` and `getTaskStats`.
    - `expenseController.js`: Provides `getAllExpenses` and `getExpenseStats`.
- **Database**: Aggregation of `tasks`, `expenses`, and `task_checklist_progress` tables.

---

## 🔄 Complete Flow for Each Operation

### 1️⃣ **DATA AGGREGATION & FILTERING**

Unlike other modules that filter on the backend, the Reports module fetches all relevant data and performs **client-side filtering** to allow for instant toggling between "Today", "Week", "Month", and "Custom" ranges.

#### **Frontend Flow**

**File**: `STP/src/components/Reports.tsx`

```typescript
// Initial Data Fetch (Lines 29-45)
// Fetches all tasks and expenses once on mount
useEffect(() => {
    const fetchData = async () => {
        const [tasksData, expensesData] = await Promise.all([
            taskService.getAllTasks(),
            expenseService.getAllExpenses()
        ]);
        setTasks(tasksData);
        setExpenses(expensesData);
    };
    fetchData();
}, []);

// CLIENT-SIDE FILTERING LOGIC (Lines 48-96)
// Uses useMemo to re-filter data when dateRange or custom dates change
const { filteredTasks, filteredExpenses } = useMemo(() => {
    const start = ...; // Calculation of start/end based on 'today'|'week'|'month'|'quarter'
    const end = ...;

    const fTasks = tasks.filter(t => isWithinRange(t.dueDate || t.createdAt, start, end));
    const fExpenses = expenses.filter(e => isWithinRange(e.requestedAt, start, end));

    return { filteredTasks: fTasks, filteredExpenses: fExpenses };
}, [tasks, expenses, dateRange, startDate, endDate]);

// STATS CALCULATION (Lines 111-139)
const stats = {
    totalTasks: filteredTasks.length,
    completedTasks: filteredTasks.filter(t => t.status === 'Completed' || t.status === 'ApprovedByAdmin').length,
    totalExpenses: filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0),
    // ... other metrics like compliance and overdue counts
};
```

---

### 2️⃣ **DETAILED BREAKDOWN (Task Expansion)**

When a user expands a task in the detailed table, the system fetches checklist items and progress.

#### **Frontend Flow**

**File**: `STP/src/components/Reports.tsx`

```typescript
// Expansion Handler (Lines 140-157)
const handleTaskExpand = async (taskId: string) => {
    setExpandedTaskId(taskId);
    const details = await taskService.getTask(taskId); // Fetches checklist_items
    setExpandedTaskDetails(details);
};
```

**API Call**: `GET /api/tasks/{taskId}`

---

### 3️⃣ **REPORT EXPORT (PDF & EXCEL)**

The system generates reports by first fetching full details for ALL filtered tasks (to include checklist items) and then using client-side libraries to generate the files.

#### **A. PDF Generation**
**Tool**: `jspdf` + `jspdf-autotable`

```typescript
// PDF Export Logic (Lines 179-278)
const handleExportPDF = async () => {
    const doc = new jsPDF();
    
    // Table 1: Task Summary
    autoTable(doc, {
        head: [["Task Title", "Priority", "Assigned To", "Status", "Due Date"]],
        body: filteredTasks.map(t => [t.title, t.priority, t.assignedTo, t.status, t.dueDate]),
        startY: 30
    });

    // Table 2: Detailed Checklist Breakdown (Added on a new page)
    doc.addPage();
    autoTable(doc, {
        head: [["Task Title", "Checklist Item", "Expense Amount"]],
        body: detailedTasks.flatMap(t => t.checklist_items.map(i => [t.title, i.text, i.expenseAmount])),
        startY: 20
    });

    doc.save(`Report_${dateRange}.pdf`);
};
```

#### **B. Excel Generation**
**Tool**: `xlsx`

```typescript
// Excel Export Logic (Lines 280-343)
const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Summary Sheet
    const wsTasks = XLSX.utils.json_to_sheet(filteredTasks.map(t => ({ ... })));
    XLSX.utils.book_append_sheet(wb, wsTasks, "Tasks Summary");

    // Sheet 2: Granular Checklist Item Sheet
    const wsDetailed = XLSX.utils.json_to_sheet(detailedTasks.flatMap(t => t.checklist_items.map(i => ({ ... }))));
    XLSX.utils.book_append_sheet(wb, wsDetailed, "Task Details");

    XLSX.writeFile(wb, `Report_${dateRange}.xlsx`);
};
```

---

## 📊 Backend Logic (Aggregation Endpoints)

While the Reports page uses list endpoints, the **Dashboard** uses dedicated aggregation endpoints to provide high-level counts.

### **Task Statistics**
**Controller**: `taskController.js` (Lines 586-637)
- **Status Filter**: Counts tasks by status (`Pending`, `InProgress`, `Completed`, `Verified`, `ApprovedByAdmin`).
- **Overdue Filter**: `COUNT(*) WHERE "dueDate" < CURRENT_DATE AND status NOT IN ('Completed', ...)`
- **Visibility**: Respects role-based access (Engineers only see their stats).

### **Expense Statistics**
**Controller**: `expenseController.js`
- **Summation**: Calculates `SUM(amount)` for approved vs. total expenses.

---

## 🎓 Key Metrics Definitions

1.  **Task Completion Rate**: 
    - `(ApprovedByAdmin + Completed) / Total Tasks`
2.  **Checklist Compliance**:
    - Percentage of completed tasks that have a linked checklist template and items verified.
3.  **Overdue Tasks**:
    - Tasks where `dueDate` is in the past and status is not `Completed`, `Verified`, or `ApprovedByAdmin`.
4.  **Priority Distribution**:
    - Pie chart representation of High, Medium, and Low priority tasks in the current filtered set.

---

## 📝 Notes & Best Practices

- **Performance**: Fetching full details for all filtered tasks during export (Lines 169-170) can be heavy for large datasets. It uses `Promise.all` to parallelize requests.
- **Print Mode**: The `Reports.tsx` component includes CSS `print:hidden` on controls to ensure clean print-outs when using the browser's Print (Ctrl+P) command.
- **India Currency**: Amounts are formatted using `₹` and `toLocaleString()` for the Indian market.

---

**End of Documentation**

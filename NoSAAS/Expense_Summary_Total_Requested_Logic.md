# Expense Summary - Total Requested Logic

## Overview

The "Total Requested" field in the Expense Summary card shows the **total amount of all expense requests** within the selected Period filter, regardless of their approval status.

## Logic Breakdown

### Location
**File:** `STP/src/components/Reports.tsx`
**Display:** Line 691
**Calculation:** Line 144

### Calculation Formula

```typescript
totalExpenses: filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0)
```

### Step-by-Step Explanation

1. **Start with filtered expenses:**
   - `filteredExpenses` contains all expenses that match the selected Period filter
   - Expenses are filtered based on their `requestedAt` or `createdAt` date

2. **Sum all expense amounts:**
   - Uses JavaScript's `reduce()` function to iterate through all filtered expenses
   - For each expense `e`, adds `Number(e.amount)` to the running sum
   - Starts with initial sum of `0`

3. **Includes ALL statuses:**
   - ✅ Pending expenses
   - ✅ Approved expenses
   - ✅ Rejected expenses
   - This is the **total amount requested**, not just approved

### Example Calculation

If `filteredExpenses` contains:
```javascript
[
  { amount: 5000, status: 'Pending' },
  { amount: 3000, status: 'Approved' },
  { amount: 2000, status: 'Rejected' },
  { amount: 1500, status: 'Pending' }
]
```

**Total Requested = 5000 + 3000 + 2000 + 1500 = ₹11,500**

## Expense Summary Card Components

The Expense Summary card shows three metrics:

### 1. **Approved Amount** (Green)
```typescript
approvedExpenses: filteredExpenses
  .filter(e => e.status === 'Approved')
  .reduce((sum, e) => sum + Number(e.amount), 0)
```
- **Shows:** Sum of only APPROVED expenses
- **Example:** ₹3,000 (from the example above)

### 2. **Pending Approvals** (Yellow)
```typescript
pendingApprovals: filteredTasks
  .filter(t => ['SubmittedToPlantManager', 'ApprovedByPlantManager', 'SubmittedToAdmin'].includes(t.status))
  .length
```
- **Shows:** COUNT of tasks awaiting approval (not expense amount)
- **Note:** This shows TASK count, not expense count
- **Example:** 5 tasks

### 3. **Total Requested** (Blue)
```typescript
totalExpenses: filteredExpenses
  .reduce((sum, e) => sum + Number(e.amount), 0)
```
- **Shows:** Sum of ALL expenses (Pending + Approved + Rejected)
- **Example:** ₹11,500 (from the example above)

## How Period Filter Affects Total Requested

### Period Filter Logic

Expenses are filtered based on their date:
```typescript
const filterDate = (dateStr: string) => {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  return d >= start && d <= end;
};

const filteredExpenses = expenses.filter(e => filterDate(e.requestedAt || e.createdAt));
```

### Examples by Period

#### Period = "All"
- **Includes:** All expenses ever created
- **Total Requested:** Sum of all expense amounts in the system

#### Period = "This Month"
- **Includes:** Only expenses requested/created this month
- **Total Requested:** Sum of expense amounts from this month only

#### Period = "Today"
- **Includes:** Only expenses requested/created today
- **Total Requested:** Sum of expense amounts from today only

#### Period = "Custom Range" (e.g., Jan 1 - Jan 31)
- **Includes:** Only expenses requested/created between Jan 1 and Jan 31
- **Total Requested:** Sum of expense amounts from that date range

## Relationship Between Metrics

### Mathematical Relationship:
```
Total Requested >= Approved Amount
```

Because:
- **Total Requested** = Pending + Approved + Rejected
- **Approved Amount** = Only Approved

### Example Scenario:
```
Total Requested: ₹11,500
  ├─ Approved: ₹3,000 (26%)
  ├─ Pending: ₹6,500 (57%)
  └─ Rejected: ₹2,000 (17%)
```

## Data Source

### Expense Data Structure
```typescript
interface Expense {
  id: string;
  description: string;
  taskId?: string;
  amount: number;  // Used for Total Requested calculation
  status: 'Pending' | 'Approved' | 'Rejected';
  requestedById?: string;
  requestedAt: Date;  // Used for date filtering
  approvedById?: string;
  approvedAt?: Date;
  rejectionReason?: string;
  createdAt: Date;  // Fallback for date filtering
  updatedAt: Date;
}
```

### Database Query
Expenses are fetched from the backend:
```typescript
const [tasksData, expensesData, tStats, eStats] = await Promise.all([
  taskService.getAllTasks(),
  expenseService.getAllExpenses(),  // Fetches all expenses
  taskService.getTaskStats(),
  expenseService.getExpenseStats()
]);
```

## Use Cases

### 1. **Budget Tracking**
- See total amount requested in a period
- Compare against budget allocations

### 2. **Approval Rate Analysis**
- Compare Approved Amount vs Total Requested
- Calculate approval rate: (Approved / Total) × 100

### 3. **Period Comparison**
- Compare Total Requested across different periods
- Identify spending trends

### 4. **Financial Planning**
- Understand total expense requests
- Plan for future approvals

## Important Notes

1. **Includes All Statuses:**
   - Total Requested is NOT filtered by status
   - It includes Pending, Approved, AND Rejected expenses

2. **Date-Based Filtering:**
   - Uses `requestedAt` or `createdAt` date
   - NOT based on `approvedAt` date

3. **Currency:**
   - All amounts are in Rupees (₹)
   - Displayed with locale formatting (e.g., ₹11,500)

4. **Pending Approvals Confusion:**
   - "Pending Approvals" shows TASK count (not expense amount)
   - This is different from Total Requested which shows expense amount

## Summary

**Total Requested** = Sum of ALL expense amounts within the selected Period, regardless of approval status.

**Formula:**
```
Total Requested = Σ(expense.amount) for all expenses where date matches Period filter
```

**Key Points:**
- ✅ Respects Period filter
- ✅ Includes all statuses (Pending, Approved, Rejected)
- ✅ Shows monetary amount (not count)
- ✅ Calculated from `filteredExpenses`
- ✅ Displayed in Rupees with formatting

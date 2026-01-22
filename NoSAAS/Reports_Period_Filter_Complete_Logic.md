# Reports & Analytics - Period Filter Logic

## Overview

The Period filter in Reports & Analytics allows users to view data for specific time ranges. All statistics, charts, tables, and exports respect this filter.

## Period Filter Options

The Period dropdown provides 6 options:

1. **All** - Shows all data (no date filtering)
2. **Today** - Shows data from today only
3. **This Week** - Shows data from Monday to Sunday of the current week
4. **This Month** - Shows data from the 1st to the last day of the current month
5. **This Quarter** - Shows data from the current quarter (3 months)
6. **Custom Range** - User-defined start and end dates

## Technical Implementation

### Location
**File:** `STP/src/components/Reports.tsx`
**Lines:** 55-104

### Core Filtering Logic

```typescript
const { filteredTasks, filteredExpenses } = useMemo(() => {
  const now = new Date();
  let start = new Date(0); // Default to beginning of time (Jan 1, 1970)
  let end = new Date(8640000000000000); // Default to far future

  // Calculate start and end dates based on selected period
  if (dateRange === 'today') {
    // ... calculate today's range
  } else if (dateRange === 'week') {
    // ... calculate this week's range
  } else if (dateRange === 'month') {
    // ... calculate this month's range
  } else if (dateRange === 'quarter') {
    // ... calculate this quarter's range
  } else if (dateRange === 'custom') {
    // ... use user-provided dates
  }
  // For 'all', we keep the default range (all time)

  // Filter function
  const filterDate = (dateStr: string) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    return d >= start && d <= end;
  };

  // Apply filter to tasks and expenses
  const fTasks = tasks.filter(t => filterDate(t.dueDate || t.createdAt));
  const fExpenses = expenses.filter(e => filterDate(e.requestedAt || e.createdAt));

  return { filteredTasks: fTasks, filteredExpenses: fExpenses };
}, [tasks, expenses, dateRange, startDate, endDate]);
```

## Detailed Logic for Each Period

### 1. **All**
```typescript
// Default values are used (no filtering)
start = new Date(0);                    // Jan 1, 1970 00:00:00
end = new Date(8640000000000000);       // Sep 13, 275760 (far future)
```

**Result:** All tasks and expenses are included, regardless of date.

**Example:**
- If you have tasks from 2020, 2023, 2024, 2025 → All are included

---

### 2. **Today**
```typescript
if (dateRange === 'today') {
  start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  end = new Date(activeEndDate(start));
}

function activeEndDate(d: Date) {
  const next = new Date(d);
  next.setHours(23, 59, 59, 999);
  return next;
}
```

**Example (Dec 21, 2025):**
- `start` = Dec 21, 2025 00:00:00
- `end` = Dec 21, 2025 23:59:59.999

**Result:** Only tasks/expenses from December 21, 2025 are included.

---

### 3. **This Week**
```typescript
if (dateRange === 'week') {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = today.getDay();  // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const diff = today.getDate() - day + (day === 0 ? -6 : 1);
  start = new Date(today.setDate(diff));  // Monday of current week
  end = new Date(start);
  end.setDate(start.getDate() + 7);       // Sunday of current week
}
```

**Logic:**
- Calculates the **Monday** of the current week as start
- Adds 7 days to get the **Sunday** as end
- Week runs from Monday 00:00:00 to Sunday 23:59:59

**Example (Dec 21, 2025 is a Sunday):**
- `start` = Dec 15, 2025 00:00:00 (Monday)
- `end` = Dec 22, 2025 00:00:00 (next Monday)

**Result:** Tasks/expenses from Dec 15-21, 2025 are included.

---

### 4. **This Month**
```typescript
if (dateRange === 'month') {
  start = new Date(now.getFullYear(), now.getMonth(), 1);
  end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  end.setHours(23, 59, 59, 999);
}
```

**Logic:**
- `start` = 1st day of current month at 00:00:00
- `end` = Last day of current month at 23:59:59.999
- Uses `getMonth() + 1, 0` trick to get last day of month

**Example (December 2025):**
- `start` = Dec 1, 2025 00:00:00
- `end` = Dec 31, 2025 23:59:59.999

**Result:** All tasks/expenses from December 2025 are included.

---

### 5. **This Quarter**
```typescript
if (dateRange === 'quarter') {
  const quarter = Math.floor(now.getMonth() / 3);
  start = new Date(now.getFullYear(), quarter * 3, 1);
  end = new Date(now.getFullYear(), (quarter + 1) * 3, 0);
  end.setHours(23, 59, 59, 999);
}
```

**Logic:**
- Divides the year into 4 quarters:
  - Q1: Jan-Mar (months 0-2)
  - Q2: Apr-Jun (months 3-5)
  - Q3: Jul-Sep (months 6-8)
  - Q4: Oct-Dec (months 9-11)
- Calculates which quarter we're in
- Sets start to 1st day of first month in quarter
- Sets end to last day of last month in quarter

**Example (December 2025 → Q4):**
- `quarter` = Math.floor(11 / 3) = 3 (Q4)
- `start` = Oct 1, 2025 00:00:00
- `end` = Dec 31, 2025 23:59:59.999

**Result:** All tasks/expenses from Oct-Dec 2025 are included.

---

### 6. **Custom Range**
```typescript
if (dateRange === 'custom') {
  if (startDate) start = new Date(startDate);
  if (endDate) {
    end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
  }
}
```

**Logic:**
- Uses user-provided `startDate` and `endDate` values
- `startDate` defaults to 00:00:00
- `endDate` is set to 23:59:59.999 to include the entire day

**Example (User selects Jan 1, 2025 to Jan 31, 2025):**
- `start` = Jan 1, 2025 00:00:00
- `end` = Jan 31, 2025 23:59:59.999

**Result:** All tasks/expenses from January 2025 are included.

---

## Date Filtering Function

### filterDate Function
```typescript
const filterDate = (dateStr: string) => {
  if (!dateStr) return false;  // Exclude if no date
  const d = new Date(dateStr);
  return d >= start && d <= end;  // Include if within range
};
```

**Logic:**
1. If the date string is empty/null → Exclude the item
2. Convert the date string to a Date object
3. Check if the date is between `start` and `end` (inclusive)
4. Return `true` if within range, `false` otherwise

---

## How Tasks Are Filtered

```typescript
const fTasks = tasks.filter(t => filterDate(t.dueDate || t.createdAt));
```

**Logic:**
1. For each task, check its `dueDate` first
2. If `dueDate` doesn't exist, use `createdAt` as fallback
3. Pass the date to `filterDate()` function
4. Include task if date is within the selected period

**Example:**
- Task A: dueDate = Dec 15, 2025, createdAt = Dec 1, 2025
  - Uses Dec 15, 2025 for filtering
- Task B: dueDate = null, createdAt = Dec 10, 2025
  - Uses Dec 10, 2025 for filtering

---

## How Expenses Are Filtered

```typescript
const fExpenses = expenses.filter(e => filterDate(e.requestedAt || e.createdAt));
```

**Logic:**
1. For each expense, check its `requestedAt` first
2. If `requestedAt` doesn't exist, use `createdAt` as fallback
3. Pass the date to `filterDate()` function
4. Include expense if date is within the selected period

**Example:**
- Expense A: requestedAt = Dec 20, 2025, createdAt = Dec 18, 2025
  - Uses Dec 20, 2025 for filtering
- Expense B: requestedAt = null, createdAt = Dec 5, 2025
  - Uses Dec 5, 2025 for filtering

---

## What Gets Filtered

### Components That Use Filtered Data:

1. **Statistics Cards:**
   - Task Completion Rate
   - Overdue Tasks
   - Checklist Compliance
   - Total Expenses

2. **Charts:**
   - Task Analysis (Completed, In Progress, Pending, Overdue)
   - Task Priority Distribution (High, Medium, Low)
   - Expense Summary

3. **Detailed Table:**
   - Task Management - Detailed Report
   - Shows `tableFilteredTasks` (all tasks when Period = "All")

4. **Export Functions:**
   - PDF Export
   - Excel Export

---

## Performance Optimization

### useMemo Hook
```typescript
const { filteredTasks, filteredExpenses } = useMemo(() => {
  // ... filtering logic
}, [tasks, expenses, dateRange, startDate, endDate]);
```

**Why useMemo?**
- Filtering is only recalculated when dependencies change:
  - `tasks` - When tasks data is updated
  - `expenses` - When expenses data is updated
  - `dateRange` - When period selection changes
  - `startDate` - When custom start date changes
  - `endDate` - When custom end date changes
- Prevents unnecessary recalculations on every render
- Improves performance, especially with large datasets

---

## Edge Cases Handled

### 1. **Missing Dates**
```typescript
if (!dateStr) return false;
```
- Tasks/expenses without dates are excluded from filtered results

### 2. **End of Day Inclusion**
```typescript
end.setHours(23, 59, 59, 999);
```
- Ensures the entire end date is included (up to the last millisecond)

### 3. **Week Starting on Sunday**
```typescript
const diff = today.getDate() - day + (day === 0 ? -6 : 1);
```
- Special handling when current day is Sunday (day = 0)
- Ensures week starts on Monday, not Sunday

### 4. **Quarter Calculation**
```typescript
const quarter = Math.floor(now.getMonth() / 3);
```
- Correctly maps months to quarters:
  - 0-2 → Q1, 3-5 → Q2, 6-8 → Q3, 9-11 → Q4

---

## Example Scenarios

### Scenario 1: Viewing This Month's Data
**Setup:**
- Current date: Dec 21, 2025
- Period selected: "This Month"
- Total tasks in system: 22

**Filtering:**
- `start` = Dec 1, 2025 00:00:00
- `end` = Dec 31, 2025 23:59:59.999
- Tasks with dueDate/createdAt in December 2025: 13

**Result:**
- Statistics show data for 13 tasks
- Detailed table shows 13 tasks
- Export includes 13 tasks

---

### Scenario 2: Viewing All Data
**Setup:**
- Period selected: "All"
- Total tasks in system: 22

**Filtering:**
- `start` = Jan 1, 1970 00:00:00
- `end` = Sep 13, 275760 23:59:59.999
- All 22 tasks fall within this range

**Result:**
- Statistics show data for all 22 tasks
- Detailed table shows all 22 tasks
- Export includes all 22 tasks

---

### Scenario 3: Custom Date Range
**Setup:**
- Period selected: "Custom Range"
- Start date: Jan 1, 2025
- End date: Mar 31, 2025
- Total tasks in system: 22

**Filtering:**
- `start` = Jan 1, 2025 00:00:00
- `end` = Mar 31, 2025 23:59:59.999
- Tasks with dueDate/createdAt in Q1 2025: 8

**Result:**
- Statistics show data for 8 tasks
- Detailed table shows 8 tasks
- Export includes 8 tasks

---

## Summary

The Period filter uses **date range comparison** to filter tasks and expenses:

1. **Calculates start and end dates** based on selected period
2. **Filters tasks** by `dueDate` or `createdAt`
3. **Filters expenses** by `requestedAt` or `createdAt`
4. **Includes items** where date falls between start and end (inclusive)
5. **Updates all components** (statistics, charts, tables, exports) with filtered data

**Key Formula:**
```
Include item if: start <= item.date <= end
```

**Date Priority:**
- Tasks: `dueDate` → `createdAt`
- Expenses: `requestedAt` → `createdAt`

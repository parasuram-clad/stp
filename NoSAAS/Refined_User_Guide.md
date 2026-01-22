# Operations & Maintenance Platform - User Guide

## 1. Introduction
Welcome to the Operations & Maintenance Platform. This comprehensive solution streamlines task management, expense tracking, attendance monitoring, and reporting for industrial operations. This guide provides detailed instructions on using the platform's features effectively.

---

## 2. User Roles & Permissions
The platform is designed with role-based access control to ensure data security and operational efficiency. The available roles are:

*   **Admin**: Full system access, including User Management, Global Reports, and System Settings.
*   **Plant Manager**: Oversights operations, approves tasks and expenses, manages checklists, and views reports.
*   **Process Engineer**: Executes process-related tasks, requests expenses, and logs attendance.
*   **Mechanical Engineer**: Executes mechanical maintenance tasks, requests expenses, and logs attendance.
*   **Lab Engineer**: Executes laboratory tasks, requests expenses, and logs attendance.
*   **Employee**: General access for basic task execution and attendance.

### Permission Matrix Overview

| Module | Admin | Plant Manager | Engineers (Process/Mech/Lab) |
| :--- | :---: | :---: | :---: |
| **Dashboard** | Full View | Full View | Role-specific Data |
| **Task Management** | Full Control | Full Control | Assigned Tasks (Execute/Complete) |
| **Checklists** | Create/Edit Templates | Create/Edit Templates | View/Fill only |
| **Expense Management** | Full Control | Approve/Reject | Request Only |
| **Reports** | View/Export | View/Export | No Access |
| **User Management** | Create/Edit/Delete | No Access | No Access |
| **SCADA Integration** | View/Manage | View Only | No Access |

---

## 3. Getting Started

### 3.1 Logging In
1.  Access the platform URL.
2.  Enter your registered **Email Address** and **Password**.
3.  Click **Login**.
    *   *Note: If you forget your password, please contact the Admin.*

### 3.2 Dashboard Overview
Upon logging in, you are greeted by the Dashboard, which provides a snapshot of current operations.
*   **Admin/Plant Manager View**:
    *   **Pending Approvals**: Tasks and expenses awaiting review.
    *   **Cost Overview**: Total approved vs. pending expenses.
    *   **Task Status**: Graphical breakdown of task completion (Completed, In Progress, Pending).
    *   **Recent Activity**: Live feed of actions across the plant.
*   **Engineer View**:
    *   **My Tasks**: Tasks assigned specifically to you.
    *   **My Expenses**: Status of your expense requests.
    *   **Attendance**: Your check-in status.

---

## 4. Modules & Features

### 4.1 Task Management
The core of the platform. Tasks can be One-Time or Recurring.

**For Admins & Plant Managers:**
*   **Create Task**: Click "New Task", fill in details (Title, Priority, Due Date), and assign to a specific User or Role (e.g., "Process Engineer").
*   **Assign Checklist**: Attach a pre-defined Checklist Template to guide the execution.
*   **Review**: Once a task is completed by an engineer, it may require your approval (Status: *SubmittedToPlantManager*).

**For Engineers:**
*   **View Tasks**: Go to the "Tasks" module to see your assigned work.
*   **Execute**: Click on a task to view details.
*   **Checklist**: If a checklist is attached, mark items as "Completed" as you finish them. You cannot complete the task until mandatory items are checked.
*   **Submit**: Once finished, click **Submit**. The status typically changes to *SubmittedToPlantManager* (for approval) or *Completed*.

### 4.2 Checklist Management
(Admin & Plant Manager Only)
*   Standardize work by creating Templates (e.g., "Daily Safety Inspection", "Pump Maintenance").
*   Templates can be reused across thousands of tasks.
*   **Create Template**: Go to "Checklists" -> "New Template". Add items and mark important ones as "Required".

### 4.3 Expense Management
Track costs associated with maintenance and operations.

**Requesting Expenses (Engineers):**
1.  Navigate to "Expenses".
2.  Click **New Request**.
3.  Enter Amount, Description, and Link to a Task (optional but recommended).
4.  Upload receipts if available.
5.  Submit. Status becomes *Pending*.

**Approving Expenses (Plant Manager/Admin):**
1.  View "Pending Approvals" on the Dashboard or Expense module.
2.  Review the details and attached receipt.
3.  Click **Approve** or **Reject** (with a reason).

### 4.4 Attendance Module
*   **Biometric Sync**: The system integrates with biometric devices to auto-log Check-In/Check-Out times.
*   **Manual Overview**: Users can view their own log history.
*   **Statuses**: Present, Late, Absent, Half-Day, On Leave.

### 4.5 Reports & Analytics
(Admin & Plant Manager Only)
Generate detailed insights to optimize plant performance.
*   **Types**:
    *   **Summary Report**: High-level overview of tasks and costs.
    *   **Task Performance**: Detailed breakdown of tasks by priority, assignee, and status.
    *   **Checklist Compliance**: Adherence to safety and maintenance procedures.
*   **Filters**: View data by Today, Week, Month, Quarter, or Custom Date Range.
*   **Export**: Download reports as **PDF** (for presentation) or **Excel** (for raw data analysis).

### 4.6 User Management
(Admin Only)
*   **Add User**: Create accounts for new staff. Assign Roles (Critical for access control) and optional Biometric IDs.
*   **Edit User**: Update roles or deactivate users who have left.
*   **Security**: Reset passwords if needed.

### 4.7 SCADA Integration
(Admin Only)
*   Monitor real-time data points from connected machinery.
*   View connection status and sync frequency.

---

## 5. Mobile & Responsive Use
The platform is fully responsive. You can access it via tablets or smartphones to:
*   Mark checklists while on the factory floor.
*   Upload photos of issues directly to tasks.
*   Approve urgent expenses on the go.

## 6. Support
For technical issues, bugs, or feature requests, please contact the System Administrator.

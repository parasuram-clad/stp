---
description: Workflow for the Attendance Module and Biometric Integration
---

# Attendance Module Workflow

This document outlines the end-to-end workflow of the Attendance Module, from biometric data capture to frontend display.

## 1. Biometric Data Capture (Source)
The system is designed to integrate with ZKBiosecurity devices.
- **Service:** `biometricService.js`
- **Mechanism:**
  - Attempts to connect to the physical device at IP `49.207.176.221`.
  - **Fallback:** If connection fails (or module isn't present), it switches to **Mock Mode**.
  - **Mock Mode Behavior:** Generates dummy attendance logs for Device IDs `1` and `2` with the current timestamp.

## 2. User Mapping
For attendance logs to be assigned to the correct employee, there must be a link between the Device ID and the System User.
- **Field:** `biometricId` in the `users` table.
- **Logic:**
  - The system reads `deviceUserId` from the biometric log.
  - It queries the database: `SELECT * FROM users WHERE "biometricId" = deviceUserId`.
  - **Requirement:** Admin must manually assign a `biometricId` to each user profile corresponding to their ID on the physical machine.

## 3. Synchronization Process
The sync process is triggered manually via the "Sync Now" button on the frontend.

### Step-by-Step Sync Logic:
1.  **Fetch Logs:** Retrieves all attendance logs from the device (or mock generator).
2.  **Self-Healing Check:** The system verifies if the `biometricId` column exists in the database. If missing, it automatically creates it.
3.  **Process Logs:** Iterates through each log entry:
    - **Identify User:** Matches `deviceUserId` to a system User. If no match is found, the log is skipped.
    - **Check Existing Record:** Checks if an `attendance_record` already exists for this User and Date.
    - **Create (Check-In):** If no record exists, creates a new one:
        - `checkIn` = Log Time
        - `status` = 'Present'
        - `location` = 'Biometric Device' (or specific device IP)
    - **Update (Check-Out):** If a record exists:
        - Updates `checkIn` if the new log time is *earlier* than the current check-in.
        - Updates `checkOut` if the new log time is *later* than the current check-out.
        - **Calculate Hours:** Re-calculates `workHours` = `checkOut` - `checkIn`.

## 4. Frontend Display
- **Component:** `Attendance.tsx`
- **View:** Displays a daily or summary view of attendance.
- **Filtering:**
    - Defaults to showing **Today's** records.
    - Can filter by Status (Present, Late, Absent, etc.).
    - Can search by Employee Name.
- **Data Source:** Fetches from `/api/attendance` endpoint.

## 5. Automated Statuses (Future/Planned)
- Currently, statuses like 'Late' or 'Half Day' are manually set or defaulted to 'Present'.
- Future logic can automatically mark 'Late' if `checkIn` is after a configured start time (e.g., 9:30 AM).

# Attendance Monitoring - Complete Code Flow Documentation

This document provides a comprehensive overview of the Attendance Monitoring system, showing the complete flow from frontend (STP) to backend, including biometric integration.

---

## 📁 File Structure Overview

### **Frontend (STP)**
- **Component**: `STP/src/components/Attendance.tsx` - Main UI component for logs, stats, and sync.
- **Service**: `STP/src/services/attendanceService.ts` - API service layer for attendance operations.
- **API Config**: `STP/src/services/api.ts` - Axios instance for backend communication.

### **Backend**
- **Routes**: `Backend/src/routes/attendanceRoutes.js` - API route definitions.
- **Controller**: `Backend/src/controllers/attendanceController.js` - Attendance business logic.
- **Service**: `Backend/src/services/biometricService.js` - Handles ZKLib connection and data parsing.
- **Database**: PostgreSQL with `attendance_records` table.

---

## 🔄 Complete Flow for Each Operation

### 1️⃣ **GET ATTENDANCE RECORDS** (with Filters & Search)

#### **Frontend Flow**

**File**: `STP/src/components/Attendance.tsx`

```typescript
// Component State (Lines 13-28)
const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
const [startDate, setStartDate] = useState(getLocalDateStr());
const [endDate, setEndDate] = useState(getLocalDateStr());
const [filterStatus, setFilterStatus] = useState<string>('all');
const [searchTerm, setSearchTerm] = useState('');

// Fetch Attendance Function (Lines 30-49)
const fetchAttendance = async () => {
    setIsLoading(true);
    try {
        const data = await attendanceService.getAttendanceRecords();
        setAttendanceRecords(data);
    } catch (error) {
        console.error('Failed to fetch attendance:', error);
    } finally {
        setIsLoading(false);
    }
};

// Triggered on component mount (Lines 51-53)
useEffect(() => {
    fetchAttendance();
}, []);

// FRONTEND FILTERING (Lines 131-145)
const filteredRecords = attendanceRecords.filter(record => {
    let recordDateStr = record.date;
    if (recordDateStr.includes('T')) recordDateStr = recordDateStr.split('T')[0];

    // Filter by Date Range, Search Term, and Status
    const matchesDate = recordDateStr >= startDate && recordDateStr <= endDate;
    const matchesSearch = record.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          record.userRole.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || record.status === filterStatus;

    return matchesDate && matchesSearch && matchesStatus;
});
```

**File**: `STP/src/services/attendanceService.ts`

```typescript
// getAttendanceRecords (Lines 5-25)
getAttendanceRecords: async (filters?: any) => {
    const response = await api.get('/attendance', { params: filters });
    return response.data.data.records.map((record: any) => ({
        ...record,
        date: record.date.substring(0, 10), // Formatting date string
        workHours: record.workHours ? parseFloat(record.workHours) : undefined
    }));
}
```

---

#### **Backend Flow**

**File**: `Backend/src/routes/attendanceRoutes.js`

```javascript
// Line 11
router.get('/', attendanceController.getAttendanceRecords);
```

**File**: `Backend/src/controllers/attendanceController.js`

```javascript
// Lines 5-77
exports.getAttendanceRecords = async (req, res) => {
    try {
        const { userId, startDate, endDate, status } = req.query;

        // Base SQL Query with JOIN on Users (Lines 10-25)
        let query = `
            SELECT ar.*, u.name as "userName", u.role as "userRole"
            FROM attendance_records ar
            JOIN users u ON ar."userId" = u.id
            WHERE 1=1
        `;

        // ROLE-BASED ACCESS (Lines 32-35)
        // Non-admins only see their own records
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager') {
            query += ` AND ar."userId" = $${paramCount}`;
            params.push(req.user.id);
        }

        // Apply filters: Date Range, Status (Lines 42-58)
        if (startDate) { query += ` AND ar.date >= $${paramCount}`; ... }
        if (endDate) { query += ` AND ar.date <= $${paramCount}`; ... }
        if (status) { query += ` AND ar.status = $${paramCount}`; ... }

        query += ' ORDER BY ar.date DESC, u.name ASC';
        const result = await pool.query(query, params);

        res.json({ success: true, data: { records: result.rows } });
    } catch (error) { ... }
};
```

---

### 2️⃣ **BIOMETRIC SYNC** (Manual Device Sync)

This process connects to the physical ZK biometric device, fetches logs, and maps them to system users via `biometricId`.

#### **Frontend Flow**

**File**: `STP/src/components/Attendance.tsx`

```typescript
// Sync Handler (Lines 63-74)
const handleSync = async () => {
    setIsSyncing(true);
    try {
        await attendanceService.syncBiometrics();
        await fetchAttendance(); // Refresh list after sync
    } catch (error) {
        console.error('Sync failed:', error);
    } finally {
        setIsSyncing(false);
    }
};
```

**File**: `STP/src/services/attendanceService.ts`

```typescript
// Line 32
syncBiometrics: async () => {
    const response = await api.post('/attendance/sync');
    return response.data;
}
```

---

#### **Backend Flow (The Core Logic)**

**File**: `Backend/src/controllers/attendanceController.js`

```javascript
// Line 379
exports.syncBiometrics = async (req, res) => {
    try {
        const result = await biometricService.syncData();
        res.json({ success: true, message: 'Biometric data synced successfully', data: result });
    } catch (error) { ... }
};
```

**File**: `Backend/src/services/biometricService.js` (The `syncData` Method)

1.  **Connect**: Establish socket connection to the device IP (e.g., `49.207.176.221`).
2.  **Fetch Logs**: Retrieve attendance logs from the device memory.
3.  **Map Users**: 
    - Loop through logs.
    - Match `log.deviceUserId` (biometric ID) with `users.biometricId` in the database.
4.  **Process Records**:
    - **Handle Mid-night Shifts**: Check for open records from the previous day to link a Checkout punch.
    - **Identify Status**: If no record exists for the date, create a new record with `checkIn`.
    - **Update Checkouts**: If a record exists, compare `recordTime` to current `checkIn`/`checkOut` and update the Max time as `checkOut`.
5.  **Calculate Hours**: Update `workHours` using `(checkOut - checkIn)`.

---

### 3️⃣ **EXPORT ATTENDANCE REPORT** (Excel)

This is a **Frontend-only** feature using the `xlsx` library to generate reports from the current state.

#### **Frontend Flow**

**File**: `STP/src/components/Attendance.tsx`

```typescript
// Export Handler (Lines 76-128)
const handleExport = () => {
    // 1. Determine Date Range based on viewMode (Daily or Summary)
    // 2. Filter local attendanceRecords state by that range
    // 3. Format Data for Excel (Employee Name, Check In, Check Out, Work Hours, etc.)
    const dataForExcel = recordsToExport.map(record => ({
        'Employee Name': record.userName,
        'Date': record.date,
        'Check In': ...,
        'Check Out': ...,
        'Status': record.status,
        'Work Hours': record.workHours
    }));

    // 4. Generate and Download File
    const worksheet = XLSX.utils.json_to_sheet(dataForExcel);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Attendance');
    XLSX.writeFile(workbook, `Attendance_Report.xlsx`);
};
```

---

### 4️⃣ **MANUAL CHECK-IN / CHECK-OUT** (Fallback)

If the biometric device is not used, the system allows manual recording.

#### **Frontend Flow**

**File**: `STP/src/services/attendanceService.ts`

```typescript
// POST /attendance
checkIn: async (location: string, deviceId: string) => {
    const response = await api.post('/attendance', { location, deviceId });
    return response.data.data.record;
},

// PUT /attendance/:id
checkOut: async (id: string, notes?: string) => {
    const response = await api.put(`/attendance/${id}`, {
        checkOut: new Date().toISOString(),
        notes
    });
    return response.data.data.record;
}
```

---

## 📊 Database Schema (PostgreSQL)

### Table: `attendance_records`

| Column | Type | Description |
| :--- | :--- | :--- |
| **id** | UUID (PK) | Unique record ID |
| **userId** | UUID (FK) | Reference to `users.id` |
| **date** | DATE | The work date |
| **checkIn** | TIMESTAMPTZ | Time of first punch/check-in |
| **checkOut** | TIMESTAMPTZ | Time of last punch/check-out |
| **status** | TEXT | Present, Late, Absent, Half Day, On Leave |
| **workHours** | NUMERIC | Calculated hours between check-in/out |
| **location** | TEXT | Device or station location |
| **deviceId** | TEXT | Biometric device serial/IP |
| **notes** | TEXT | Manual entry notes or sync status |

---

## 🔐 Role-Based Permissions

- **Admin / Plant Manager**:
    - Can view **ALL** attendance records.
    - Can trigger **Sync Now** from biometric devices.
    - Can **Summary View** (stats across all users).
    - Can **Export** reports for any date range.
- **Engineers / Employees**:
    - Can view **ONLY THEIR OWN** records.
    - Can see their own daily stats (Present, Late, Work Hours).

---

## 📝 Integration Notes

- **Biometric ID**: Every user must have a `biometricId` matching their ID in the ZK device for automatic syncing.
- **Auto-Sync**: While "Manual Sync" is available in the UI, the backend provides the foundation for scheduled sync jobs.
- **Timezone**: Dates are handled using `Asia/Kolkata` (`en-CA` locale) to ensure consistency between the device time and database storage.

---

**End of Documentation**

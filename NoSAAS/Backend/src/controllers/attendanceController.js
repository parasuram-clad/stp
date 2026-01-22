const { pool } = require('../config/database');
const biometricService = require('../services/biometricService');

// Get attendance records
exports.getAttendanceRecords = async (req, res) => {
    try {
        const { userId, startDate, endDate, status } = req.query;

        console.log('🔍 getAttendanceRecords Params:', { userId, startDate, endDate, status });

        // Base query: All active non-admin users LEFT JOIN attendance on date range
        let query = `
      SELECT 
        COALESCE(ar.id::text, '') as id,
        u.id as "userId",
        COALESCE(TO_CHAR(ar.date, 'YYYY-MM-DD'), $1::text) as date,
        ar."checkIn",
        ar."checkOut",
        ar.status::text as status,
        ar.location,
        ar."deviceId",
        ar.notes,
        ar."workHours",
        u.name as "userName",
        u.role as "userRole"
      FROM users u
      LEFT JOIN attendance_records ar ON u.id = ar."userId"
    `;

        const params = [];
        // $1 is the default date for absent rows (usually startDate)
        params.push(startDate || null);
        let paramCount = 2; // Next param index

        // JOIN conditions for Date
        let joinConditions = [];
        if (startDate) {
            joinConditions.push(`ar.date >= $${paramCount}`);
            params.push(startDate);
            paramCount++;
        }
        if (endDate) {
            joinConditions.push(`ar.date <= $${paramCount}`);
            params.push(endDate);
            paramCount++;
        }

        if (joinConditions.length > 0) {
            query += ` AND ${joinConditions.join(' AND ')}`;
        }

        console.log('📝 Attendance Query:', query);
        console.log('📝 Stats Params:', params);

        // WHERE conditions for Users
        // List all users created other than Admin (User requested "all users created")
        let whereConditions = [`u.role != 'Admin'`];

        // Allow 'Plant Manager' (with space) to see all records
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            whereConditions.push(`u.id = $${paramCount}`);
            params.push(req.user.id);
            paramCount++;
        } else if (userId) {
            whereConditions.push(`u.id = $${paramCount}`);
            params.push(userId);
            paramCount++;
        }

        // Apply Status Filter
        if (status && status !== 'all') {
            if (status === 'Absent') {
                whereConditions.push(`(ar.status = 'Absent' OR ar.status IS NULL)`);
            } else {
                whereConditions.push(`ar.status = $${paramCount}`);
                params.push(status);
                paramCount++;
            }
        }

        query += ` WHERE ${whereConditions.join(' AND ')}`;
        query += ' ORDER BY u.name ASC, date DESC';

        const result = await pool.query(query, params);

        res.json({
            success: true,
            data: {
                records: result.rows
            }
        });
    } catch (error) {
        console.error('Get attendance records error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching attendance records'
        });
    }
};

// Get single attendance record
exports.getAttendanceRecord = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(`
      SELECT 
        ar.id,
        ar."userId",
        TO_CHAR(ar.date, 'YYYY-MM-DD') as date,
        ar."checkIn",
        ar."checkOut",
        ar.status,
        ar.location,
        ar."deviceId",
        ar.notes,
        ar."workHours",
        u.name as "userName",
        u.role as "userRole"
      FROM attendance_records ar
      JOIN users u ON ar."userId" = u.id
      WHERE ar.id = $1
    `, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Attendance record not found'
            });
        }

        const record = result.rows[0];

        // Check permissions
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && record.userId !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to view this record'
            });
        }

        res.json({
            success: true,
            data: {
                record: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Get attendance record error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching attendance record'
        });
    }
};

// Create attendance record (check-in)
exports.createAttendanceRecord = async (req, res) => {
    try {
        const { userId, date, checkIn, location, deviceId, notes } = req.body;

        const targetUserId = userId || req.user.id;
        const recordDate = date || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

        // Check if record already exists for this date
        const existing = await pool.query(
            'SELECT id FROM attendance_records WHERE "userId" = $1 AND date = $2',
            [targetUserId, recordDate]
        );

        if (existing.rows.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'Attendance record already exists for this date'
            });
        }

        const checkInTime = checkIn || new Date();
        const result = await pool.query(`
      INSERT INTO attendance_records ("userId", date, "checkIn", status, location, "deviceId", notes)
      VALUES ($1, $2, $3, 'Present', $4, $5, $6)
      RETURNING *
    `, [targetUserId, recordDate, checkInTime, location, deviceId, notes]);

        res.status(201).json({
            success: true,
            message: 'Check-in recorded successfully',
            data: {
                record: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Create attendance record error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while creating attendance record'
        });
    }
};

// Update attendance record (check-out or manual update)
exports.updateAttendanceRecord = async (req, res) => {
    try {
        const { id } = req.params;
        const { checkOut, status, workHours, notes } = req.body;

        const recordCheck = await pool.query('SELECT * FROM attendance_records WHERE id = $1', [id]);

        if (recordCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Attendance record not found'
            });
        }

        const record = recordCheck.rows[0];

        // Check permissions
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && record.userId !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to update this record'
            });
        }

        // Calculate work hours if check-out is provided
        let calculatedWorkHours = workHours;
        let updatedStatus = status;

        if (checkOut && record.checkIn) {
            const checkInTime = new Date(record.checkIn);
            const checkOutTime = new Date(checkOut);
            calculatedWorkHours = (checkOutTime - checkInTime) / (1000 * 60 * 60);

            // Auto-calculate status if not explicitly provided
            if (!status) {
                if (calculatedWorkHours > 0 && calculatedWorkHours < 5) {
                    updatedStatus = 'HalfDay';
                } else if (calculatedWorkHours >= 5) {
                    updatedStatus = 'Present';
                }
            }
        }

        const result = await pool.query(`
      UPDATE attendance_records SET
        "checkOut" = COALESCE($1, "checkOut"),
        status = COALESCE($2, status),
        "workHours" = COALESCE($3, "workHours"),
        notes = COALESCE($4, notes)
      WHERE id = $5
      RETURNING *
    `, [checkOut, updatedStatus, calculatedWorkHours, notes, id]);

        res.json({
            success: true,
            message: 'Attendance record updated successfully',
            data: {
                record: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Update attendance record error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating attendance record'
        });
    }
};

// Delete attendance record
exports.deleteAttendanceRecord = async (req, res) => {
    try {
        const { id } = req.params;

        const recordCheck = await pool.query('SELECT id FROM attendance_records WHERE id = $1', [id]);

        if (recordCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Attendance record not found'
            });
        }

        await pool.query('DELETE FROM attendance_records WHERE id = $1', [id]);

        res.json({
            success: true,
            message: 'Attendance record deleted successfully'
        });
    } catch (error) {
        console.error('Delete attendance record error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while deleting attendance record'
        });
    }
};

// Get attendance statistics
exports.getAttendanceStats = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        let userFilter = '';
        let dateFilter = '';
        const params = [];
        let paramCount = 1;

        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager') {
            userFilter = `WHERE "userId" = $${paramCount}`;
            params.push(req.user.id);
            paramCount++;
        }

        if (startDate) {
            dateFilter = userFilter ? 'AND' : 'WHERE';
            dateFilter += ` date >= $${paramCount}`;
            params.push(startDate);
            paramCount++;
        }

        if (endDate) {
            dateFilter += ` ${dateFilter ? 'AND' : 'WHERE'} date <= $${paramCount}`;
            params.push(endDate);
            paramCount++;
        }

        const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'Present') as present,
        COUNT(*) FILTER (WHERE status = 'Absent') as absent,
        COUNT(*) FILTER (WHERE status = 'Late') as late,
        COUNT(*) FILTER (WHERE status = 'HalfDay') as half_day,
        COUNT(*) FILTER (WHERE status = 'OnLeave') as on_leave,
        COALESCE(AVG("workHours") FILTER (WHERE "workHours" IS NOT NULL), 0) as avg_work_hours,
        COUNT(*) as total
      FROM attendance_records
      ${userFilter} ${dateFilter}
    `, params);

        res.json({
            success: true,
            data: {
                stats: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Get attendance stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching attendance statistics'
        });
    }
};

// Get attendance summary by user
exports.getAttendanceSummary = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        let dateFilter = '';
        const params = [];
        let paramCount = 1;

        if (startDate) {
            dateFilter = `WHERE ar.date >= $${paramCount}`;
            params.push(startDate);
            paramCount++;
        }

        if (endDate) {
            dateFilter += ` ${dateFilter ? 'AND' : 'WHERE'} ar.date <= $${paramCount}`;
            params.push(endDate);
            paramCount++;
        }

        const result = await pool.query(`
      SELECT
        u.id,
        u.name,
        u.role,
        COUNT(*) FILTER (WHERE ar.status = 'Present') as present_days,
        COUNT(*) FILTER (WHERE ar.status = 'Absent') as absent_days,
        COUNT(*) FILTER (WHERE ar.status = 'Late') as late_days,
        COUNT(*) FILTER (WHERE ar.status = 'HalfDay') as half_days,
        COUNT(*) FILTER (WHERE ar.status = 'OnLeave') as leave_days,
        COALESCE(AVG(ar."workHours") FILTER (WHERE ar."workHours" IS NOT NULL), 0) as avg_work_hours,
        COUNT(*) as total_days
      FROM users u
      LEFT JOIN attendance_records ar ON u.id = ar."userId" ${dateFilter ? 'AND ' + dateFilter.replace('WHERE ', '') : ''}
      WHERE u."isActive" = true
      GROUP BY u.id, u.name, u.role
      ORDER BY u.name
    `, params);

        res.json({
            success: true,
            data: {
                summary: result.rows
            }
        });
    } catch (error) {
        console.error('Get attendance summary error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching attendance summary'
        });
    }
};
// Sync biometric data
exports.syncBiometrics = async (req, res) => {
    try {
        const result = await biometricService.syncData();

        res.json({
            success: true,
            message: 'Biometric data synced successfully',
            data: result
        });
    } catch (error) {
        console.error('Biometric sync error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Error syncing biometric data'
        });
    }
};

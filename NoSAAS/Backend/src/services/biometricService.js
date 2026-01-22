const { pool } = require('../config/database');
const crypto = require('crypto');

class BiometricService {
    constructor(ip, port, timeout = 10000, inport = 4000) {
        this.ip = ip;
        this.port = port;
        this.timeout = timeout;
        this.inport = inport;
        try {
            const ZKLib = require('node-zklib');
            this.zk = new ZKLib(ip, port, timeout, inport);
            this.isMock = false;
        } catch (e) {
            console.warn('Failed to load node-zklib:', e.message);
            // console.error(e); // Uncomment for full stack
            console.warn('Using mock mode due to load failure.');
            console.log('!!! MOCK MODE ENABLED: Generating fake logs for IDs 1 and 2 !!!');
            this.isMock = true;
        }
    }

    async connect() {
        if (this.isMock) return;
        try {
            await this.zk.createSocket();
            console.log('Connected to ZK device');
        } catch (error) {
            console.error('Error connecting to ZK device:', error);
            throw error;
        }
    }

    async disconnect() {
        if (this.isMock) return;
        try {
            await this.zk.disconnect();
            console.log('Disconnected from ZK device');
        } catch (error) {
            console.error('Error disconnecting:', error);
        }
    }

    async getAttendance() {
        if (this.isMock) {
            // Return some mock logs for specific user mapping
            return [
                { deviceUserId: '1', recordTime: new Date() },
                { deviceUserId: '2', recordTime: new Date() }
            ];
        }
        try {
            // Get all logs from the device
            const logs = await this.zk.getAttendances();
            // Handle different library return structures
            if (logs && Array.isArray(logs)) return logs;
            if (logs && logs.data && Array.isArray(logs.data)) return logs.data;
            return []; // Return empty array if no logs found
            return logs;
        } catch (error) {
            console.error('Error getting attendance:', error);
            throw error;
        }
    }

    async getUsers() {
        if (this.isMock) return [];
        try {
            const users = await this.zk.getUsers();
            return users;
        } catch (error) {
            console.error('Error getting users from device:', error);
            throw error;
        }
    }

    async syncData() {
        try {
            await this.connect();
            const logs = await this.getAttendance();
            const deviceUsers = await this.getUsers();

            // Self-healing: Check if biometricId column exists, if not add it
            try {
                await pool.query('SELECT "biometricId" FROM users LIMIT 0');
            } catch (err) {
                if (err.code === '42703') { // undefined_column
                    console.log('Adding missing biometricId column to users table...');
                    try {
                        await pool.query('ALTER TABLE users ADD COLUMN "biometricId" TEXT UNIQUE');
                        console.log('Successfully added biometricId column');
                    } catch (alterErr) {
                        console.error('Failed to add biometricId column:', alterErr);
                    }
                }
            }

            console.log(`Fetched ${logs.length} logs from device`);

            let processedCount = 0;
            let newRecordsCount = 0;

            if (!logs || !Array.isArray(logs)) {
                console.error('Logs is not an array:', logs);
                logs = [];
            }

            for (const log of logs) {
                // deviceUserId is usually what maps to the user
                const deviceUserId = log.deviceUserId;
                const recordTime = new Date(log.recordTime);
                // Use IST for date calculation to avoid UTC shifting records to previous day
                const dateStr = recordTime.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

                // Find user in DB by biometricId (which should match deviceUserId)
                // Note: deviceUserId in node-zklib is often a string or number. 
                // We added biometricId to User table.

                let userQuery;
                try {
                    userQuery = await pool.query(
                        'SELECT id FROM users WHERE "biometricId" = $1',
                        [deviceUserId.toString()]
                    );
                } catch (err) {
                    if (err.code === '42703') { // undefined_column
                        // Try unquoted column name (lowercase)
                        userQuery = await pool.query(
                            'SELECT id FROM users WHERE biometricId = $1', // This queries 'biometricid'
                            [deviceUserId.toString()]
                        );
                    } else {
                        throw err;
                    }
                }

                if (userQuery.rows.length === 0) {
                    // User not found in system, skip or log
                    console.warn(`User with device ID '${deviceUserId}' not found in system. Skipping log entry.`);
                    continue;
                }

                const systemUserId = userQuery.rows[0].id;

                // Check for open record from previous day (for shifts crossing midnight)
                const prevDate = new Date(recordTime);
                prevDate.setDate(prevDate.getDate() - 1);
                const prevDateStr = prevDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

                const prevDayOpenQuery = await pool.query(
                    'SELECT * FROM attendance_records WHERE "userId" = $1 AND date = $2 AND "checkOut" IS NULL',
                    [systemUserId, prevDateStr]
                );

                let processedAsPrevDay = false;
                if (prevDayOpenQuery.rows.length > 0) {
                    const prevRecord = prevDayOpenQuery.rows[0];
                    const prevCheckIn = new Date(prevRecord.checkIn);
                    const hoursDiff = (recordTime - prevCheckIn) / (1000 * 60 * 60);

                    // If less than 20 hours, assume it's a checkout for the previous shift
                    if (hoursDiff > 0 && hoursDiff < 20) {
                        console.log(`Linking punch at ${recordTime} as checkout for previous day record ${prevRecord.id}`);
                        const workHours = hoursDiff;

                        await pool.query(
                            `UPDATE attendance_records 
                              SET "checkOut" = $1, "workHours" = $2
                              WHERE id = $3`,
                            [recordTime, workHours, prevRecord.id]
                        );
                        processedAsPrevDay = true;
                        processedCount++;
                    }
                }

                if (processedAsPrevDay) continue;

                // Check if attendance record exists for this user and date
                const existQuery = await pool.query(
                    'SELECT * FROM attendance_records WHERE "userId" = $1 AND date = $2',
                    [systemUserId, dateStr]
                );

                if (existQuery.rows.length === 0) {
                    // Create new record
                    const newId = crypto.randomUUID();
                    await pool.query(
                        `INSERT INTO attendance_records 
                        (id, "userId", date, "checkIn", status, location, "deviceId", notes)
                        VALUES ($1, $2, $3, $4, 'Present', 'Biometric Device', $5, ' synced')`,
                        [newId, systemUserId, dateStr, recordTime, this.ip]
                    );
                    newRecordsCount++;
                    console.log(`Created new attendance record for User ${systemUserId} on ${dateStr}`);
                } else {
                    const record = existQuery.rows[0];
                    console.log(`Found existing record for User ${systemUserId} on ${dateStr}, checking for update...`);

                    // If we have a record, check if we need to update check_out
                    // Logic: 
                    // If existing check_in is later than this recordTime, then this recordTime is the new check_in? 
                    //   (Unlikely if logs are ordered, but possible).
                    // Usually we take min as check_in and max as check_out.

                    let newCheckIn = record.checkIn;
                    let newCheckOut = record.checkOut;
                    let updated = false;

                    const existInitCheckIn = new Date(record.checkIn);

                    if (recordTime < existInitCheckIn) {
                        newCheckIn = recordTime; // Found an earlier time
                        updated = true;
                    }

                    if (!newCheckOut || recordTime > new Date(newCheckOut)) {
                        // found a later time, or no check out yet
                        // But ensure it's not the same as check_in (unless only 1 punch)
                        if (recordTime > existInitCheckIn) {
                            newCheckOut = recordTime;
                            updated = true;
                        }
                    }

                    if (updated) {
                        // Calculate work hours
                        let workHours = record.workHours;
                        let status = record.status;

                        if (newCheckIn && newCheckOut) {
                            const diffMs = new Date(newCheckOut) - new Date(newCheckIn);
                            workHours = diffMs / (1000 * 60 * 60);

                            // Auto-set Half Day status if hours < 5
                            if (workHours > 0 && workHours < 5) {
                                status = 'HalfDay';
                            } else if (workHours >= 5) {
                                status = 'Present';
                            }
                        }

                        await pool.query(
                            `UPDATE attendance_records 
                              SET "checkIn" = $1, "checkOut" = $2, "workHours" = $3, status = $4
                              WHERE id = $5`,
                            [newCheckIn, newCheckOut, workHours, status, record.id]
                        );
                    }
                }
                processedCount++;
            }

            await this.disconnect();
            return {
                processed: processedCount,
                newRecords: newRecordsCount
            };

        } catch (error) {
            console.error('Sync failed:', error);
            // Ensure disconnect if error
            try { await this.disconnect(); } catch (e) { }
            throw error;
        }
    }
}

module.exports = new BiometricService('192.168.0.37', 4370, 10000, 4000);

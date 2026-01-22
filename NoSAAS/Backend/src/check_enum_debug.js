const { pool } = require('./config/database');

const checkEnum = async () => {
    try {
        const res = await pool.query(`
      SELECT enum_range(NULL::"AttendanceStatus")
    `);
        console.log('Enum values:', res.rows[0].enum_range);
    } catch (err) {
        console.error('Error querying enum:', err);
        // Fallback: check pg_enum table directly
        try {
            const res2 = await pool.query(`
            SELECT e.enumlabel
            FROM pg_enum e
            JOIN pg_type t ON e.enumtypid = t.oid
            WHERE t.typname = 'AttendanceStatus'
        `);
            console.log('Enum labels from catalog:', res2.rows.map(r => r.enumlabel));
        } catch (err2) {
            console.error('Error querying catalog:', err2);
        }
    } finally {
        process.exit();
    }
};

checkEnum();

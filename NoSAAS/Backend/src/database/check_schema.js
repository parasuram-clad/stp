const { pool } = require('../config/database');

const checkSchema = async () => {
    try {
        const client = await pool.connect();
        const result = await client.query(`
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'notification_read_status';
        `);
        console.log('Columns in notification_read_status:', result.rows);
        client.release();
    } catch (err) {
        console.error('Error checking schema:', err);
    } finally {
        process.exit();
    }
};

checkSchema();

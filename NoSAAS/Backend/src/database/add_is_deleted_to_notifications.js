const { pool } = require('../config/database');

const migrate = async () => {
    const client = await pool.connect();
    try {
        console.log('Adding is_deleted column to notification_read_status...');
        await client.query(`
            ALTER TABLE notification_read_status 
            ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false;
        `);
        console.log('Column added successfully.');
    } catch (error) {
        console.error('Migration error:', error);
    } finally {
        client.release();
        process.exit();
    }
};

migrate();

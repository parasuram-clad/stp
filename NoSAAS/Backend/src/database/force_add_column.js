const { pool } = require('../config/database');

const migrate = async () => {
    try {
        const client = await pool.connect();
        console.log('Connected to DB');

        // Check if column exists
        const check = await client.query(`
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = 'notification_read_status' 
            AND column_name = 'is_deleted';
        `);

        if (check.rows.length === 0) {
            console.log('Column is_deleted missing. Adding now...');
            await client.query(`
                ALTER TABLE notification_read_status 
                ADD COLUMN is_deleted BOOLEAN DEFAULT false;
            `);
            console.log('Column added.');
        } else {
            console.log('Column is_deleted already exists.');
        }

        client.release();
    } catch (error) {
        console.error('Migration error:', error);
    } finally {
        console.log('Migration done.');
        process.exit(0);
    }
};

migrate();

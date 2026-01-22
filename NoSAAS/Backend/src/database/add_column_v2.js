const { pool } = require('../config/database');

const run = async () => {
    console.log('Starting...');
    try {
        const client = await pool.connect();
        console.log('Connected!');
        await client.query(`ALTER TABLE notification_read_status ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false;`);
        console.log('Column added!');
        client.release();
    } catch (e) {
        console.error('Error:', e);
    } finally {
        console.log('Done.');
        process.exit();
    }
};

run();

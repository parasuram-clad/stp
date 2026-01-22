const { pool } = require('./src/config/database');

async function fixDatabase() {
    try {
        console.log('Checking notifications table columns...');
        const res = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'notifications'
    `);

        const columns = res.rows.map(r => r.column_name.toLowerCase());
        console.log('Current columns:', columns);

        if (!columns.includes('taskid')) {
            console.log('Adding taskId column to notifications table...');
            await pool.query('ALTER TABLE notifications ADD COLUMN "taskId" TEXT');
            // Also add index for performance
            await pool.query('CREATE INDEX idx_notifications_taskid ON notifications("taskId")');
            console.log('taskId column added successfully.');
        } else {
            console.log('taskId column already exists.');
        }
    } catch (err) {
        console.error('Error fixing database:', err);
    } finally {
        await pool.end();
    }
}

fixDatabase();

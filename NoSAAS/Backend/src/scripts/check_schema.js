const { pool } = require('../config/database');

const checkSchema = async () => {
    try {
        console.log('Checking schema...');

        const tables = ['users', 'refresh_tokens'];

        for (const table of tables) {
            console.log(`\nColumns for table: ${table}`);
            const result = await pool.query(`
                SELECT column_name, data_type 
                FROM information_schema.columns 
                WHERE table_name = $1
            `, [table]);

            result.rows.forEach(row => {
                console.log(`- ${row.column_name} (${row.data_type})`);
            });
        }

    } catch (error) {
        console.error('Error checking schema:', error);
    } finally {
        pool.end();
    }
};

checkSchema();

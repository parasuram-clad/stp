const fs = require('fs');
const { pool } = require('./config/database');

const listUsers = async () => {
    try {
        const res = await pool.query(`
      SELECT id, name, role, "isActive" 
      FROM users 
      ORDER BY name
    `);
        const output = `Total Users: ${res.rowCount}\n` + JSON.stringify(res.rows, null, 2);
        fs.writeFileSync('users_dump.txt', output);
    } catch (err) {
        fs.writeFileSync('users_dump.txt', `Error: ${err.message}`);
    } finally {
        process.exit();
    }
};

listUsers();

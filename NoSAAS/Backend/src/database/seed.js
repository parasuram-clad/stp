const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');

const seedDatabase = async () => {
  const client = await pool.connect();

  try {
    console.log('Starting database seeding...');

    // Check if users already exist
    const userCheck = await client.query('SELECT COUNT(*) FROM users');
    if (parseInt(userCheck.rows[0].count) > 0) {
      console.log('Database already seeded. Skipping...');
      return;
    }

    // Hash password for all users (password: "password123")
    const hashedPassword = await bcrypt.hash('password123', 10);

    // Insert users
    const usersResult = await client.query(`
      INSERT INTO users (name, email, password, role, is_active, "updatedAt") VALUES
      ('Admin User', 'admin@stp.com', $1, 'Admin', true, NOW()),
      ('Rajesh Kumar', 'rajesh@stp.com', $1, 'Plant Manager', true, NOW()),
      ('Priya Sharma', 'priya@stp.com', $1, 'Process Engineer', true, NOW()),
      ('Amit Patel', 'amit@stp.com', $1, 'Mechanical Engineer', true, NOW()),
      ('Sneha Reddy', 'sneha@stp.com', $1, 'Process Engineer', false, NOW())
      RETURNING id, name, role;
    `, [hashedPassword]);

    console.log('✓ Users created');

    const users = usersResult.rows;
    const adminUser = users.find(u => u.role === 'Admin');
    const processEngineer = users.find(u => u.name === 'Priya Sharma');
    const mechanicalEngineer = users.find(u => u.name === 'Amit Patel');

    // Insert checklist templates
    const checklistsResult = await client.query(`
      INSERT INTO checklist_templates (name, description, category, created_by) VALUES
      ('pH Level Monitoring', 'Standard checklist for daily pH monitoring', 'Water Quality', $1),
      ('Pump Motor Maintenance', 'Comprehensive pump maintenance checklist', 'Mechanical', $1),
      ('Sludge Analysis', 'Weekly sludge quality assessment', 'Laboratory', $1)
      RETURNING id, name;
    `, [adminUser.id]);

    console.log('✓ Checklist templates created');

    const checklists = checklistsResult.rows;

    // Insert checklist items for pH Level Monitoring
    await client.query(`
      INSERT INTO checklist_items (checklist_id, text, is_required, display_order) VALUES
      ($1, 'Calibrate pH meter', true, 1),
      ($1, 'Record inlet pH level', true, 2),
      ($1, 'Record outlet pH level', true, 3),
      ($1, 'Check pH adjustment system', true, 4),
      ($1, 'Document any anomalies', false, 5);
    `, [checklists[0].id]);

    // Insert checklist items for Pump Motor Maintenance
    await client.query(`
      INSERT INTO checklist_items (checklist_id, text, is_required, display_order) VALUES
      ($1, 'Check motor temperature', true, 1),
      ($1, 'Inspect bearings for wear', true, 2),
      ($1, 'Lubricate moving parts', true, 3),
      ($1, 'Check electrical connections', true, 4),
      ($1, 'Test vibration levels', true, 5),
      ($1, 'Clean motor housing', false, 6);
    `, [checklists[1].id]);

    // Insert checklist items for Sludge Analysis
    await client.query(`
      INSERT INTO checklist_items (checklist_id, text, is_required, display_order) VALUES
      ($1, 'Collect sample from settling tank', true, 1),
      ($1, 'Measure sludge volume index (SVI)', true, 2),
      ($1, 'Test total suspended solids', true, 3),
      ($1, 'Record moisture content', true, 4),
      ($1, 'Photograph sample', false, 5);
    `, [checklists[2].id]);

    console.log('✓ Checklist items created');

    // Insert tasks
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfterTomorrow = new Date(today);
    dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const tasksResult = await client.query(`
      INSERT INTO tasks (title, description, type, priority, status, assigned_to, assigned_to_role, due_date, recurrence, checklist_id, created_by) VALUES
      ('Daily pH Level Check', 'Monitor and record pH levels in all treatment tanks', 'Recurring', 'High', 'In Progress', $1, 'Process Engineer', $2, 'Daily', $3, $4),
      ('Pump Motor Maintenance', 'Routine maintenance of primary pump motor #3', 'One-Time', 'Medium', 'Pending', $5, 'Mechanical Engineer', $6, NULL, $7, $4),
      ('Weekly Sludge Analysis', 'Collect and analyze sludge samples from settling tanks', 'Recurring', 'High', 'Completed', $1, 'Process Engineer', $8, 'Weekly', $9, $4),
      ('Filter Cleaning', 'Clean and inspect all sand filters', 'Recurring', 'Medium', 'Pending', $5, 'Mechanical Engineer', $2, 'Weekly', NULL, $4)
      RETURNING id;
    `, [
      processEngineer.id, today.toISOString().split('T')[0], checklists[0].id, adminUser.id,
      mechanicalEngineer.id, dayAfterTomorrow.toISOString().split('T')[0], checklists[1].id,
      yesterday.toISOString().split('T')[0], checklists[2].id
    ]);

    console.log('✓ Tasks created');

    const tasks = tasksResult.rows;

    // Insert expenses
    await client.query(`
      INSERT INTO expenses (description, task_id, amount, status, requested_by, approved_by, rejection_reason) VALUES
      ('Replacement bearings for pump motor #3', $1, 4500.00, 'Pending', $2, NULL, NULL),
      ('pH calibration solution and chemicals', $3, 1200.00, 'Approved', $4, $5, NULL),
      ('Emergency valve replacement', $6, 8900.00, 'Rejected', $2, $5, 'Insufficient budget allocation for this quarter');
    `, [tasks[1].id, mechanicalEngineer.id, tasks[0].id, processEngineer.id, users.find(u => u.role === 'Plant Manager').id, tasks[3].id]);

    console.log('✓ Expenses created');

    // Insert notifications
    await client.query(`
      INSERT INTO notifications (type, title, message, user_id, is_read) VALUES
      ('task_overdue', 'Task Overdue', 'Weekly Sludge Analysis is overdue', $1, false),
      ('expense_approved', 'Expense Approved', 'Your expense request for ₹1,200 has been approved', $2, false),
      ('task_assigned', 'New Task Assigned', 'You have been assigned: Pump Motor Maintenance', $3, true);
    `, [processEngineer.id, processEngineer.id, mechanicalEngineer.id]);

    console.log('✓ Notifications created');

    // Insert attendance records for the last 7 days
    for (let i = 0; i < 7; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      for (const user of users.filter(u => u.name !== 'Sneha Reddy')) {
        const checkIn = new Date(`${dateStr}T08:${30 + Math.floor(Math.random() * 30)}:00`);
        const checkOut = new Date(`${dateStr}T17:${20 + Math.floor(Math.random() * 40)}:00`);
        const workHours = (checkOut - checkIn) / (1000 * 60 * 60);

        let status = 'Present';
        if (user.name === 'Rajesh Kumar' && i === 2) status = 'Late';
        if (user.name === 'Priya Sharma' && i === 5) status = 'On Leave';
        if (user.name === 'Amit Patel' && i === 3) status = 'Half Day';

        await client.query(`
          INSERT INTO attendance_records (user_id, date, check_in, check_out, status, location, device_id, work_hours)
          VALUES ($1, $2, $3, $4, $5, 'STP Unit - A', 'BIO-001', $6);
        `, [user.id, dateStr, checkIn, status === 'On Leave' ? null : checkOut, status, status === 'On Leave' ? null : workHours]);
      }
    }

    console.log('✓ Attendance records created');

    // Insert SCADA data points
    await client.query(`
      INSERT INTO scada_data_points (parameter, value, unit) VALUES
      ('Inlet Flow Rate', '125', 'm³/hr'),
      ('Outlet Flow Rate', '122', 'm³/hr'),
      ('BOD Level', '18', 'mg/L'),
      ('COD Level', '45', 'mg/L'),
      ('Dissolved Oxygen', '6.2', 'mg/L'),
      ('Temperature', '28', '°C');
    `);

    // Insert SCADA integration config
    await client.query(`
      INSERT INTO scada_integration_config (last_sync, sync_frequency, status) VALUES
      (NOW() - INTERVAL '1 hour', 'Daily', 'Connected');
    `);

    console.log('✓ SCADA data created');
    console.log('\n=== Seed Data Summary ===');
    console.log('Default password for all users: password123');
    console.log('Users created:', users.length);
    console.log('Admin: admin@stp.com');
    console.log('Plant Manager: rajesh@stp.com');
    console.log('Process Engineer: priya@stp.com');
    console.log('Mechanical Engineer: amit@stp.com');
    console.log('========================\n');

  } catch (error) {
    console.error('Seeding error:', error);
    throw error;
  } finally {
    client.release();
  }
};

// Run seeding if called directly
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('Seeding finished');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seeding failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };

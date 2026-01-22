const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Starting database seeding...\n');

    // Check if data already exists
    const userCount = await prisma.user.count();
    if (userCount > 0) {
        console.log('⚠️  Database already contains data. Skipping seed...');
        return;
    }

    // Hash password for all users
    const hashedPassword = await bcrypt.hash('password123', 10);

    // Create users
    console.log('👥 Creating users...');
    const adminUser = await prisma.user.create({
        data: {
            name: 'Admin User',
            email: 'admin@stp.com',
            password: hashedPassword,
            role: 'Admin',
            isActive: true,
        },
    });

    const plantManager = await prisma.user.create({
        data: {
            name: 'Rajesh Kumar',
            email: 'rajesh@stp.com',
            password: hashedPassword,
            role: 'PlantManager',
            isActive: true,
        },
    });

    const processEngineer = await prisma.user.create({
        data: {
            name: 'Priya Sharma',
            email: 'priya@stp.com',
            password: hashedPassword,
            role: 'ProcessEngineer',
            isActive: true,
        },
    });

    const mechanicalEngineer = await prisma.user.create({
        data: {
            name: 'Amit Patel',
            email: 'amit@stp.com',
            password: hashedPassword,
            role: 'MechanicalEngineer',
            isActive: true,
        },
    });

    await prisma.user.create({
        data: {
            name: 'Sneha Reddy',
            email: 'sneha@stp.com',
            password: hashedPassword,
            role: 'ProcessEngineer',
            isActive: false,
        },
    });

    console.log('✓ Users created');

    // Create checklist templates
    console.log('📋 Creating checklist templates...');
    const phChecklist = await prisma.checklistTemplate.create({
        data: {
            name: 'pH Level Monitoring',
            description: 'Standard checklist for daily pH monitoring',
            category: 'Water Quality',
            createdById: adminUser.id,
            items: {
                create: [
                    { text: 'Calibrate pH meter', isRequired: true, displayOrder: 1 },
                    { text: 'Record inlet pH level', isRequired: true, displayOrder: 2 },
                    { text: 'Record outlet pH level', isRequired: true, displayOrder: 3 },
                    { text: 'Check pH adjustment system', isRequired: true, displayOrder: 4 },
                    { text: 'Document any anomalies', isRequired: false, displayOrder: 5 },
                ],
            },
        },
    });

    const pumpChecklist = await prisma.checklistTemplate.create({
        data: {
            name: 'Pump Motor Maintenance',
            description: 'Comprehensive pump maintenance checklist',
            category: 'Mechanical',
            createdById: adminUser.id,
            items: {
                create: [
                    { text: 'Check motor temperature', isRequired: true, displayOrder: 1 },
                    { text: 'Inspect bearings for wear', isRequired: true, displayOrder: 2 },
                    { text: 'Lubricate moving parts', isRequired: true, displayOrder: 3 },
                    { text: 'Check electrical connections', isRequired: true, displayOrder: 4 },
                    { text: 'Test vibration levels', isRequired: true, displayOrder: 5 },
                    { text: 'Clean motor housing', isRequired: false, displayOrder: 6 },
                ],
            },
        },
    });

    const sludgeChecklist = await prisma.checklistTemplate.create({
        data: {
            name: 'Sludge Analysis',
            description: 'Weekly sludge quality assessment',
            category: 'Laboratory',
            createdById: adminUser.id,
            items: {
                create: [
                    { text: 'Collect sample from settling tank', isRequired: true, displayOrder: 1 },
                    { text: 'Measure sludge volume index (SVI)', isRequired: true, displayOrder: 2 },
                    { text: 'Test total suspended solids', isRequired: true, displayOrder: 3 },
                    { text: 'Record moisture content', isRequired: true, displayOrder: 4 },
                    { text: 'Photograph sample', isRequired: false, displayOrder: 5 },
                ],
            },
        },
    });

    console.log('✓ Checklist templates created');

    // Create tasks
    console.log('📝 Creating tasks...');
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfterTomorrow = new Date(today);
    dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const task1 = await prisma.task.create({
        data: {
            title: 'Daily pH Level Check',
            description: 'Monitor and record pH levels in all treatment tanks',
            type: 'Recurring',
            priority: 'High',
            status: 'InProgress',
            assignedToId: processEngineer.id,
            assignedToRole: 'Process Engineer',
            dueDate: today,
            recurrence: 'Daily',
            checklistId: phChecklist.id,
            createdById: adminUser.id,
        },
    });

    const task2 = await prisma.task.create({
        data: {
            title: 'Pump Motor Maintenance',
            description: 'Routine maintenance of primary pump motor #3',
            type: 'OneTime',
            priority: 'Medium',
            status: 'Pending',
            assignedToId: mechanicalEngineer.id,
            assignedToRole: 'Mechanical Engineer',
            dueDate: dayAfterTomorrow,
            checklistId: pumpChecklist.id,
            createdById: plantManager.id,
        },
    });

    const task3 = await prisma.task.create({
        data: {
            title: 'Weekly Sludge Analysis',
            description: 'Collect and analyze sludge samples from settling tanks',
            type: 'Recurring',
            priority: 'High',
            status: 'Completed',
            assignedToId: processEngineer.id,
            assignedToRole: 'Process Engineer',
            dueDate: yesterday,
            recurrence: 'Weekly',
            checklistId: sludgeChecklist.id,
            createdById: adminUser.id,
            completedAt: new Date(Date.now() - 3600000),
        },
    });

    await prisma.task.create({
        data: {
            title: 'Filter Cleaning',
            description: 'Clean and inspect all sand filters',
            type: 'Recurring',
            priority: 'Medium',
            status: 'Pending',
            assignedToId: mechanicalEngineer.id,
            assignedToRole: 'Mechanical Engineer',
            dueDate: today,
            recurrence: 'Weekly',
            createdById: plantManager.id,
        },
    });

    console.log('✓ Tasks created');

    // Create expenses
    console.log('💰 Creating expenses...');
    await prisma.expense.create({
        data: {
            description: 'Replacement bearings for pump motor #3',
            taskId: task2.id,
            amount: 4500.00,
            status: 'Pending',
            requestedById: mechanicalEngineer.id,
        },
    });

    await prisma.expense.create({
        data: {
            description: 'pH calibration solution and chemicals',
            taskId: task1.id,
            amount: 1200.00,
            status: 'Approved',
            requestedById: processEngineer.id,
            approvedById: plantManager.id,
            approvedAt: new Date(Date.now() - 43200000),
        },
    });

    await prisma.expense.create({
        data: {
            description: 'Emergency valve replacement',
            amount: 8900.00,
            status: 'Rejected',
            requestedById: mechanicalEngineer.id,
            approvedById: plantManager.id,
            approvedAt: new Date(Date.now() - 172800000),
            rejectionReason: 'Insufficient budget allocation for this quarter',
        },
    });

    console.log('✓ Expenses created');

    // Create notifications
    console.log('🔔 Creating notifications...');
    await prisma.notification.create({
        data: {
            type: 'TaskOverdue',
            title: 'Task Overdue',
            message: 'Weekly Sludge Analysis is overdue',
            userId: processEngineer.id,
            isRead: false,
        },
    });

    await prisma.notification.create({
        data: {
            type: 'ExpenseApproved',
            title: 'Expense Approved',
            message: 'Your expense request for ₹1,200 has been approved',
            userId: processEngineer.id,
            isRead: false,
        },
    });

    await prisma.notification.create({
        data: {
            type: 'TaskAssigned',
            title: 'New Task Assigned',
            message: 'You have been assigned: Pump Motor Maintenance',
            userId: mechanicalEngineer.id,
            isRead: true,
        },
    });

    console.log('✓ Notifications created');

    // Create attendance records for the last 7 days
    console.log('📅 Creating attendance records...');
    const users = [adminUser, plantManager, processEngineer, mechanicalEngineer];

    for (let i = 0; i < 7; i++) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);

        for (const user of users) {
            const checkIn = new Date(date);
            checkIn.setHours(8, 30 + Math.floor(Math.random() * 30), 0);

            const checkOut = new Date(date);
            checkOut.setHours(17, 20 + Math.floor(Math.random() * 40), 0);

            const workHours = (checkOut - checkIn) / (1000 * 60 * 60);

            let status = 'Present';
            if (user.id === plantManager.id && i === 2) status = 'Late';
            if (user.id === processEngineer.id && i === 5) status = 'OnLeave';
            if (user.id === mechanicalEngineer.id && i === 3) status = 'HalfDay';

            await prisma.attendanceRecord.create({
                data: {
                    userId: user.id,
                    date: date,
                    checkIn: status === 'OnLeave' ? null : checkIn,
                    checkOut: status === 'OnLeave' ? null : checkOut,
                    status: status,
                    location: 'STP Unit - A',
                    deviceId: 'BIO-001',
                    workHours: status === 'OnLeave' ? null : workHours,
                    notes: status === 'Late' ? 'Late due to traffic' : status === 'OnLeave' ? 'Planned leave' : status === 'HalfDay' ? 'Medical appointment' : '',
                },
            });
        }
    }

    console.log('✓ Attendance records created');

    // Create SCADA data points
    console.log('📊 Creating SCADA data points...');
    await prisma.scadaDataPoint.createMany({
        data: [
            { parameter: 'Inlet Flow Rate', value: '125', unit: 'm³/hr' },
            { parameter: 'Outlet Flow Rate', value: '122', unit: 'm³/hr' },
            { parameter: 'BOD Level', value: '18', unit: 'mg/L' },
            { parameter: 'COD Level', value: '45', unit: 'mg/L' },
            { parameter: 'Dissolved Oxygen', value: '6.2', unit: 'mg/L' },
            { parameter: 'Temperature', value: '28', unit: '°C' },
        ],
    });

    // Create SCADA integration config
    await prisma.scadaIntegrationConfig.create({
        data: {
            lastSync: new Date(Date.now() - 3600000),
            syncFrequency: 'Daily',
            status: 'Connected',
        },
    });

    console.log('✓ SCADA data created');

    console.log('\n✅ Database seeding completed successfully!\n');
    console.log('=== Default User Credentials ===');
    console.log('Admin: admin@stp.com / password123');
    console.log('Plant Manager: rajesh@stp.com / password123');
    console.log('Process Engineer: priya@stp.com / password123');
    console.log('Mechanical Engineer: amit@stp.com / password123');
    console.log('================================\n');
}

main()
    .catch((e) => {
        console.error('❌ Error during seeding:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

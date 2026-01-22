require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { pool } = require('./src/config/database');

// Import routes
const authRoutes = require('./src/routes/authRoutes');
const userRoutes = require('./src/routes/userRoutes');
const taskRoutes = require('./src/routes/taskRoutes');
const expenseRoutes = require('./src/routes/expenseRoutes');
const attendanceRoutes = require('./src/routes/attendanceRoutes');
const checklistRoutes = require('./src/routes/checklistRoutes');
const notificationRoutes = require('./src/routes/notificationRoutes');
const scadaRoutes = require('./src/routes/scadaRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
    origin: process.env.CORS_ORIGIN || ['http://localhost:3000', 'http://localhost:5173'],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));
const path = require('path');
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        success: true,
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/checklists', checklistRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/scada', scadaRoutes);

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'STP Operations & Maintenance API',
        version: '1.0.0',
        endpoints: {
            auth: '/api/auth',
            users: '/api/users',
            tasks: '/api/tasks',
            expenses: '/api/expenses',
            attendance: '/api/attendance',
            checklists: '/api/checklists',
            notifications: '/api/notifications',
            scada: '/api/scada'
        }
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Global error handler:', err);

    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error',
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// Start server
const startServer = async () => {
    try {
        // Test database connection
        await pool.query('SELECT NOW()');
        console.log('✓ Database connection established');

        // Ensure database schema is up to date
        try {
            // Update UserRole enum if it exists and is an enum
            const rolesToAdd = ['Plant Manager', 'Mechanical Engineer', 'Process Engineer', 'Lab Engineer'];
            for (const role of rolesToAdd) {
                try {
                    // Postgres doesn't support IS NOT EXISTS for ADD VALUE until 9.6, 
                    // and it can't run in a transaction. pool.query is fine.
                    await pool.query(`ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS '${role}'`);
                } catch (err) {
                    // Ignore error if it's already there or if type doesn't exist
                    if (!err.message.includes('already exists') && !err.message.includes('does not exist')) {
                        console.warn(`Could not add role ${role} to UserRole enum:`, err.message);
                    }
                }
            }

            // Fix Task status column constraints
            try {
                // Drop existing constraint if it exists
                await pool.query(`
                    DO $$ 
                    BEGIN 
                        IF EXISTS (SELECT 1 FROM information_schema.constraint_column_usage WHERE table_name = 'tasks' AND constraint_name = 'tasks_status_check') THEN
                            ALTER TABLE tasks DROP CONSTRAINT tasks_status_check;
                        END IF;
                    END $$;
                `);

                // Add new constraint with all allowed statuses
                await pool.query(`
                    ALTER TABLE tasks ADD CONSTRAINT tasks_status_check 
                    CHECK (status IN (
                        'Pending', 'InProgress', 'In Progress', 'Completed', 
                        'SubmittedToPlantManager', 'ApprovedByPlantManager', 'RejectedByPlantManager',
                        'SubmittedToAdmin', 'ApprovedByAdmin', 'RejectedByAdmin', 'Verified'
                    ));
                `);
                console.log('✓ Task status constraint updated');
            } catch (err) {
                console.warn('Could not update task status constraint:', err.message);
            }

            // Ensure users table has camelCase columns
            try {
                await pool.query(`
                    ALTER TABLE users 
                    ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN DEFAULT true,
                    ADD COLUMN IF NOT EXISTS "contactNo" VARCHAR(50),
                    ADD COLUMN IF NOT EXISTS "biometricId" VARCHAR(100),
                    ADD COLUMN IF NOT EXISTS "resetRequired" BOOLEAN DEFAULT false,
                    ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
                    
                    -- Sync is_active to "isActive" if both exist
                    DO $$ 
                    BEGIN 
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'users' AND column_name = 'is_active') THEN
                            UPDATE users SET "isActive" = is_active WHERE "isActive" IS NULL;
                        END IF;
                    END $$;
                `);
            } catch (err) {
                console.warn('Could not update users table columns:', err.message);
            }

            // Task workflow columns
            await pool.query(`
                ALTER TABLE tasks 
                ADD COLUMN IF NOT EXISTS "createdById" UUID,
                ADD COLUMN IF NOT EXISTS "assignedToId" UUID,
                ADD COLUMN IF NOT EXISTS "assignedToRole" VARCHAR(50),
                ADD COLUMN IF NOT EXISTS "checklistId" UUID,
                ADD COLUMN IF NOT EXISTS "submittedById" UUID,
                ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP,
                ADD COLUMN IF NOT EXISTS "submissionCount" INTEGER DEFAULT 0,
                ADD COLUMN IF NOT EXISTS "plantManagerApprovedById" UUID,
                ADD COLUMN IF NOT EXISTS "plantManagerApprovedAt" TIMESTAMP,
                ADD COLUMN IF NOT EXISTS "plantManagerRejectedById" UUID,
                ADD COLUMN IF NOT EXISTS "plantManagerRejectedAt" TIMESTAMP,
                ADD COLUMN IF NOT EXISTS "plantManagerRejectionReason" TEXT,
                ADD COLUMN IF NOT EXISTS "adminApprovedById" UUID,
                ADD COLUMN IF NOT EXISTS "adminApprovedAt" TIMESTAMP,
                ADD COLUMN IF NOT EXISTS "adminRejectedById" UUID,
                ADD COLUMN IF NOT EXISTS "adminRejectedAt" TIMESTAMP,
                ADD COLUMN IF NOT EXISTS "adminRejectionReason" TEXT,
                ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
            `);

            // Ensure checklist tables have camelCase columns
            try {
                await pool.query(`
                    ALTER TABLE checklist_templates 
                    ADD COLUMN IF NOT EXISTS "createdById" UUID,
                    ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
                    
                    ALTER TABLE checklist_items 
                    ADD COLUMN IF NOT EXISTS "checklistId" UUID,
                    ADD COLUMN IF NOT EXISTS "isRequired" BOOLEAN DEFAULT false,
                    ADD COLUMN IF NOT EXISTS "displayOrder" INTEGER DEFAULT 0;
                `);
            } catch (err) {
                console.warn('Could not update checklist tables columns:', err.message);
            }

            // Ensure task_checklist_progress has camelCase columns
            try {
                await pool.query(`
                    ALTER TABLE task_checklist_progress 
                    ADD COLUMN IF NOT EXISTS "taskId" UUID,
                    ADD COLUMN IF NOT EXISTS "checklistItemId" UUID,
                    ADD COLUMN IF NOT EXISTS "completedById" UUID,
                    ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP,
                    ADD COLUMN IF NOT EXISTS "expenseAmount" DECIMAL(10, 2) DEFAULT 0,
                    ADD COLUMN IF NOT EXISTS "expenseDescription" TEXT;
                `);
            } catch (err) {
                console.warn('Could not update task_checklist_progress columns:', err.message);
            }

            // Ensure expenses table has camelCase columns
            try {
                await pool.query(`
                    ALTER TABLE expenses 
                    ADD COLUMN IF NOT EXISTS "taskId" UUID,
                    ADD COLUMN IF NOT EXISTS "requestedById" UUID,
                    ADD COLUMN IF NOT EXISTS "requestedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    ADD COLUMN IF NOT EXISTS "approvedById" UUID,
                    ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP,
                    ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT,
                    ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
                `);
            } catch (err) {
                console.warn('Could not update expenses table columns:', err.message);
            }

            // Notification schema - Exhaustive verification
            try {
                // Ensure all needed columns exist in notifications
                await pool.query(`
                    ALTER TABLE notifications 
                    ADD COLUMN IF NOT EXISTS "userId" UUID,
                    ADD COLUMN IF NOT EXISTS "taskId" UUID REFERENCES tasks(id) ON DELETE CASCADE,
                    ADD COLUMN IF NOT EXISTS "isRead" BOOLEAN DEFAULT false;
                    
                    -- Sync old user_id if it exists
                    DO $$ 
                    BEGIN 
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'user_id') THEN
                            UPDATE notifications SET "userId" = user_id WHERE "userId" IS NULL;
                        END IF;
                        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'is_read') THEN
                            UPDATE notifications SET "isRead" = is_read WHERE "isRead" IS NULL;
                        END IF;
                    END $$;
                `);
            } catch (err) {
                console.warn('Notification table update warning:', err.message);
            }

            // Ensure notification_read_status has what it needs
            await pool.query(`
                ALTER TABLE notification_read_status 
                ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN DEFAULT false;
            `);
            console.log('✓ Database schema verified and updated');
        } catch (schemaError) {
            console.error('Schema verification warning:', schemaError.message);
        }

        app.listen(PORT, () => {
            console.log(`\n========================================`);
            console.log(`🚀 Server running on port ${PORT}`);
            console.log(`📍 Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`🔗 API URL: http://localhost:${PORT}`);
            console.log(`📊 Health Check: http://localhost:${PORT}/health`);
            console.log(`========================================\n`);
        });
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
    console.error('Unhandled Promise Rejection:', err);
    process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err);
    process.exit(1);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
    console.log('SIGTERM received. Closing server gracefully...');
    await pool.end();
    process.exit(0);
});

process.on('SIGINT', async () => {
    console.log('\nSIGINT received. Closing server gracefully...');
    await pool.end();
    process.exit(0);
});

startServer();

module.exports = app;

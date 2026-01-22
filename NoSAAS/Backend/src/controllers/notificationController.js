const { pool } = require('../config/database');
const crypto = require('crypto');

// Helper to generate UUID
const generateUUID = () => {
    try {
        if (crypto.randomUUID) return crypto.randomUUID();
    } catch (e) {
        // Fallback for environments where crypto.randomUUID is not available
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};


// Get all notifications for current user
exports.getNotifications = async (req, res) => {
    try {
        const { limit = 50 } = req.query;
        const userId = req.user.id;
        const userRole = req.user.role;
        const notifications = [];

        // For Admin: Tasks submitted to admin, tasks submitted to plant manager, and all overdue tasks
        if (userRole === 'Admin') {
            // All overdue tasks
            const overdueTasks = await pool.query(`
                SELECT 
                    'task_overdue' as type,
                    'Task Overdue' as title,
                    CONCAT('"', t.title, '" is Overdue.') as message,
                    t.id as task_id,
                    t."dueDate" as timestamp,
                    COALESCE(nrs.is_read, false) as read
                FROM tasks t
                LEFT JOIN notification_read_status nrs ON t.id = nrs.task_id AND nrs.user_id = $2
                WHERE t."dueDate" < NOW()
                    AND t.status NOT IN ('ApprovedByAdmin', 'SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager')
                    AND (nrs.is_deleted IS NULL OR nrs.is_deleted = false)
                ORDER BY t."dueDate" DESC
                LIMIT $1
            `, [parseInt(limit), userId]);

            // Tasks submitted for approval
            const submittedTasks = await pool.query(`
                SELECT 
                    'task_submitted' as type,
                    'Task Submitted for Approval' as title,
                    CASE 
                        WHEN t.status = 'SubmittedToAdmin' AND t."submissionCount" > 1 THEN 
                            CONCAT('"', t.title, '" is re-submitted for approval to you.')
                        WHEN t.status = 'SubmittedToAdmin' THEN
                            CONCAT('"', t.title, '" is submitted for approval to you.')
                        WHEN t.status = 'SubmittedToPlantManager' AND t."submissionCount" > 1 THEN
                            CONCAT('"', t.title, '" is re-submitted for approval to Plant Manager.')
                        ELSE 
                            CONCAT('"', t.title, '" is submitted to Plant Manager for approval.')
                    END as message,
                    t.id as task_id,
                    t."submittedAt" as timestamp,
                    COALESCE(nrs.is_read, false) as read
                FROM tasks t
                LEFT JOIN notification_read_status nrs ON t.id = nrs.task_id AND nrs.user_id = $2
                WHERE t.status IN ('SubmittedToAdmin', 'SubmittedToPlantManager')
                    AND (nrs.is_deleted IS NULL OR nrs.is_deleted = false)
                ORDER BY t."submittedAt" DESC
                LIMIT $1
            `, [parseInt(limit), userId]);

            notifications.push(...overdueTasks.rows, ...submittedTasks.rows);
        }
        // For Plant Manager: Tasks submitted to plant manager and all overdue tasks
        else if (userRole === 'PlantManager' || userRole === 'Plant Manager') {
            // Tasks submitted to them
            const submittedTasks = await pool.query(`
                SELECT 
                    CASE 
                        WHEN t.status = 'RejectedByAdmin' THEN 'task_rejected'
                        ELSE 'task_submitted'
                    END as type,
                    CASE 
                        WHEN t.status = 'RejectedByAdmin' THEN 'Task Rejected by Admin'
                        ELSE 'Task Submitted for Approval' 
                    END as title,
                    CASE 
                        WHEN t.status = 'RejectedByAdmin' THEN 
                            CONCAT('"', t.title, '" is rejected by Admin.')
                        WHEN t."submissionCount" > 1 THEN 
                            CONCAT('"', t.title, '" is re-submitted for approval to you.')
                        ELSE 
                            CONCAT('"', t.title, '" is submitted for approval to you.')
                    END as message,
                    t.id as task_id,
                    CASE 
                        WHEN t.status = 'RejectedByAdmin' THEN t."adminRejectedAt"
                        ELSE t."submittedAt" 
                    END as timestamp,
                    COALESCE(nrs.is_read, false) as read
                FROM tasks t
                LEFT JOIN notification_read_status nrs ON t.id = nrs.task_id AND nrs.user_id = $2
                WHERE (t.status = 'SubmittedToPlantManager' OR t.status = 'RejectedByAdmin')
                    AND (nrs.is_deleted IS NULL OR nrs.is_deleted = false)
                ORDER BY 
                    CASE 
                        WHEN t.status = 'RejectedByAdmin' THEN t."adminRejectedAt"
                        ELSE t."submittedAt" 
                    END DESC
                LIMIT $1
            `, [parseInt(limit), userId]);

            // All overdue tasks
            const overdueTasks = await pool.query(`
                SELECT 
                    'task_overdue' as type,
                    'Task Overdue' as title,
                    CONCAT('"', t.title, '" is Overdue.') as message,
                    t.id as task_id,
                    t."dueDate" as timestamp,
                    COALESCE(nrs.is_read, false) as read
                FROM tasks t
                LEFT JOIN notification_read_status nrs ON t.id = nrs.task_id AND nrs.user_id = $2
                WHERE t."dueDate" < NOW()
                    AND t.status NOT IN ('ApprovedByAdmin', 'SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager')
                    AND (nrs.is_deleted IS NULL OR nrs.is_deleted = false)
                ORDER BY t."dueDate" DESC
                LIMIT $1
            `, [parseInt(limit), userId]);

            notifications.push(...submittedTasks.rows, ...overdueTasks.rows);
        }
        // For Engineers: Tasks assigned to them and their overdue tasks
        else if (['MechanicalEngineer', 'Mechanical Engineer', 'ProcessEngineer', 'Process Engineer', 'LabEngineer', 'Lab Engineer'].includes(userRole)) {
            // 1. Overdue tasks assigned to, created by, or submitted by them
            try {
                const overdueTasks = await pool.query(`
                    SELECT 
                        'task_overdue' as type,
                        'Task Overdue' as title,
                        CONCAT('"', t.title, '" is Overdue.') as message,
                        t.id as task_id,
                        t."dueDate" as timestamp,
                        COALESCE(nrs.is_read, false) as read
                    FROM tasks t
                    LEFT JOIN notification_read_status nrs ON t.id = nrs.task_id AND nrs.user_id = $2
                    WHERE t."dueDate" < NOW()
                        AND t.status NOT IN ('ApprovedByAdmin', 'SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager', 'Completed', 'Verified')
                        AND (
                            (t."assignedToRole"::text IN ($1, REPLACE($1, ' ', '')) AND (t."assignedToId" = $2 OR t."assignedToId" IS NULL))
                            OR t."createdById" = $2
                            OR t."submittedById" = $2
                        )
                        AND (nrs.is_deleted IS NULL OR nrs.is_deleted = false)
                    ORDER BY t."dueDate" DESC
                    LIMIT $3
                `, [userRole, userId, parseInt(limit)]);
                notifications.push(...overdueTasks.rows);
            } catch (err) {
                console.error('Error fetching overdue tasks for engineer:', err.message);
            }

            // 2. Workflow status updates for tasks they created or submitted
            try {
                const workflowTasks = await pool.query(`
                    SELECT 
                        CASE 
                            WHEN t.status LIKE 'Approved%' THEN 'task_approved' 
                            WHEN t.status LIKE 'Rejected%' THEN 'task_rejected'
                            ELSE 'task_submitted'
                        END as type,
                        CASE 
                            WHEN t.status = 'ApprovedByPlantManager' THEN 'Approved by Plant Manager'
                            WHEN t.status = 'ApprovedByAdmin' THEN 'Approved by Admin'
                            WHEN t.status = 'RejectedByPlantManager' THEN 'Rejected by Plant Manager'
                            WHEN t.status = 'RejectedByAdmin' THEN 'Rejected by Admin'
                            ELSE 'Task Status Update'
                        END as title,
                        CONCAT('"', t.title, '" is now ', REPLACE(t.status, 'By', ' by '), '.') as message,
                        t.id as task_id,
                        t."updatedAt" as timestamp,
                        COALESCE(nrs.is_read, false) as read
                    FROM tasks t
                    LEFT JOIN notification_read_status nrs ON t.id = nrs.task_id AND nrs.user_id = $2
                    WHERE t.status IN ('ApprovedByPlantManager', 'RejectedByPlantManager', 'ApprovedByAdmin', 'RejectedByAdmin')
                        AND (
                            (t."assignedToRole"::text IN ($1, REPLACE($1, ' ', '')) AND (t."assignedToId" = $2 OR t."assignedToId" IS NULL))
                            OR t."createdById" = $2 
                            OR t."submittedById" = $2
                        )
                        AND (nrs.is_deleted IS NULL OR nrs.is_deleted = false)
                    ORDER BY t."updatedAt" DESC
                    LIMIT $3
                `, [userRole, userId, parseInt(limit)]);
                notifications.push(...workflowTasks.rows);
            } catch (err) {
                console.error('Error fetching workflow tasks for engineer:', err.message);
            }
        }

        // Fetch direct notifications from the 'notifications' table (Workflow Events)
        // We use a broader query and map fields in JS to be resilient to schema variations
        // Fetch direct notifications from the 'notifications' table
        let directResult;
        try {
            // New schema (explicit quotes for case sensitivity)
            directResult = await pool.query(`
                SELECT * FROM notifications 
                WHERE "userId" = $1 
                ORDER BY "createdAt" DESC 
                LIMIT $2
            `, [userId, parseInt(limit)]);
        } catch (err) {
            console.warn('Fallback to old schema in getNotifications:', err.message);
            // Old schema fallback
            directResult = await pool.query(`
                SELECT * FROM notifications 
                WHERE user_id = $1 
                ORDER BY created_at DESC 
                LIMIT $2
            `, [userId, parseInt(limit)]);
        }

        // Map fields
        // Map fields with robust casing checks
        const directNotifications = directResult.rows.map(row => {
            let type = (row.type || 'system').toLowerCase();
            if (type.includes('taskrejected')) type = 'task_rejected';
            else if (type.includes('taskapproved')) type = 'task_approved';
            else if (type.includes('tasksubmitted')) type = 'task_submitted';
            else if (type.includes('taskassigned')) type = 'task_assigned';

            // Robust metadata extraction
            const taskId = row.taskId || row.task_id || row.taskid || null;
            const timestamp = row.createdAt || row.created_at || row.createdat || new Date();
            const isRead = row.isRead !== undefined ? row.isRead : (row.is_read !== undefined ? row.is_read : (row.isread !== undefined ? row.isread : false));

            return {
                id: row.id,
                type: type,
                title: row.title,
                message: row.message,
                task_id: taskId,
                timestamp: timestamp,
                read: isRead
            };
        });

        notifications.push(...directNotifications);

        // Sort by timestamp (most recent first) and limit
        const sortedNotifications = notifications
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, parseInt(limit));

        res.json({
            success: true,
            data: {
                notifications: sortedNotifications
            }
        });
    } catch (error) {
        console.error('Get notifications error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching notifications'
        });
    }
};

// Mark notification as read (for task-based notifications, we'll track by task_id)
exports.markAsRead = async (req, res) => {
    try {
        const { id } = req.params; // This will be the task_id
        const userId = req.user.id;

        // First, try to update the 'notifications' table if it's a direct notification ID
        let directResult;
        try {
            // Try new schema
            directResult = await pool.query(`
                UPDATE notifications 
                SET "isRead" = true 
                WHERE id = $1 AND "userId" = $2
                RETURNING *
            `, [id, userId]);
        } catch (err) {
            // Fallback to old schema
            directResult = await pool.query(`
                UPDATE notifications 
                SET is_read = true 
                WHERE id = $1 AND user_id = $2
                RETURNING *
            `, [id, userId]);
        }

        // If not found in the notifications table, it's a task-based notification
        if (directResult.rowCount === 0) {
            await pool.query(`
                INSERT INTO notification_read_status (id, user_id, task_id, is_read, updated_at)
                VALUES ($3, $1, $2, true, NOW())
                ON CONFLICT (user_id, task_id) 
                DO UPDATE SET is_read = true, updated_at = NOW()
            `, [userId, id, generateUUID()]);
        }

        res.json({
            success: true,
            message: 'Notification marked as read'
        });
    } catch (error) {
        console.error('Mark as read error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating notification'
        });
    }
};

// Mark all notifications as read
exports.markAllAsRead = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;

        // Get all relevant task IDs based on role
        let taskIds = [];

        if (userRole === 'Admin') {
            const result = await pool.query(`
                SELECT id FROM tasks 
                WHERE status IN ('SubmittedToAdmin', 'SubmittedToPlantManager')
                   OR ("dueDate" < NOW() AND status NOT IN ('Completed', 'Verified', 'ApprovedByAdmin', 'SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager'))
            `);
            taskIds = result.rows.map(r => r.id);
        } else if (userRole === 'PlantManager' || userRole === 'Plant Manager') {
            const result = await pool.query(`
                SELECT id FROM tasks 
                WHERE status = 'SubmittedToPlantManager'
                   OR ("dueDate" < NOW() AND status NOT IN ('Completed', 'Verified', 'ApprovedByAdmin', 'SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager'))
            `);
            taskIds = result.rows.map(r => r.id);
        } else if (['MechanicalEngineer', 'Mechanical Engineer', 'ProcessEngineer', 'Process Engineer', 'LabEngineer', 'Lab Engineer'].includes(userRole)) {
            const result = await pool.query(`
                SELECT id FROM tasks 
                WHERE (("assignedToRole"::text IN ($1, REPLACE($1, ' ', '')) AND ("assignedToId" = $2 OR "assignedToId" IS NULL))
                      OR "createdById" = $2 OR "submittedById" = $2)
                  AND ("createdAt" >= NOW() - INTERVAL '7 days'
                      OR ("dueDate" < NOW() AND status NOT IN ('Completed', 'Verified', 'ApprovedByAdmin', 'SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager'))
                      OR (status IN ('ApprovedByPlantManager', 'RejectedByPlantManager', 'ApprovedByAdmin', 'RejectedByAdmin')))
            `, [userRole, userId]);
            taskIds = result.rows.map(r => r.id);
        }

        // Mark all as read (and ensure they are not deleted)
        if (taskIds.length > 0) {
            const values = taskIds.map((taskId, index) =>
                `('${generateUUID()}', $1, $${index + 2}, true, false, NOW())`
            ).join(', ');

            await pool.query(`
                INSERT INTO notification_read_status (id, user_id, task_id, is_read, is_deleted, updated_at)
                VALUES ${values}
                ON CONFLICT (user_id, task_id) 
                DO UPDATE SET is_read = true, updated_at = NOW()
            `, [userId, ...taskIds]);
        }

        // Also mark all direct notifications as read
        try {
            await pool.query(`
                UPDATE notifications 
                SET "isRead" = true 
                WHERE "userId" = $1 AND "isRead" = false
            `, [userId]);
        } catch (err) {
            await pool.query(`
                UPDATE notifications 
                SET is_read = true 
                WHERE user_id = $1 AND is_read = false
            `, [userId]);
        }

        res.json({
            success: true,
            message: 'All notifications marked as read'
        });
    } catch (error) {
        console.error('Mark all as read error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating notifications'
        });
    }
};

// Delete notification (remove from read status tracking)
exports.deleteNotification = async (req, res) => {
    try {
        const { id } = req.params; // This will be the task_id
        const userId = req.user.id;

        // Soft delete notification
        await pool.query(`
            INSERT INTO notification_read_status (id, user_id, task_id, is_deleted, updated_at)
            VALUES ($3, $1, $2, true, NOW())
            ON CONFLICT (user_id, task_id)
            DO UPDATE SET is_deleted = true, updated_at = NOW()
        `, [userId, id, generateUUID()]);

        res.json({
            success: true,
            message: 'Notification deleted successfully'
        });
    } catch (error) {
        console.error('Delete notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while deleting notification'
        });
    }
};

// Get unread count
exports.getUnreadCount = async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        let count = 0;

        // Query for task-based unread notifications
        const taskQuery = `
            SELECT COUNT(DISTINCT t.id) as count
            FROM tasks t
            LEFT JOIN notification_read_status nrs ON t.id = nrs.task_id AND nrs.user_id = $1
            WHERE (
                -- Common Overdue Logic filtered by visibility
                (
                    t."dueDate" < NOW() 
                    AND t.status NOT IN ('Completed', 'Verified', 'ApprovedByAdmin', 'SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager')
                    AND (
                        -- Admin sees all overdue
                        $2 = 'Admin' 
                        OR 
                        -- PM sees all overdue
                        ($2 = 'PlantManager' OR $2 = 'Plant Manager')
                        OR
                        -- Engineers Specific Workflow
                        (
                            $2 IN ('MechanicalEngineer', 'Mechanical Engineer', 'ProcessEngineer', 'Process Engineer', 'LabEngineer', 'Lab Engineer')
                            AND (
                                ((t."assignedToRole"::text IN ($2, REPLACE($2, ' ', '')) AND (t."assignedToId" = $1 OR t."assignedToId" IS NULL)) OR t."createdById" = $1 OR t."submittedById" = $1)
                                AND (
                                    (t."dueDate" < NOW() AND t.status NOT IN ('Completed', 'Verified', 'ApprovedByAdmin', 'SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager'))
                                    OR (t.status IN ('ApprovedByPlantManager', 'RejectedByPlantManager', 'ApprovedByAdmin', 'RejectedByAdmin'))
                                )
                            )
                        )
                    )
                )
                OR
                -- Admin Specific Workflow
                (
                    $2 = 'Admin' AND t.status IN ('SubmittedToAdmin', 'SubmittedToPlantManager', 'RejectedByAdmin')
                )
                OR
                -- PM Specific Workflow
                (
                    ($2 = 'PlantManager' OR $2 = 'Plant Manager') AND t.status IN ('SubmittedToPlantManager', 'RejectedByAdmin')
                )
            )
            AND (nrs.is_read IS NULL OR nrs.is_read = false)
            AND (nrs.is_deleted IS NULL OR nrs.is_deleted = false)
        `;

        const taskResult = await pool.query(taskQuery, [userId, userRole]);
        count += parseInt(taskResult.rows[0].count || 0);

        // Query for direct notifications - use defensive approach for schema variations
        try {
            // Try new schema first
            const directResult = await pool.query(`
                SELECT COUNT(*) as count FROM notifications 
                WHERE "userId" = $1 AND "isRead" = false
            `, [userId]);
            count += parseInt(directResult.rows[0].count || 0);
        } catch (err) {
            // Fallback to old schema
            const directResult = await pool.query(`
                SELECT COUNT(*) as count FROM notifications 
                WHERE user_id = $1 AND is_read = false
            `, [userId]);
            count += parseInt(directResult.rows[0].count || 0);
        }

        res.json({
            success: true,
            data: { count }
        });
    } catch (error) {
        console.error('Get unread count error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching unread count'
        });
    }
};

// Create notification (internal use or admin)
exports.createNotification = async (req, res) => {
    try {
        const { type, title, message, userId } = req.body;

        if (!type || !title || !message || !userId) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }

        let result;
        try {
            // Try new schema
            result = await pool.query(`
                INSERT INTO notifications (id, type, title, message, "userId", "createdAt")
                VALUES ($1, $2, $3, $4, $5, NOW())
                RETURNING *
            `, [crypto.randomUUID ? crypto.randomUUID() : generateUUID(), type, title, message, userId]);
        } catch (err) {
            // Fallback to old schema
            result = await pool.query(`
                INSERT INTO notifications (type, title, message, user_id)
                VALUES ($1, $2, $3, $4)
                RETURNING *
            `, [type, title, message, userId]);
        }

        res.status(201).json({
            success: true,
            message: 'Notification created successfully',
            data: {
                notification: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Create notification error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while creating notification'
        });
    }
};

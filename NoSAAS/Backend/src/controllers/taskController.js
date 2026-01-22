// Task Controller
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


// Helper to get value from task object regardless of case or snake_case
const getRowValue = (row, ...keys) => {
    if (!row) return null;
    for (const key of keys) {
        if (row[key] !== undefined && row[key] !== null) return row[key];
        const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
        if (row[snakeKey] !== undefined && row[snakeKey] !== null) return row[snakeKey];
        const lowerKey = key.toLowerCase();
        if (row[lowerKey] !== undefined && row[lowerKey] !== null) return row[lowerKey];
    }
    return null;
};

// Alias for getRowValue to be used as getTaskValue in some places
const getTaskValue = getRowValue;

// Get all tasks
exports.getAllTasks = async (req, res) => {
    try {
        const { status, priority, assignedTo, search } = req.query;

        let query = `
      SELECT 
        t.*,
        u1.name as "assignedTo",
        u2.name as "createdBy",
        ct.name as checklist_name
      FROM tasks t
      LEFT JOIN users u1 ON t."assignedToId" = u1.id
      LEFT JOIN users u2 ON t."createdById" = u2.id
      LEFT JOIN checklist_templates ct ON t."checklistId" = ct.id
      WHERE 1=1
    `;

        const params = [];
        let paramCount = 1;

        // Filter by role and visibility
        // Admin and PlantManager see all tasks
        // Engineers see tasks they created OR tasks assigned to them
        // Employees see tasks assigned to them
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            if (['MechanicalEngineer', 'Mechanical Engineer', 'ProcessEngineer', 'Process Engineer', 'LabEngineer', 'Lab Engineer'].includes(req.user.role)) {
                // Engineers see tasks they created OR tasks they submitted OR tasks assigned to their role (specifically or generally)
                query += ` AND (t."createdById" = $${paramCount} OR t."submittedById" = $${paramCount} OR (t."assignedToRole" IN ($${paramCount + 1}, REPLACE($${paramCount + 1}, 'Engineer', ' Engineer')) AND (t."assignedToId" IS NULL OR t."assignedToId" = $${paramCount})))`;
                params.push(req.user.id);
                paramCount++;
                params.push(req.user.role);
                paramCount++;
            } else {
                // Employees see only tasks assigned to their role AND (specifically to them OR generally to the role)
                query += ` AND (t."assignedToRole"::text = $${paramCount} OR (t."assignedToRole"::text = REPLACE($${paramCount}, 'PlantManager', 'Plant Manager'))) AND (t."assignedToId" IS NULL OR t."assignedToId" = $${paramCount + 1})`;
                params.push(req.user.role);
                paramCount++;
                params.push(req.user.id);
                paramCount++;
            }
        }

        // Filter by status
        if (status) {
            query += ` AND t.status = $${paramCount}`;
            params.push(status);
            paramCount++;
        }

        // Filter by priority
        if (priority) {
            query += ` AND t.priority = $${paramCount}`;
            params.push(priority);
            paramCount++;
        }

        // Filter by assigned user
        if (assignedTo) {
            query += ` AND t."assignedToId" = $${paramCount}`;
            params.push(assignedTo);
            paramCount++;
        }

        // Search
        if (search) {
            query += ` AND (t.title ILIKE $${paramCount} OR t.description ILIKE $${paramCount})`;
            params.push(`%${search}%`);
            paramCount++;
        }

        query += ' ORDER BY t."dueDate" ASC, t."createdAt" DESC';

        const result = await pool.query(query, params);

        if (result.rows.length > 0) {
            console.log('GetAllTasks first row checklist items:', result.rows[0].checklist_items ? 'Found' : 'Missing');
        }

        res.json({
            success: true,
            data: {
                tasks: result.rows
            }
        });
    } catch (error) {
        console.error('Get all tasks error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching tasks: ' + error.message
        });
    }
};

// Get single task
exports.getTask = async (req, res) => {
    try {
        const { id } = req.params;

        // 1. Fetch task details
        const taskResult = await pool.query(`
            SELECT 
                t.*,
                u1.name as "assignedTo",
                u1.role as "assignedToUserRole",
                u2.name as "createdBy",
                u2.role as "createdByRole",
                ct.name as checklist_name
            FROM tasks t
            LEFT JOIN users u1 ON t."assignedToId" = u1.id
            LEFT JOIN users u2 ON t."createdById" = u2.id
            LEFT JOIN checklist_templates ct ON t."checklistId" = ct.id
            WHERE t.id = $1
        `, [id]);

        if (taskResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const task = taskResult.rows[0];

        // Check permissions
        // Allow if: Admin, PlantManager, task creator, task submitter, or task is assigned to user's role (and optionally to them specifically)
        const isAdmin = req.user.role === 'Admin' || req.user.role === 'PlantManager' || req.user.role === 'Plant Manager';
        const isCreator = getRowValue(task, 'createdById', 'created_by_id') === req.user.id;
        const isSubmitter = getRowValue(task, 'submittedById', 'submitted_by_id') === req.user.id;
        const isAssignedToRole = task.assignedToRole === req.user.role;
        const isAssignedToUser = !task.assignedToId || task.assignedToId === req.user.id;

        if (!isAdmin && !isCreator && !isSubmitter && !(isAssignedToRole && isAssignedToUser)) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to view this task'
            });
        }

        // 2. Fetch checklist items if checklistId exists
        let checklistItems = [];
        if (task.checklistId) {
            try {
                // Try fetching with new columns (assignments and expense description)
                const itemsResult = await pool.query(`
                    SELECT 
                        ci.id,
                        ci.text,
                        ci."isRequired",
                        COALESCE(tcp.completed, false) as completed,
                        u3.name as "completedBy",
                        tcp."completedAt",
                        tcp."expenseAmount",
                        tcp."expenseDescription",
                        (
                            SELECT json_agg(json_build_object('id', u.id, 'name', u.name))
                            FROM checklist_employee_assignments cea
                            JOIN users u ON cea."userId" = u.id
                            WHERE cea."taskChecklistProgressId" = tcp.id
                        ) as "assignedEmployees"
                    FROM checklist_items ci
                    LEFT JOIN task_checklist_progress tcp ON tcp."taskId" = $1 AND ci.id = tcp."checklistItemId"
                    LEFT JOIN users u3 ON tcp."completedById" = u3.id
                    WHERE ci."checklistId" = $2
                    ORDER BY ci."displayOrder"
                `, [id, task.checklistId]);
                checklistItems = itemsResult.rows;
            } catch (err) {
                console.warn('Failed to fetch checklist with new fields, falling back to basic query:', err.message);
                // Fallback to legacy query
                const itemsResult = await pool.query(`
                    SELECT 
                        ci.id,
                        ci.text,
                        ci."isRequired",
                        COALESCE(tcp.completed, false) as completed,
                        u3.name as "completedBy",
                        tcp."completedAt",
                        tcp."expenseAmount"
                    FROM checklist_items ci
                    LEFT JOIN task_checklist_progress tcp ON tcp."taskId" = $1 AND ci.id = tcp."checklistItemId"
                    LEFT JOIN users u3 ON tcp."completedById" = u3.id
                    WHERE ci."checklistId" = $2
                    ORDER BY ci."displayOrder"
                `, [id, task.checklistId]);
                checklistItems = itemsResult.rows;
            }
        }

        // 3. Fetch attachments
        const attachmentsResult = await pool.query(`
            SELECT * FROM task_attachments WHERE "taskId" = $1 ORDER BY "uploadedAt" DESC
        `, [id]);

        // 4. Attach items to task
        task.checklist_items = checklistItems;
        task.attachments = attachmentsResult.rows;

        res.json({
            success: true,
            data: {
                task
            }
        });
    } catch (error) {
        console.error('Get task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching task: ' + error.message
        });
    }
};

// Upload attachment
exports.uploadAttachment = async (req, res) => {
    try {
        const { id } = req.params;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded. Please select a file.'
            });
        }

        // Check if task exists
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const attachmentId = crypto.randomUUID();

        const result = await pool.query(`
            INSERT INTO task_attachments (
                id, "taskId", "fileName", "filePath", "fileSize", "uploadedById", "uploadedAt"
            ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
            RETURNING *
        `, [
            attachmentId,
            id,
            req.file.originalname,
            'tasks/' + req.file.filename, // Store relative path
            req.file.size,
            req.user.id
        ]);

        res.status(201).json({
            success: true,
            message: 'File uploaded successfully',
            data: {
                attachment: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Upload attachment error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while uploading file: ' + error.message
        });
    }
};

// Delete attachment
exports.deleteAttachment = async (req, res) => {
    try {
        const { id, attachmentId } = req.params;
        const fs = require('fs');
        const path = require('path');

        // Check if task exists
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        // Check if attachment exists
        const attachmentCheck = await pool.query('SELECT * FROM task_attachments WHERE id = $1 AND "taskId" = $2', [attachmentId, id]);
        if (attachmentCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Attachment not found'
            });
        }

        const attachment = attachmentCheck.rows[0];

        // Delete file from disk
        const filePath = path.join(__dirname, '../../uploads', attachment.filePath);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        // Delete from database
        await pool.query('DELETE FROM task_attachments WHERE id = $1', [attachmentId]);

        res.json({
            success: true,
            message: 'Attachment deleted successfully'
        });
    } catch (error) {
        console.error('Delete attachment error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while deleting attachment'
        });
    }
};

// Create task
exports.createTask = async (req, res) => {
    const client = await pool.connect();
    try {
        const {
            title,
            description,
            type,
            priority,
            assignedTo,
            assignedToId: bodyAssignedToId,
            assignedToRole,
            dueDate,
            recurrence,
            checklistId
        } = req.body;

        // Validate required fields
        if (!title || !type || !priority || !assignedToRole || !dueDate) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }

        // Map frontend enum values to backend enum values
        const mappedType = type === 'One-Time' ? 'OneTime' : type;
        const mappedPriority = priority;

        const id = generateUUID();
        // Handle empty string for checklistId
        const validChecklistId = (checklistId && checklistId.trim() !== '') ? checklistId : null;

        // Handle assignedToId - try explicit ID first, then fallback to assignedTo if it's a UUID
        let assignedToId = null;
        if (bodyAssignedToId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bodyAssignedToId)) {
            assignedToId = bodyAssignedToId;
        } else if (assignedTo && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assignedTo)) {
            assignedToId = assignedTo;
        }

        await client.query('BEGIN');

        const result = await client.query(`
      INSERT INTO tasks (
        id, title, description, type, priority, "assignedToId", "assignedToRole",
        "dueDate", recurrence, "checklistId", "createdById", "createdAt", "updatedAt"
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW(), NOW())
      RETURNING *
    `, [
            id, title, description, mappedType, priority, assignedToId, assignedToRole,
            dueDate, recurrence, validChecklistId, req.user.id
        ]);

        if (assignedToId) {
            await createNotification(client, 'TaskAssigned', 'New Task Assigned', `"${title}" is assigned to you.`, assignedToId, id);
        }

        await client.query('COMMIT');

        res.status(201).json({
            success: true,
            message: 'Task created successfully',
            data: {
                task: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Create task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while creating task'
        });
    } finally {
        client.release();
    }
};

// Update task
exports.updateTask = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            title,
            description,
            type,
            priority,
            status,
            assignedTo,
            assignedToId: bodyAssignedToId,
            assignedToRole,
            dueDate,
            recurrence,
            checklistId
        } = req.body;

        // Check if task exists
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);

        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const existingTask = taskCheck.rows[0];

        // Check permissions - Allow if: Admin, PlantManager, task creator, submitter, or task is assigned to user
        const isAdmin = req.user.role === 'Admin' || req.user.role === 'PlantManager' || req.user.role === 'Plant Manager';
        const isCreator = getRowValue(existingTask, 'createdById', 'created_by_id') === req.user.id;
        const isSubmitter = getRowValue(existingTask, 'submittedById', 'submitted_by_id') === req.user.id;
        const isAssignedToRole = existingTask.assignedToRole === req.user.role;
        const isAssignedToUser = !existingTask.assignedToId || existingTask.assignedToId === req.user.id;

        if (!isAdmin && !isCreator && !isSubmitter && !(isAssignedToRole && isAssignedToUser)) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to update this task'
            });
        }

        // If status is being changed to Completed, set completed_at
        let completedAt = existingTask.completedAt;
        if (status === 'Completed' && existingTask.status !== 'Completed') {
            completedAt = new Date();
        }

        const mappedType = type === 'One-Time' ? 'OneTime' : type;

        const validChecklistId = checklistId && checklistId.trim() !== '' ? checklistId : null;

        let assignedToId = null;
        if (bodyAssignedToId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bodyAssignedToId)) {
            assignedToId = bodyAssignedToId;
        } else if (assignedTo && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assignedTo)) {
            assignedToId = assignedTo;
        }

        // If user is not Admin, they can only update status
        // We keep existing values for other fields if not Admin
        const isFullEditAllowed = req.user.role === 'Admin';

        const result = await pool.query(`
      UPDATE tasks SET
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        type = COALESCE($3, type),
        priority = COALESCE($4, priority),
        status = COALESCE($5, status),
        "assignedToId" = COALESCE($6, "assignedToId"),
        "assignedToRole" = COALESCE($7, "assignedToRole"),
        "dueDate" = COALESCE($8, "dueDate"),
        recurrence = COALESCE($9, recurrence),
        "checklistId" = COALESCE($10, "checklistId"),
        "completedAt" = $11,
        "updatedAt" = NOW()
      WHERE id = $12
      RETURNING *
    `, [
            isFullEditAllowed ? title : null,
            isFullEditAllowed ? description : null,
            isFullEditAllowed ? mappedType : null,
            isFullEditAllowed ? priority : null,
            status,
            isFullEditAllowed ? assignedToId : null,
            isFullEditAllowed ? assignedToRole : null,
            isFullEditAllowed ? dueDate : null,
            isFullEditAllowed ? recurrence : null,
            isFullEditAllowed ? validChecklistId : null,
            completedAt,
            id
        ]);

        // Send notification if task is reassigned
        if (assignedToId && assignedToId !== existingTask.assignedToId) {
            await createNotification(
                pool,
                'TaskAssigned',
                'Task Re-assigned',
                `"${existingTask.title}" has been re-assigned to you.`,
                assignedToId,
                id
            );
        }

        res.json({
            success: true,
            message: 'Task updated successfully',
            data: {
                task: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Update task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating task'
        });
    }
};

// Delete task
exports.deleteTask = async (req, res) => {
    try {
        const { id } = req.params;

        // Check if task exists
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);

        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const existingTask = taskCheck.rows[0];

        // Check permissions
        // Admin can delete any task
        // Users can only delete tasks they created
        const isAdmin = req.user.role === 'Admin';
        const isCreator = existingTask.createdById === req.user.id;

        if (!isAdmin && !isCreator) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to delete this task. Only the creator or Admin can delete tasks.'
            });
        }

        await pool.query('DELETE FROM tasks WHERE id = $1', [id]);

        res.json({
            success: true,
            message: 'Task deleted successfully'
        });
    } catch (error) {
        console.error('Delete task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while deleting task'
        });
    }
};

// Update checklist item progress
exports.updateChecklistProgress = async (req, res) => {
    const client = await pool.connect();
    try {
        const { taskId, itemId } = req.params;
        const { completed, expenseAmount, expenseDescription, assignedEmployeeIds } = req.body;

        // Check if task exists and user has permission
        const taskResult = await client.query('SELECT * FROM tasks WHERE id = $1', [taskId]);

        if (taskResult.rows.length === 0) {
            client.release();
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const task = taskResult.rows[0];

        // Check permissions - Allow if: Admin, PlantManager, task creator, submitter, or task is assigned to user
        const isAdmin = req.user.role === 'Admin' || req.user.role === 'PlantManager' || req.user.role === 'Plant Manager';
        const isCreator = getRowValue(task, 'createdById', 'created_by_id') === req.user.id;
        const isSubmitter = getRowValue(task, 'submittedById', 'submitted_by_id') === req.user.id;
        const isAssignedToRole = task.assignedToRole === req.user.role;
        const isAssignedToUser = !task.assignedToId || task.assignedToId === req.user.id;

        if (!isAdmin && !isCreator && !isSubmitter && !(isAssignedToRole && isAssignedToUser)) {
            client.release();
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to update this task'
            });
        }


        await client.query('BEGIN');

        // Upsert checklist progress
        let progressResult;
        const newId = generateUUID();

        try {
            await client.query('SAVEPOINT insert_attempt');
            // Try with new columns
            progressResult = await client.query(`
                INSERT INTO task_checklist_progress (id, "taskId", "checklistItemId", completed, "completedById", "completedAt", "expenseAmount", "expenseDescription")
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                ON CONFLICT ("taskId", "checklistItemId")
                DO UPDATE SET
                    completed = $4,
                    "completedById" = $5,
                    "completedAt" = $6,
                    "expenseAmount" = $7,
                    "expenseDescription" = $8
                RETURNING id
            `, [newId, taskId, itemId, completed, completed ? req.user.id : null, completed ? new Date() : null, expenseAmount || 0, expenseDescription || null]);
            console.log('UpdateChecklist: Primary insert success.');
        } catch (err) {
            await client.query('ROLLBACK TO SAVEPOINT insert_attempt');
            console.warn('Failed to update with new columns, falling back to legacy update:', err.message);
            // Fallback to legacy insert
            try {
                console.log('UpdateChecklist: Attempting legacy insert...');
                progressResult = await client.query(`
                    INSERT INTO task_checklist_progress (id, "taskId", "checklistItemId", completed, "completedById", "completedAt", "expenseAmount")
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
                    ON CONFLICT ("taskId", "checklistItemId")
                    DO UPDATE SET
                        completed = $4,
                        "completedById" = $5,
                        "completedAt" = $6,
                        "expenseAmount" = $7
                    RETURNING id
                `, [newId, taskId, itemId, completed, completed ? req.user.id : null, completed ? new Date() : null, expenseAmount || 0]);
                console.log('UpdateChecklist: Legacy insert success.');
            } catch (legacyErr) {
                console.error('Legacy update also failed:', legacyErr);
                throw legacyErr;
            }
        }

        const progressId = progressResult.rows[0].id;

        // Update assigned employees if provided (and if table exists)
        if (assignedEmployeeIds !== undefined) {
            try {
                // First delete existing
                await client.query('DELETE FROM checklist_employee_assignments WHERE "taskChecklistProgressId" = $1', [progressId]);

                // Insert new
                if (Array.isArray(assignedEmployeeIds) && assignedEmployeeIds.length > 0) {
                    for (const userId of assignedEmployeeIds) {
                        await client.query(`
                        INSERT INTO checklist_employee_assignments (id, "taskChecklistProgressId", "userId")
                        VALUES ($1, $2, $3)
                      `, [generateUUID(), progressId, userId]);
                    }
                }
            } catch (err) {
                console.warn('Failed to update employee assignments (table assignments might be missing):', err.message);
            }
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Checklist progress updated successfully'
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Update checklist progress error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating checklist progress'
        });
    } finally {
        client.release();
    }
};

// Get task statistics
exports.getTaskStats = async (req, res) => {
    try {
        let userFilter = '';
        const params = [];

        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            if (['MechanicalEngineer', 'Mechanical Engineer', 'ProcessEngineer', 'Process Engineer', 'LabEngineer', 'Lab Engineer'].includes(req.user.role)) {
                userFilter = 'WHERE ("createdById" = $1 OR (t."assignedToRole" IN ($2, REPLACE($2, \'Engineer\', \' Engineer\')) AND ("assignedToId" IS NULL OR "assignedToId" = $1)))';
                params.push(req.user.id);
                params.push(req.user.role);
            } else {
                // Employee
                userFilter = 'WHERE (t."assignedToRole"::text = $1 OR t."assignedToRole"::text = REPLACE($1, \'PlantManager\', \'Plant Manager\')) AND ("assignedToId" IS NULL OR "assignedToId" = $2)';
                params.push(req.user.role);
                params.push(req.user.id);
            }
        }

        const result = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'Pending') as pending,
        COUNT(*) FILTER (WHERE status = 'InProgress') as "inProgress",
        COUNT(*) FILTER (WHERE status = 'Completed') as completed,
        COUNT(*) FILTER (WHERE status = 'Verified') as verified,
        COUNT(*) FILTER (WHERE status IN ('SubmittedToPlantManager', 'ApprovedByPlantManager', 'SubmittedToAdmin')) as submitted,
        COUNT(*) FILTER (WHERE status IN ('ApprovedByPlantManager', 'ApprovedByAdmin')) as approved,
        COUNT(*) FILTER (WHERE status IN ('RejectedByPlantManager', 'RejectedByAdmin')) as rejected,
        COUNT(*) FILTER (WHERE "dueDate" < CURRENT_DATE AND status NOT IN ('Completed', 'Verified', 'ApprovedByAdmin')) as overdue,
        COUNT(*) FILTER (WHERE priority = 'High') as high_priority,
        COUNT(*) FILTER (WHERE status = 'ApprovedByAdmin') as "approvedByAdmin",
        COUNT(*) FILTER (WHERE status = 'ApprovedByPlantManager') as "approvedByPlantManager",
        COUNT(*) FILTER (WHERE status = 'SubmittedToAdmin') as "submittedToAdmin",
        COUNT(*) FILTER (WHERE status = 'SubmittedToPlantManager') as "submittedToPlantManager",
        COUNT(*) as total
      FROM tasks t
      ${userFilter}
    `, params);

        res.json({
            success: true,
            data: {
                stats: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Get task stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching task statistics'
        });
    }
};

// ============================================
// Task Approval Workflow
// ============================================

// Helper function to create notification
async function createNotification(client, type, title, message, userId, taskId = null) {
    try {
        // Use a SAVEPOINT so that if the notification fails, it doesn't abort the entire task transaction
        await client.query('SAVEPOINT notification_save');
        try {
            // Try new schema (camelCase with taskId)
            await client.query(`
                INSERT INTO notifications (id, type, title, message, "userId", "taskId", "createdAt")
                VALUES ($1, $2, $3, $4, $5, $6, NOW())
            `, [generateUUID(), type, title, message, userId, taskId]);
        } catch (firstError) {
            // Fallback to old schema if the new one fails
            await client.query('ROLLBACK TO SAVEPOINT notification_save');
            await client.query('SAVEPOINT notification_save');

            // Try schema with "userId" (quoted) which is what Prisma uses
            try {
                await client.query(`
                    INSERT INTO notifications (id, type, title, message, "userId", "createdAt")
                    VALUES ($1, $2, $3, $4, $5, NOW())
                `, [generateUUID(), type, title, message, userId]);
            } catch (secondError) {
                await client.query('ROLLBACK TO SAVEPOINT notification_save');
                await client.query('SAVEPOINT notification_save');
                // Final fallback to snake_case or whatever handles it
                await client.query(`
                    INSERT INTO notifications (type, title, message, user_id)
                    VALUES ($1, $2, $3, $4)
                `, [type, title, message, userId]);
            }
        }
        await client.query('RELEASE SAVEPOINT notification_save');
    } catch (error) {
        // If everything fails, at least don't crash the main process
        try {
            await client.query('ROLLBACK TO SAVEPOINT notification_save');
        } catch (rollbackError) {
            // ignore rollback error if savepoint already lost
        }
        console.warn('Failed to create notification after fallback:', error.message);
    }
}

// Submit task for approval
exports.submitTaskForApproval = async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;

        await client.query('BEGIN');

        // Check if task exists
        const taskCheck = await client.query('SELECT * FROM tasks WHERE id = $1', [id]);

        if (taskCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const task = taskCheck.rows[0];

        // Check if user has permission to submit (Process Engineer, Mechanical Engineer, Lab Engineer)
        const canSubmit = ['ProcessEngineer', 'Process Engineer', 'MechanicalEngineer', 'Mechanical Engineer', 'LabEngineer', 'Lab Engineer'].includes(req.user.role);
        if (!canSubmit) {
            await client.query('ROLLBACK');
            return res.status(403).json({
                success: false,
                message: 'Only Process Engineers, Mechanical Engineers, and Lab Engineers can submit tasks for approval'
            });
        }

        // Check if task status is Completed
        if (task.status !== 'Completed') {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Only completed tasks can be submitted for approval'
            });
        }

        // Update task status and submission info
        const result = await client.query(`
            UPDATE tasks SET
                status = 'SubmittedToPlantManager',
                "submittedById" = $1,
                "submittedAt" = NOW(),
                "submissionCount" = COALESCE("submissionCount", 0) + 1,
                "updatedAt" = NOW()
            WHERE id = $2
            RETURNING *
        `, [req.user.id, id]);

        // Reset read status so it appears as new for everyone
        await client.query('DELETE FROM notification_read_status WHERE task_id = $1', [id]);

        // Helper to get value from task object regardless of case
        const getTaskValue = (obj, key) => {
            const lowerKey = key.toLowerCase();
            const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
            return obj[key] || obj[lowerKey] || obj[snakeKey] || null;
        };

        // Get all Plant/Project Managers to notify
        const plantManagers = await client.query(`
            SELECT id FROM users 
            WHERE (role::text ILIKE 'PlantManager' OR role::text ILIKE 'Plant Manager' OR role::text ILIKE 'ProjectManager' OR role::text ILIKE 'Project Manager') 
              AND ("isActive" IS NOT FALSE)
        `);

        // Check if this is a resubmission (it's a resubmission if it was rejected before)
        const pmRejectedAt = getTaskValue(task, 'plantManagerRejectedAt');
        const adminRejectedAt = getTaskValue(task, 'adminRejectedAt');
        const isResubmission = (pmRejectedAt !== null && pmRejectedAt !== undefined) || (adminRejectedAt !== null && adminRejectedAt !== undefined);

        // Note: We no longer create individual persistent notification records for Managers/Admins 
        // during the submission phase because notificationController.getNotifications fetches 
        // these dynamically based on task status. This prevents duplicate notifications.
        // History for engineers is still maintained via direct notifications in other steps.

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Task submitted for approval successfully',
            data: {
                task: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Submit task for approval error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while submitting task for approval: ' + error.message
        });
    } finally {
        client.release();
    }
};

// Plant Manager approve task
exports.plantManagerApproveTask = async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;

        await client.query('BEGIN');

        // Check if user is Plant Manager
        if (req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            await client.query('ROLLBACK');
            return res.status(403).json({
                success: false,
                message: 'Only Plant Managers can approve tasks'
            });
        }

        // Check if task exists
        const taskCheck = await client.query('SELECT * FROM tasks WHERE id = $1', [id]);

        if (taskCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const task = taskCheck.rows[0];

        // Check if task is in correct status
        if (task.status !== 'SubmittedToPlantManager') {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Task is not in a state that can be approved by Plant Manager'
            });
        }

        // Update task status
        const result = await client.query(`
            UPDATE tasks SET
                status = 'SubmittedToAdmin',
                "plantManagerApprovedById" = $1,
                "plantManagerApprovedAt" = NOW(),
                "updatedAt" = NOW()
            WHERE id = $2
            RETURNING *
        `, [req.user.id, id]);

        // Reset read status
        await client.query('DELETE FROM notification_read_status WHERE task_id = $1', [id]);

        // Helper to get value from task object regardless of case
        const getTaskValue = (obj, key) => {
            const lowerKey = key.toLowerCase();
            const snakeKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
            return obj[key] || obj[lowerKey] || obj[snakeKey] || null;
        };

        // Note: Admin notifications for 'SubmittedToAdmin' status are handled dynamically
        // in notificationController.getNotifications, so we don't create direct records here.

        // Notify submitter and creator
        const engineerIds = new Set();

        const submittedById = getRowValue(task, 'submittedById', 'submitted_by_id');
        const createdById = getRowValue(task, 'createdById', 'created_by_id');
        const assignedToId = getRowValue(task, 'assignedToId', 'assigned_to_id');

        if (submittedById) engineerIds.add(submittedById);
        if (createdById) engineerIds.add(createdById);
        if (assignedToId) engineerIds.add(assignedToId);

        for (const engineerId of engineerIds) {
            try {
                await createNotification(
                    client,
                    'TaskApprovedByPlantManager',
                    'Task Approved by Plant Manager',
                    `"${task.title}" is approved by Plant Manager.`,
                    engineerId,
                    id
                );
            } catch (e) { console.error(`Failed to notify engineer ${engineerId}:`, e); }
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Task approved successfully and sent to Admin',
            data: {
                task: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Plant Manager approve task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while approving task'
        });
    } finally {
        client.release();
    }
};

// Plant Manager reject task
exports.plantManagerRejectTask = async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;
        const { reason } = req.body;

        if (!reason || reason.trim() === '') {
            return res.status(400).json({
                success: false,
                message: 'Rejection reason is required'
            });
        }

        await client.query('BEGIN');

        // Check if user is Plant Manager
        if (req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            await client.query('ROLLBACK');
            return res.status(403).json({
                success: false,
                message: 'Only Plant Managers can reject tasks'
            });
        }

        // Check if task exists
        const taskCheck = await client.query('SELECT * FROM tasks WHERE id = $1', [id]);

        if (taskCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const task = taskCheck.rows[0];

        // Check if task is in correct status
        if (task.status !== 'SubmittedToPlantManager') {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Task is not in a state that can be rejected by Plant Manager'
            });
        }

        // Update task status
        const result = await client.query(`
            UPDATE tasks SET
                status = 'RejectedByPlantManager',
                "plantManagerRejectedById" = $1,
                "plantManagerRejectedAt" = NOW(),
                "plantManagerRejectionReason" = $2,
                "updatedAt" = NOW()
            WHERE id = $3
            RETURNING *
        `, [req.user.id, reason, id]);

        // Reset read status
        await client.query('DELETE FROM notification_read_status WHERE task_id = $1', [id]);

        // Helper to get value from task object regardless of case
        // (Uses the global version now)

        // Notify submitter and creator
        const usersToNotify = new Set();
        const submittedById = getTaskValue(task, 'submittedById');
        const createdById = getTaskValue(task, 'createdById');
        if (submittedById) usersToNotify.add(submittedById);
        if (createdById) usersToNotify.add(createdById);

        for (const userId of usersToNotify) {
            try {
                await createNotification(
                    client,
                    'TaskRejectedByPlantManager',
                    'Task Rejected by Plant Manager',
                    `"${task.title}" is rejected by Plant Manager.`,
                    userId,
                    id
                );
            } catch (e) { console.error(`Failed to notify user ${userId}:`, e); }
        }

        // Notify all Admins
        const admins = await client.query(`
            SELECT id FROM users 
            WHERE (role::text ILIKE 'Admin' OR role::text ILIKE 'ADMIN') 
              AND ("isActive" IS NOT FALSE)
        `);
        for (const admin of admins.rows) {
            try {
                await createNotification(
                    client,
                    'TaskRejectedByPlantManager',
                    'Task Rejected by Plant Manager',
                    `"${task.title}" is rejected by Plant Manager.`,
                    admin.id,
                    id
                );
            } catch (e) { console.error(`Failed to notify admin ${admin.id}:`, e); }
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Task rejected successfully',
            data: {
                task: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Plant Manager reject task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while rejecting task'
        });
    } finally {
        client.release();
    }
};

// Admin approve task
exports.adminApproveTask = async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;

        await client.query('BEGIN');

        // Check if user is Admin
        if (req.user.role !== 'Admin') {
            await client.query('ROLLBACK');
            return res.status(403).json({
                success: false,
                message: 'Only Admins can approve tasks'
            });
        }

        // Check if task exists
        const taskCheck = await client.query('SELECT * FROM tasks WHERE id = $1', [id]);

        if (taskCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const task = taskCheck.rows[0];

        // Check if task is in correct status
        if (task.status !== 'SubmittedToAdmin') {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Task is not in a state that can be approved by Admin'
            });
        }

        // Update task status
        const result = await client.query(`
            UPDATE tasks SET
                status = 'ApprovedByAdmin',
                "adminApprovedById" = $1,
                "adminApprovedAt" = NOW(),
                "updatedAt" = NOW()
            WHERE id = $2
            RETURNING *
        `, [req.user.id, id]);

        // Reset read status
        await client.query('DELETE FROM notification_read_status WHERE task_id = $1', [id]);

        // Collect all PM IDs to notify
        const pmIds = new Set();
        const pmApprovedById = getRowValue(task, 'plantManagerApprovedById', 'plant_manager_approved_by_id');
        if (pmApprovedById) pmIds.add(pmApprovedById);

        try {
            const pmQuery = await client.query(`
                SELECT id FROM users 
                WHERE (role::text ILIKE 'PlantManager' OR role::text ILIKE 'Plant Manager' OR role::text ILIKE 'ProjectManager' OR role::text ILIKE 'Project Manager') 
                  AND ("isActive" IS NOT FALSE)
            `);
            for (const pm of pmQuery.rows) pmIds.add(pm.id);
        } catch (e) {
            console.error('Error fetching PMs for notification:', e);
        }

        for (const pmId of pmIds) {
            try {
                await createNotification(
                    client,
                    'TaskApprovedByAdmin',
                    'Task Approved by Admin',
                    `"${task.title}" is approved by Admin.`,
                    pmId,
                    id
                );
            } catch (e) { console.error(`Failed to notify PM ${pmId}:`, e); }
        }

        // Notify submitter, creator and assigned engineer
        const engineerIds = new Set();
        const submittedById = getRowValue(task, 'submittedById', 'submitted_by_id');
        const createdById = getRowValue(task, 'createdById', 'created_by_id') || task.createdById || task.created_by_id;
        const assignedToId = getRowValue(task, 'assignedToId', 'assigned_to_id');

        if (submittedById) engineerIds.add(submittedById);
        if (createdById) engineerIds.add(createdById);
        if (assignedToId) engineerIds.add(assignedToId);

        for (const engineerId of engineerIds) {
            try {
                await createNotification(
                    client,
                    'TaskApprovedByAdmin',
                    'Task Approved by Admin',
                    `"${task.title}" is approved by Admin.`,
                    engineerId,
                    id
                );
            } catch (e) { console.error(`Failed to notify engineer ${engineerId}:`, e); }
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Task approved successfully',
            data: {
                task: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Admin approve task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while approving task'
        });
    } finally {
        client.release();
    }
};

// Admin reject task
exports.adminRejectTask = async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;
        const { reason } = req.body;

        if (!reason || reason.trim() === '') {
            return res.status(400).json({
                success: false,
                message: 'Rejection reason is required'
            });
        }

        await client.query('BEGIN');

        // Check if user is Admin
        if (req.user.role !== 'Admin') {
            await client.query('ROLLBACK');
            return res.status(403).json({
                success: false,
                message: 'Only Admins can reject tasks'
            });
        }

        // Check if task exists
        const taskCheck = await client.query('SELECT * FROM tasks WHERE id = $1', [id]);

        if (taskCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }

        const task = taskCheck.rows[0];

        // Check if task is in correct status
        if (task.status !== 'SubmittedToAdmin') {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Task is not in a state that can be rejected by Admin'
            });
        }

        // Update task status
        const result = await client.query(`
            UPDATE tasks SET
                status = 'RejectedByAdmin',
                "adminRejectedById" = $1,
                "adminRejectedAt" = NOW(),
                "adminRejectionReason" = $2,
                "updatedAt" = NOW()
            WHERE id = $3
            RETURNING *
        `, [req.user.id, reason, id]);

        // Reset read status
        await client.query('DELETE FROM notification_read_status WHERE task_id = $1', [id]);

        // Note: PM notifications for 'RejectedByAdmin' status are handled dynamically
        // in notificationController.getNotifications, so we don't create direct records here.

        // Notify submitter, creator and assigned engineer
        const engineerIds = new Set();
        const submittedById = getRowValue(task, 'submittedById', 'submitted_by_id');
        const createdById = getRowValue(task, 'createdById', 'created_by_id') || task.createdById || task.created_by_id;
        const assignedToId = getRowValue(task, 'assignedToId', 'assigned_to_id');

        if (submittedById) engineerIds.add(submittedById);
        if (createdById) engineerIds.add(createdById);
        if (assignedToId) engineerIds.add(assignedToId);

        console.log(`Sending rejection notifications to ${engineerIds.size} engineers.`);
        for (const engineerId of engineerIds) {
            try {
                await createNotification(
                    client,
                    'TaskRejectedByAdmin',
                    'Task Rejected by Admin',
                    `"${task.title}" is rejected by Admin.`,
                    engineerId,
                    id
                );
            } catch (e) { console.error(`Failed to notify engineer ${engineerId}:`, e); }
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Task rejected successfully',
            data: {
                task: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Admin reject task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while rejecting task'
        });
    } finally {
        client.release();
    }
};


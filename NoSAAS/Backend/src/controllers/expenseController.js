// Expense Controller
const { pool } = require('../config/database');
const crypto = require('crypto');

// Get all expenses
exports.getAllExpenses = async (req, res) => {
    try {
        const { status, taskId } = req.query;

        let query = `
            SELECT 
                e.*,
                u1.name as "requestedBy",
                u2.name as "approvedBy",
                t.title as "taskTitle",
                t.status as "taskStatus",
                t."createdAt" as "taskCreatedAt",
                t."dueDate" as "taskDueDate"
            FROM expenses e
            LEFT JOIN users u1 ON e."requestedById" = u1.id
            LEFT JOIN users u2 ON e."approvedById" = u2.id
            LEFT JOIN tasks t ON e."taskId" = t.id
            WHERE 1=1
        `;

        const params = [];
        let paramCount = 1;

        // Filter by status
        if (status) {
            query += ` AND e.status = $${paramCount}`;
            params.push(status);
            paramCount++;
        }

        // Filter by task
        if (taskId) {
            query += ` AND e."taskId" = $${paramCount}`;
            params.push(taskId);
            paramCount++;
        }

        // Role-based filtering
        // Admin and PlantManager see all expenses
        // Engineers see expenses they requested OR expenses from tasks they created/are assigned to
        // Employees see only expenses they requested
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            if (['ProcessEngineer', 'Process Engineer', 'MechanicalEngineer', 'Mechanical Engineer', 'LabEngineer', 'Lab Engineer'].includes(req.user.role)) {
                // Engineers can see:
                // 1. Expenses they requested
                // 2. Expenses from tasks they created
                // 3. Expenses from tasks assigned to their role (and optionally to them specifically)
                query += ` AND (
                    e."requestedById" = $${paramCount}
                    OR t."createdById" = $${paramCount}
                    OR (t."assignedToRole"::text IN ($${paramCount + 1}, REPLACE($${paramCount + 1}, 'Engineer', ' Engineer')) AND (t."assignedToId" IS NULL OR t."assignedToId" = $${paramCount}))
                )`;
                params.push(req.user.id);
                paramCount++;
                params.push(req.user.role);
                paramCount++;
            } else {
                // Employees see only expenses they requested
                query += ` AND e."requestedById" = $${paramCount}`;
                params.push(req.user.id);
                paramCount++;
            }
        }

        query += ' ORDER BY e."requestedAt" DESC';

        const result = await pool.query(query, params);

        // Fetch documents for each expense
        for (const expense of result.rows) {
            const documentsResult = await pool.query(
                'SELECT * FROM expense_documents WHERE "expenseId" = $1 ORDER BY "uploadedAt" DESC',
                [expense.id]
            );
            expense.documents = documentsResult.rows;
        }

        res.json({
            success: true,
            data: {
                expenses: result.rows
            }
        });
    } catch (error) {
        console.error('Get all expenses error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching expenses'
        });
    }
};

// Get single expense
exports.getExpense = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(`
            SELECT 
                e.*,
                u1.name as "requestedBy",
                u2.name as "approvedBy",
                t.title as "taskTitle"
            FROM expenses e
            LEFT JOIN users u1 ON e."requestedById" = u1.id
            LEFT JOIN users u2 ON e."approvedById" = u2.id
            LEFT JOIN tasks t ON e."taskId" = t.id
            WHERE e.id = $1
        `, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        const expense = result.rows[0];

        // Fetch documents
        const documentsResult = await pool.query(
            'SELECT * FROM expense_documents WHERE "expenseId" = $1 ORDER BY "uploadedAt" DESC',
            [id]
        );
        expense.documents = documentsResult.rows;

        res.json({
            success: true,
            data: {
                expense
            }
        });
    } catch (error) {
        console.error('Get expense error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching expense'
        });
    }
};

// Create expense
exports.createExpense = async (req, res) => {
    try {
        const { description, amount, taskId } = req.body;

        if (!description || !amount) {
            return res.status(400).json({
                success: false,
                message: 'Please provide description and amount'
            });
        }

        const id = crypto.randomUUID();

        const result = await pool.query(`
            INSERT INTO expenses (
                id, description, amount, "taskId", "requestedById", "requestedAt"
            ) VALUES ($1, $2, $3, $4, $5, NOW())
            RETURNING *
        `, [id, description, amount, taskId || null, req.user.id]);

        res.status(201).json({
            success: true,
            message: 'Expense created successfully',
            data: {
                expense: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Create expense error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while creating expense'
        });
    }
};

// Update expense
exports.updateExpense = async (req, res) => {
    try {
        const { id } = req.params;
        const { description, amount, taskId } = req.body;

        // Check if expense exists
        const expenseCheck = await pool.query('SELECT * FROM expenses WHERE id = $1', [id]);

        if (expenseCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        const expense = expenseCheck.rows[0];

        // Only the requester or admin can update
        if (expense.requestedById !== req.user.id && req.user.role !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to update this expense'
            });
        }

        const result = await pool.query(`
            UPDATE expenses SET
                description = COALESCE($1, description),
                amount = COALESCE($2, amount),
                "taskId" = COALESCE($3, "taskId"),
                "updatedAt" = NOW()
            WHERE id = $4
            RETURNING *
        `, [description, amount, taskId, id]);

        res.json({
            success: true,
            message: 'Expense updated successfully',
            data: {
                expense: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Update expense error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating expense'
        });
    }
};

// Delete expense
exports.deleteExpense = async (req, res) => {
    try {
        const { id } = req.params;

        // Check if expense exists
        const expenseCheck = await pool.query('SELECT * FROM expenses WHERE id = $1', [id]);

        if (expenseCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        const expense = expenseCheck.rows[0];

        // Only the requester or admin can delete
        if (expense.requestedById !== req.user.id && req.user.role !== 'Admin') {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to delete this expense'
            });
        }

        await pool.query('DELETE FROM expenses WHERE id = $1', [id]);

        res.json({
            success: true,
            message: 'Expense deleted successfully'
        });
    } catch (error) {
        console.error('Delete expense error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while deleting expense'
        });
    }
};

// Approve expense
exports.approveExpense = async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;

        // Only Admin and PlantManager can approve
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            return res.status(403).json({
                success: false,
                message: 'Only Admin and Plant Manager can approve expenses'
            });
        }

        await client.query('BEGIN');

        // Check if expense exists
        const expenseCheck = await client.query('SELECT * FROM expenses WHERE id = $1', [id]);

        if (expenseCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        const expense = expenseCheck.rows[0];

        if (expense.status !== 'Pending') {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Only pending expenses can be approved'
            });
        }

        // Update expense
        const result = await client.query(`
            UPDATE expenses SET
                status = 'Approved',
                "approvedById" = $1,
                "approvedAt" = NOW(),
                "updatedAt" = NOW()
            WHERE id = $2
            RETURNING *
        `, [req.user.id, id]);

        // Create notification for requester
        if (expense.requestedById) {
            try {
                await client.query(`
                    INSERT INTO notifications (id, type, title, message, "userId", "taskId", "createdAt")
                    VALUES ($1, 'ExpenseApproved', 'Expense Approved', $2, $3, $4, NOW())
                `, [
                    crypto.randomUUID(),
                    `Your expense request for ₹${expense.amount} has been approved`,
                    expense.requestedById,
                    expense.taskId
                ]);
            } catch (notifyError) {
                console.error('Failed to create expense approval notification:', notifyError.message);
            }
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Expense approved successfully',
            data: {
                expense: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Approve expense error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while approving expense'
        });
    } finally {
        client.release();
    }
};

// Reject expense
exports.rejectExpense = async (req, res) => {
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

        // Only Admin and PlantManager can reject
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            return res.status(403).json({
                success: false,
                message: 'Only Admin and Plant Manager can reject expenses'
            });
        }

        await client.query('BEGIN');

        // Check if expense exists
        const expenseCheck = await client.query('SELECT * FROM expenses WHERE id = $1', [id]);

        if (expenseCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        const expense = expenseCheck.rows[0];

        if (expense.status !== 'Pending') {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Only pending expenses can be rejected'
            });
        }

        // Update expense
        const result = await client.query(`
            UPDATE expenses SET
                status = 'Rejected',
                "approvedById" = $1,
                "approvedAt" = NOW(),
                "rejectionReason" = $2,
                "updatedAt" = NOW()
            WHERE id = $3
            RETURNING *
        `, [req.user.id, reason, id]);

        // Create notification for requester
        if (expense.requestedById) {
            try {
                await client.query(`
                    INSERT INTO notifications (id, type, title, message, "userId", "taskId", "createdAt")
                    VALUES ($1, 'ExpenseRejected', 'Expense Rejected', $2, $3, $4, NOW())
                `, [
                    crypto.randomUUID(),
                    `Your expense request for ₹${expense.amount} has been rejected. Reason: ${reason}`,
                    expense.requestedById,
                    expense.taskId
                ]);
            } catch (notifyError) {
                console.error('Failed to create expense rejection notification:', notifyError.message);
            }
        }

        await client.query('COMMIT');

        res.json({
            success: true,
            message: 'Expense rejected successfully',
            data: {
                expense: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Reject expense error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while rejecting expense'
        });
    } finally {
        client.release();
    }
};

// Upload document
exports.uploadDocument = async (req, res) => {
    try {
        const { id } = req.params;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded'
            });
        }

        // Check if expense exists
        const expenseCheck = await pool.query('SELECT * FROM expenses WHERE id = $1', [id]);
        if (expenseCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        const documentId = crypto.randomUUID();

        const result = await pool.query(`
            INSERT INTO expense_documents (
                id, "expenseId", "fileName", "filePath", "fileSize", "uploadedById", "uploadedAt"
            ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
            RETURNING *
        `, [
            documentId,
            id,
            req.file.originalname,
            'expenses/' + req.file.filename,
            req.file.size,
            req.user.id
        ]);

        res.status(201).json({
            success: true,
            message: 'Document uploaded successfully',
            data: {
                document: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Upload document error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while uploading document'
        });
    }
};

// Delete document
exports.deleteDocument = async (req, res) => {
    try {
        const { id, documentId } = req.params;
        const fs = require('fs');
        const path = require('path');

        // Check if expense exists
        const expenseCheck = await pool.query('SELECT * FROM expenses WHERE id = $1', [id]);
        if (expenseCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found'
            });
        }

        // Check if document exists
        const documentCheck = await pool.query(
            'SELECT * FROM expense_documents WHERE id = $1 AND "expenseId" = $2',
            [documentId, id]
        );

        if (documentCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Document not found'
            });
        }

        const document = documentCheck.rows[0];

        // Delete file from disk
        const filePath = path.join(__dirname, '../../uploads', document.filePath);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        // Delete from database
        await pool.query('DELETE FROM expense_documents WHERE id = $1', [documentId]);

        res.json({
            success: true,
            message: 'Document deleted successfully'
        });
    } catch (error) {
        console.error('Delete document error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while deleting document'
        });
    }
};

// Get expense statistics
exports.getExpenseStats = async (req, res) => {
    try {
        let userFilter = '';
        const params = [];
        let paramCount = 1;

        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager' && req.user.role !== 'Plant Manager') {
            if (['MechanicalEngineer', 'Mechanical Engineer', 'ProcessEngineer', 'Process Engineer', 'LabEngineer', 'Lab Engineer'].includes(req.user.role)) {
                userFilter = ` AND (
                    t."createdById" = $${paramCount}
                    OR (t."assignedToRole"::text IN ($${paramCount + 1}, REPLACE($${paramCount + 1}, 'Engineer', ' Engineer')) AND (t."assignedToId" IS NULL OR t."assignedToId" = $${paramCount}))
                )`;
                params.push(req.user.id);
                paramCount++;
                params.push(req.user.role);
                paramCount++;
            } else {
                // Employee: See expenses for tasks assigned to them
                userFilter = ` AND t."assignedToRole"::text = $${paramCount} AND (t."assignedToId" IS NULL OR t."assignedToId" = $${paramCount + 1})`;
                params.push(req.user.role);
                paramCount++;
                params.push(req.user.id);
                paramCount++;
            }
        }

        const statsQuery = `
            SELECT
                COUNT(*) FILTER (WHERE e.status = 'Pending') as pending,
                (
                    SELECT COALESCE(SUM(tcp."expenseAmount"), 0) 
                    FROM task_checklist_progress tcp 
                    JOIN tasks t ON tcp."taskId" = t.id 
                    WHERE 1=1 ${userFilter}
                ) as "totalAmount",
                (
                    SELECT COALESCE(SUM(tcp."expenseAmount"), 0) 
                    FROM task_checklist_progress tcp 
                    JOIN tasks t ON tcp."taskId" = t.id 
                    WHERE t.status = 'ApprovedByAdmin' ${userFilter}
                ) as "approvedAmount"
            FROM expenses e
            LEFT JOIN tasks t ON e."taskId" = t.id
            WHERE 1=1 ${userFilter}
        `;

        const result = await pool.query(statsQuery, params);

        res.json({
            success: true,
            data: {
                stats: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Get expense stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching expense statistics'
        });
    }
};

module.exports = exports;

const bcrypt = require('bcryptjs');
const { pool } = require('../config/database');
const crypto = require('crypto');

// Get all users
exports.getAllUsers = async (req, res) => {
    try {
        const { role, isActive, page = 1, limit = 10, search } = req.query;
        const offset = (page - 1) * limit;

        console.log('🔍 getAllUsers - Request Query:', req.query);
        console.log('🔍 Filters:', { role, isActive, page, limit, search });

        let query = 'SELECT id, name, email, role, "contactNo", "biometricId", "isActive", "createdAt" FROM users WHERE 1=1';
        let countQuery = 'SELECT COUNT(*) FROM users WHERE 1=1';
        const params = [];
        let paramCount = 1;

        if (role && role !== 'all') {
            query += ` AND role = $${paramCount}`;
            countQuery += ` AND role = $${paramCount}`;
            params.push(role);
            console.log(`📌 Adding role filter: role = '${role}'`);
            paramCount++;
        }

        if (isActive !== undefined && isActive !== 'all') {
            query += ` AND "isActive" = $${paramCount}`;
            countQuery += ` AND "isActive" = $${paramCount}`;
            params.push(isActive === 'true');
            console.log(`📌 Adding isActive filter: isActive = ${isActive === 'true'}`);
            paramCount++;
        }

        if (search) {
            query += ` AND (name ILIKE $${paramCount} OR email ILIKE $${paramCount})`;
            countQuery += ` AND (name ILIKE $${paramCount} OR email ILIKE $${paramCount})`;
            params.push(`%${search}%`);
            console.log(`📌 Adding search filter: search = '${search}'`);
            paramCount++;
        }

        query += ' ORDER BY "createdAt" DESC LIMIT $' + paramCount + ' OFFSET $' + (paramCount + 1);

        const queryParams = [...params, limit, offset];

        console.log('📝 Final Query:', query);
        console.log('📝 Query Params:', queryParams);

        const [usersResult, countResult] = await Promise.all([
            pool.query(query, queryParams),
            pool.query(countQuery, params)
        ]);

        console.log(`✅ Found ${usersResult.rows.length} users matching criteria`);
        console.log('👥 Users:', usersResult.rows.map(u => `${u.name} (${u.role}, active: ${u.isActive})`));

        const totalUsers = parseInt(countResult.rows[0].count);
        const totalPages = Math.ceil(totalUsers / limit);

        res.json({
            success: true,
            data: {
                users: usersResult.rows,
                pagination: {
                    total: totalUsers,
                    page: parseInt(page),
                    pages: totalPages,
                    limit: parseInt(limit)
                }
            }
        });
    } catch (error) {
        console.error('❌ Get all users error:', error);
        console.error('Error details:', error.message);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching users'
        });
    }
};

// Get single user
exports.getUser = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            'SELECT id, name, email, role, "contactNo", "biometricId", "isActive", "createdAt" FROM users WHERE id = $1',
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json({
            success: true,
            data: {
                user: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Get user error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching user'
        });
    }
};

const emailService = require('../services/emailService');

// Create user
exports.createUser = async (req, res) => {
    try {
        const { name, email, role, contactNo, biometricId } = req.body;

        if (!name || !email || !role) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }

        // Check if user exists
        const existingUser = await pool.query(
            'SELECT id FROM users WHERE email = $1',
            [email.toLowerCase()]
        );

        if (existingUser.rows.length > 0) {
            return res.status(400).json({
                success: false,
                message: 'User with this email already exists'
            });
        }

        // Check biometric ID uniqueness
        if (biometricId) {
            const bioCheck = await pool.query('SELECT id FROM users WHERE "biometricId" = $1', [biometricId]);
            if (bioCheck.rows.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Biometric ID is already assigned to another user'
                });
            }
        }

        // Generate temporary password
        const temporaryPassword = crypto.randomBytes(4).toString('hex'); // 8 character random hex string
        const hashedPassword = await bcrypt.hash(temporaryPassword, 10);
        const id = crypto.randomUUID();

        const result = await pool.query(`
            INSERT INTO users (id, name, email, password, role, "contactNo", "biometricId", "resetRequired", "updatedAt")
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING id, name, email, role, "contactNo", "biometricId", "isActive", "resetRequired", "createdAt"
        `, [id, name, email.toLowerCase(), hashedPassword, role, contactNo || null, biometricId || null, true, new Date()]);

        // Send welcome email
        await emailService.sendWelcomeEmail(email.toLowerCase(), name, temporaryPassword);

        res.status(201).json({
            success: true,
            message: 'User created successfully. A temporary password has been sent to their email.',
            data: {
                user: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Create user error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while creating user'
        });
    }
};

// Update user
exports.updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { name, email, role, isActive, contactNo, biometricId } = req.body;

        console.log(`📝 updateUser called for ID: ${id}`);
        console.log('📝 Request Body:', req.body);

        const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [id]);

        if (userCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Build dynamic update query
        const updates = [];
        const values = [];
        let paramCount = 1;

        if (name !== undefined) {
            updates.push(`name = $${paramCount}`);
            values.push(name);
            paramCount++;
        }

        if (email !== undefined) {
            updates.push(`email = $${paramCount}`);
            values.push(email.toLowerCase());
            paramCount++;
        }

        if (role !== undefined) {
            updates.push(`role = $${paramCount}`);
            values.push(role);
            paramCount++;
        }

        if (isActive !== undefined) {
            updates.push(`"isActive" = $${paramCount}`);
            values.push(isActive);
            paramCount++;
        }

        if (contactNo !== undefined) {
            updates.push(`"contactNo" = $${paramCount}`);
            values.push(contactNo);
            paramCount++;
        }

        if (biometricId !== undefined) {
            let bioValue = biometricId;
            // Convert empty string to null
            if (typeof bioValue === 'string' && bioValue.trim() === '') {
                bioValue = null;
            }

            // Check uniqueness if value is provided
            if (bioValue) {
                const bioCheck = await pool.query(
                    'SELECT id FROM users WHERE "biometricId" = $1 AND id != $2',
                    [bioValue, id]
                );

                if (bioCheck.rows.length > 0) {
                    return res.status(400).json({
                        success: false,
                        message: 'Biometric ID is already assigned to another user'
                    });
                }
            }

            updates.push(`"biometricId" = $${paramCount}`);
            values.push(bioValue);
            paramCount++;
        }

        // Always update updatedAt
        updates.push(`"updatedAt" = $${paramCount}`);
        values.push(new Date());
        paramCount++;

        if (updates.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No fields to update'
            });
        }

        // Add ID to values
        values.push(id);

        const query = `
            UPDATE users 
            SET ${updates.join(', ')}
            WHERE id = $${paramCount}
            RETURNING id, name, email, role, "contactNo", "biometricId", "isActive", "createdAt"
        `;

        console.log('📝 Update Query:', query);
        console.log('📝 Update Values:', values);

        const result = await pool.query(query, values);

        console.log('✅ User updated:', result.rows[0]);

        res.json({
            success: true,
            message: 'User updated successfully',
            data: {
                user: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Update user error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating user'
        });
    }
};

// Delete user
exports.deleteUser = async (req, res) => {
    try {
        const { id } = req.params;

        // Prevent deleting yourself
        if (id === req.user.id) {
            return res.status(400).json({
                success: false,
                message: 'You cannot delete your own account'
            });
        }

        const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [id]);

        if (userCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        await pool.query('DELETE FROM users WHERE id = $1', [id]);

        res.json({
            success: true,
            message: 'User deleted successfully'
        });
    } catch (error) {
        console.error('Delete user error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while deleting user'
        });
    }
};

// Reset user password
exports.resetPassword = async (req, res) => {
    try {
        const { id } = req.params;
        const { newPassword } = req.body;

        if (!newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Please provide new password'
            });
        }

        const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [id]);

        if (userCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hashedPassword, id]);

        // Delete all refresh tokens for this user
        await pool.query('DELETE FROM refresh_tokens WHERE "userId" = $1', [id]);

        res.json({
            success: true,
            message: 'Password reset successfully'
        });
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while resetting password'
        });
    }
};

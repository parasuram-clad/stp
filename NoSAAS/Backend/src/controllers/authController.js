const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const crypto = require('crypto');
const emailService = require('../services/emailService');

// Generate JWT token
const generateToken = (userId) => {
    return jwt.sign(
        { userId },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
};

// Generate refresh token
const generateRefreshToken = (userId) => {
    return jwt.sign(
        { userId },
        process.env.JWT_REFRESH_SECRET,
        { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d' }
    );
};

// Login
exports.login = async (req, res) => {
    try {
        console.log('Login attempt for email:', req.body.email);

        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and password'
            });
        }

        // Check if user exists
        console.log('Querying database for email:', email.toLowerCase());
        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email.toLowerCase()]
        );

        console.log('Query result:', result.rows.length > 0 ? 'User found' : 'User not found');

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        const user = result.rows[0];
        console.log('User found:', { id: user.id, email: user.email, role: user.role });

        // Check if user is active
        if (user.isActive === false) {
            return res.status(403).json({
                success: false,
                message: 'Your account has been deactivated. Please contact administrator.'
            });
        }

        // Verify password
        const isPasswordValid = await bcrypt.compare(password, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials'
            });
        }

        // Generate tokens
        const token = generateToken(user.id);
        const refreshToken = generateRefreshToken(user.id);

        // Store refresh token in database
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 30);

        const refreshTokenId = crypto.randomUUID();
        await pool.query(
            'INSERT INTO refresh_tokens ("id", "userId", token, "expiresAt") VALUES ($1, $2, $3, $4)',
            [refreshTokenId, user.id, refreshToken, expiresAt]
        );

        // Remove password from response
        delete user.password;

        res.json({
            success: true,
            message: user.resetRequired ? 'Password reset required' : 'Login successful',
            data: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    isActive: user.isActive,
                    resetRequired: user.resetRequired
                },
                token,
                refreshToken
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during login'
        });
    }
};

// Reset Password (when resetRequired is true)
exports.resetPasswordFirstTime = async (req, res) => {
    try {
        const { email, currentPassword, newPassword } = req.body;

        if (!email || !currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email, current (temporary) password and new password'
            });
        }

        // Get user
        const result = await pool.query(
            'SELECT * FROM users WHERE email = $1',
            [email.toLowerCase()]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const user = result.rows[0];

        // Verify current password
        const isPasswordValid = await bcrypt.compare(currentPassword, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Current password is incorrect'
            });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password and clear resetRequired flag
        await pool.query(
            'UPDATE users SET password = $1, "resetRequired" = false WHERE id = $2',
            [hashedPassword, user.id]
        );

        res.json({
            success: true,
            message: 'Password updated successfully. You can now login with your new password.'
        });
    } catch (error) {
        console.error('First time password reset error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during password reset'
        });
    }
};

// Forgot Password - Send OTP
exports.forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email'
            });
        }

        // Check if user exists
        const result = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);

        if (result.rows.length === 0) {
            // Don't reveal if user exists or not for security, but user request says "Provided email for login" 
            // Better to just say if user exists send OTP.
            return res.status(404).json({
                success: false,
                message: 'User not found with this email'
            });
        }

        const user = result.rows[0];

        // Generate 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        // Store OTP in database
        await pool.query(
            'UPDATE users SET otp = $1, "otpExpires" = $2 WHERE id = $3',
            [otp, otpExpires, user.id]
        );

        // Send OTP email
        await emailService.sendOTPEmail(email.toLowerCase(), otp);

        res.json({
            success: true,
            message: 'Password reset OTP has been sent to your email.'
        });
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during forgot password'
        });
    }
};

// Verify OTP Only
exports.verifyOTP = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email and OTP'
            });
        }

        const result = await pool.query(
            'SELECT id, otp, "otpExpires" FROM users WHERE email = $1',
            [email.toLowerCase()]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const user = result.rows[0];

        if (!user.otp || user.otp !== otp) {
            return res.status(400).json({
                success: false,
                message: 'Invalid OTP'
            });
        }

        if (new Date() > new Date(user.otpExpires)) {
            return res.status(400).json({
                success: false,
                message: 'OTP has expired'
            });
        }

        res.json({
            success: true,
            message: 'OTP verified successfully'
        });
    } catch (error) {
        console.error('Verify OTP error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during OTP verification'
        });
    }
};

// Verify OTP and Reset Password
exports.verifyOTPAndResetPassword = async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;

        if (!email || !otp || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Please provide email, OTP and new password'
            });
        }

        // Get user with OTP status
        const result = await pool.query(
            'SELECT id, otp, "otpExpires" FROM users WHERE email = $1',
            [email.toLowerCase()]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const user = result.rows[0];

        // Verify OTP
        if (!user.otp || user.otp !== otp) {
            return res.status(400).json({
                success: false,
                message: 'Invalid OTP'
            });
        }

        // Check if OTP is expired
        if (new Date() > new Date(user.otpExpires)) {
            return res.status(400).json({
                success: false,
                message: 'OTP has expired'
            });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password and clear OTP
        await pool.query(
            'UPDATE users SET password = $1, otp = NULL, "otpExpires" = NULL, "resetRequired" = false WHERE id = $2',
            [hashedPassword, user.id]
        );

        // Clear refresh tokens
        await pool.query('DELETE FROM refresh_tokens WHERE "userId" = $1', [user.id]);

        res.json({
            success: true,
            message: 'Password reset successful. You can now login with your new password.'
        });
    } catch (error) {
        console.error('Verify OTP and reset password error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during password reset'
        });
    }
};

// Register (Admin only)
exports.register = async (req, res) => {
    try {
        const { name, email, password, role } = req.body;

        // Validate input
        if (!name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }

        // Validate role
        const validRoles = ['Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'Employee'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid role specified'
            });
        }

        // Check if user already exists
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

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const id = crypto.randomUUID();
        const result = await pool.query(
            `INSERT INTO users (id, name, email, password, role, "isActive", "resetRequired", "updatedAt") 
                VALUES ($1, $2, $3, $4, $5, true, true, $6) 
                RETURNING id, name, email, role, "isActive", "resetRequired", "createdAt"`,
            [id, name, email.toLowerCase(), hashedPassword, role, new Date()]
        );

        const newUser = result.rows[0];

        res.status(201).json({
            success: true,
            message: 'User registered successfully',
            data: {
                user: {
                    id: newUser.id,
                    name: newUser.name,
                    email: newUser.email,
                    role: newUser.role,
                    isActive: newUser.isActive,
                    createdAt: newUser.createdAt
                }
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during registration'
        });
    }
};

// Public Signup
exports.signup = async (req, res) => {
    try {
        const { name, email, password } = req.body;
        // Default role for public signup
        const role = 'ProcessEngineer';

        // Validate input
        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }

        // Check if user already exists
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

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const id = crypto.randomUUID();
        const result = await pool.query(
            `INSERT INTO users (id, name, email, password, role, "isActive", "updatedAt") 
                VALUES ($1, $2, $3, $4, $5, true, $6) 
                RETURNING id, name, email, role, "isActive", "createdAt"`,
            [id, name, email.toLowerCase(), hashedPassword, role, new Date()]
        );

        const newUser = result.rows[0];

        // Generate tokens for immediate login
        const token = generateToken(newUser.id);
        const refreshToken = generateRefreshToken(newUser.id);

        // Store refresh token
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 30);

        const refreshTokenId = crypto.randomUUID();
        await pool.query(
            'INSERT INTO refresh_tokens ("id", "userId", token, "expiresAt") VALUES ($1, $2, $3, $4)',
            [refreshTokenId, newUser.id, refreshToken, expiresAt]
        );

        res.status(201).json({
            success: true,
            message: 'Signup successful',
            data: {
                user: {
                    id: newUser.id,
                    name: newUser.name,
                    email: newUser.email,
                    role: newUser.role,
                    isActive: newUser.isActive
                },
                token,
                refreshToken
            }
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during signup'
        });
    }
};

// Refresh token
exports.refreshToken = async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(400).json({
                success: false,
                message: 'Refresh token is required'
            });
        }

        // Verify refresh token
        const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

        // Check if refresh token exists in database
        const result = await pool.query(
            'SELECT * FROM refresh_tokens WHERE token = $1 AND "userId" = $2 AND "expiresAt" > NOW()',
            [refreshToken, decoded.userId]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid or expired refresh token'
            });
        }

        // Generate new access token
        const newToken = generateToken(decoded.userId);

        res.json({
            success: true,
            message: 'Token refreshed successfully',
            data: {
                token: newToken
            }
        });
    } catch (error) {
        console.error('Refresh token error:', error);
        res.status(401).json({
            success: false,
            message: 'Invalid refresh token'
        });
    }
};

// Logout
exports.logout = async (req, res) => {
    try {
        const { refreshToken } = req.body;

        if (refreshToken) {
            // Delete refresh token from database
            await pool.query(
                'DELETE FROM refresh_tokens WHERE token = $1',
                [refreshToken]
            );
        }

        res.json({
            success: true,
            message: 'Logged out successfully'
        });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during logout'
        });
    }
};

// Get current user
exports.getCurrentUser = async (req, res) => {
    try {
        res.json({
            success: true,
            data: {
                user: req.user
            }
        });
    } catch (error) {
        console.error('Get current user error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error'
        });
    }
};

// Change password
exports.changePassword = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Please provide current and new password'
            });
        }

        // Get user with password
        const result = await pool.query(
            'SELECT password FROM users WHERE id = $1',
            [req.user.id]
        );

        const user = result.rows[0];

        // Verify current password
        const isPasswordValid = await bcrypt.compare(currentPassword, user.password);

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Current password is incorrect'
            });
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Update password
        await pool.query(
            'UPDATE users SET password = $1 WHERE id = $2',
            [hashedPassword, req.user.id]
        );

        // Delete all refresh tokens for this user (force re-login on all devices)
        await pool.query(
            'DELETE FROM refresh_tokens WHERE "userId" = $1',
            [req.user.id]
        );

        res.json({
            success: true,
            message: 'Password changed successfully. Please login again.'
        });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error during password change'
        });
    }
};

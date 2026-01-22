const { pool } = require('../config/database');

// Get SCADA data points
exports.getScadaData = async (req, res) => {
    try {
        const { parameter, startDate, endDate, limit = 100 } = req.query;

        let query = 'SELECT * FROM scada_data_points WHERE 1=1';
        const params = [];
        let paramCount = 1;

        if (parameter) {
            query += ` AND parameter = $${paramCount}`;
            params.push(parameter);
            paramCount++;
        }

        if (startDate) {
            query += ` AND timestamp >= $${paramCount}`;
            params.push(startDate);
            paramCount++;
        }

        if (endDate) {
            query += ` AND timestamp <= $${paramCount}`;
            params.push(endDate);
            paramCount++;
        }

        query += ` ORDER BY timestamp DESC LIMIT $${paramCount}`;
        params.push(parseInt(limit));

        const result = await pool.query(query, params);

        res.json({
            success: true,
            data: {
                dataPoints: result.rows
            }
        });
    } catch (error) {
        console.error('Get SCADA data error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching SCADA data'
        });
    }
};

// Get latest SCADA data for all parameters
exports.getLatestScadaData = async (req, res) => {
    try {
        const result = await pool.query(`
      SELECT DISTINCT ON (parameter) 
        parameter, value, unit, timestamp
      FROM scada_data_points
      ORDER BY parameter, timestamp DESC
    `);

        res.json({
            success: true,
            data: {
                dataPoints: result.rows
            }
        });
    } catch (error) {
        console.error('Get latest SCADA data error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching latest SCADA data'
        });
    }
};

// Create SCADA data point
exports.createScadaData = async (req, res) => {
    try {
        const { parameter, value, unit, timestamp } = req.body;

        if (!parameter || !value) {
            return res.status(400).json({
                success: false,
                message: 'Please provide parameter and value'
            });
        }

        const result = await pool.query(`
      INSERT INTO scada_data_points (parameter, value, unit, timestamp)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `, [parameter, value, unit, timestamp || new Date()]);

        res.status(201).json({
            success: true,
            message: 'SCADA data point created successfully',
            data: {
                dataPoint: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Create SCADA data error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while creating SCADA data'
        });
    }
};

// Bulk create SCADA data points
exports.bulkCreateScadaData = async (req, res) => {
    try {
        const { dataPoints } = req.body;

        if (!dataPoints || !Array.isArray(dataPoints) || dataPoints.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Please provide an array of data points'
            });
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            const insertedPoints = [];
            for (const point of dataPoints) {
                const result = await client.query(`
          INSERT INTO scada_data_points (parameter, value, unit, timestamp)
          VALUES ($1, $2, $3, $4)
          RETURNING *
        `, [point.parameter, point.value, point.unit, point.timestamp || new Date()]);

                insertedPoints.push(result.rows[0]);
            }

            await client.query('COMMIT');

            res.status(201).json({
                success: true,
                message: `${insertedPoints.length} SCADA data points created successfully`,
                data: {
                    dataPoints: insertedPoints
                }
            });
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    } catch (error) {
        console.error('Bulk create SCADA data error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while creating SCADA data'
        });
    }
};

// Get SCADA integration config
exports.getScadaConfig = async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM scada_integration_config ORDER BY updated_at DESC LIMIT 1');

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'SCADA configuration not found'
            });
        }

        res.json({
            success: true,
            data: {
                config: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Get SCADA config error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching SCADA configuration'
        });
    }
};

// Update SCADA integration config
exports.updateScadaConfig = async (req, res) => {
    try {
        const { lastSync, syncFrequency, status } = req.body;

        // Get existing config or create new one
        const existingConfig = await pool.query('SELECT id FROM scada_integration_config LIMIT 1');

        let result;
        if (existingConfig.rows.length > 0) {
            result = await pool.query(`
        UPDATE scada_integration_config SET
          last_sync = COALESCE($1, last_sync),
          sync_frequency = COALESCE($2, sync_frequency),
          status = COALESCE($3, status),
          updated_at = NOW()
        WHERE id = $4
        RETURNING *
      `, [lastSync, syncFrequency, status, existingConfig.rows[0].id]);
        } else {
            result = await pool.query(`
        INSERT INTO scada_integration_config (last_sync, sync_frequency, status)
        VALUES ($1, $2, $3)
        RETURNING *
      `, [lastSync || new Date(), syncFrequency || 'Daily', status || 'Connected']);
        }

        res.json({
            success: true,
            message: 'SCADA configuration updated successfully',
            data: {
                config: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Update SCADA config error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating SCADA configuration'
        });
    }
};

// Get SCADA statistics
exports.getScadaStats = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;

        let dateFilter = '';
        const params = [];
        let paramCount = 1;

        if (startDate) {
            dateFilter = `WHERE timestamp >= $${paramCount}`;
            params.push(startDate);
            paramCount++;
        }

        if (endDate) {
            dateFilter += ` ${dateFilter ? 'AND' : 'WHERE'} timestamp <= $${paramCount}`;
            params.push(endDate);
            paramCount++;
        }

        const result = await pool.query(`
      SELECT
        COUNT(DISTINCT parameter) as total_parameters,
        COUNT(*) as total_data_points,
        MAX(timestamp) as latest_reading,
        MIN(timestamp) as earliest_reading
      FROM scada_data_points
      ${dateFilter}
    `, params);

        res.json({
            success: true,
            data: {
                stats: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Get SCADA stats error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching SCADA statistics'
        });
    }
};

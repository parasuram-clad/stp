const { pool } = require('../config/database');
const crypto = require('crypto');

// Get all checklist templates
exports.getAllChecklists = async (req, res) => {
    try {
        const { category } = req.query;

        let query = `
      SELECT 
        ct.*,
        u.name as created_by_name,
        json_agg(
          json_build_object(
            'id', ci.id,
            'text', ci.text,
            'isRequired', ci."isRequired",
            'displayOrder', ci."displayOrder"
          ) ORDER BY ci."displayOrder"
        ) FILTER (WHERE ci.id IS NOT NULL) as items
      FROM checklist_templates ct
      LEFT JOIN users u ON ct."createdById" = u.id
      LEFT JOIN checklist_items ci ON ct.id = ci."checklistId"
      WHERE 1=1
    `;

        const params = [];
        let paramCount = 1;

        if (category) {
            query += ` AND ct.category = $${paramCount}`;
            params.push(category);
            paramCount++;
        }

        query += ' GROUP BY ct.id, u.name ORDER BY ct."createdAt" DESC';

        const result = await pool.query(query, params);

        res.json({
            success: true,
            data: {
                checklists: result.rows
            }
        });
    } catch (error) {
        console.error('Get all checklists error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching checklists'
        });
    }
};

// Get single checklist
exports.getChecklist = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(`
      SELECT 
        ct.*,
        u.name as created_by_name,
        json_agg(
          json_build_object(
            'id', ci.id,
            'text', ci.text,
            'isRequired', ci."isRequired",
            'displayOrder', ci."displayOrder"
          ) ORDER BY ci."displayOrder"
        ) FILTER (WHERE ci.id IS NOT NULL) as items
      FROM checklist_templates ct
      LEFT JOIN users u ON ct."createdById" = u.id
      LEFT JOIN checklist_items ci ON ct.id = ci."checklistId"
      WHERE ct.id = $1
      GROUP BY ct.id, u.name
    `, [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Checklist not found'
            });
        }

        res.json({
            success: true,
            data: {
                checklist: result.rows[0]
            }
        });
    } catch (error) {
        console.error('Get checklist error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching checklist'
        });
    }
};

// Create checklist
exports.createChecklist = async (req, res) => {
    const client = await pool.connect();

    try {
        const { name, description, category, items } = req.body;

        console.log('Creating checklist with data:', { name, description, category, itemsCount: items?.length });

        if (!name || !items || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Please provide name and at least one checklist item'
            });
        }

        await client.query('BEGIN');

        const checklistId = crypto.randomUUID();

        // Create checklist template
        const checklistResult = await client.query(`
      INSERT INTO checklist_templates (id, name, description, category, "createdById", "updatedAt")
      VALUES ($1, $2, $3, $4, $5, NOW())
      RETURNING *
    `, [checklistId, name, description, category, req.user.id]);

        // Create checklist items
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const itemId = crypto.randomUUID();
            await client.query(`
        INSERT INTO checklist_items (id, "checklistId", text, "isRequired", "displayOrder")
        VALUES ($1, $2, $3, $4, $5)
      `, [itemId, checklistId, item.text, item.isRequired || false, i + 1]);
        }

        await client.query('COMMIT');

        // Fetch the complete checklist
        const result = await pool.query(`
      SELECT 
        ct.*,
        json_agg(
          json_build_object(
            'id', ci.id,
            'text', ci.text,
            'isRequired', ci."isRequired",
            'displayOrder', ci."displayOrder"
          ) ORDER BY ci."displayOrder"
        ) as items
      FROM checklist_templates ct
      LEFT JOIN checklist_items ci ON ct.id = ci."checklistId"
      WHERE ct.id = $1
      GROUP BY ct.id
    `, [checklistId]);

        console.log('Checklist created successfully:', checklistId);

        res.status(201).json({
            success: true,
            message: 'Checklist created successfully',
            data: {
                checklist: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Create checklist error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while creating checklist: ' + error.message
        });
    } finally {
        client.release();
    }
};

// Update checklist
exports.updateChecklist = async (req, res) => {
    const client = await pool.connect();

    try {
        const { id } = req.params;
        const { name, description, category, items } = req.body;

        const checklistCheck = await client.query('SELECT id FROM checklist_templates WHERE id = $1', [id]);

        if (checklistCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Checklist not found'
            });
        }

        await client.query('BEGIN');

        // Update checklist template
        await client.query(`
      UPDATE checklist_templates SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        "updatedAt" = NOW()
      WHERE id = $4
    `, [name, description, category, id]);

        // Update items if provided
        if (items && items.length > 0) {
            // Delete existing items
            await client.query('DELETE FROM checklist_items WHERE "checklistId" = $1', [id]);

            // Insert new items
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                const itemId = crypto.randomUUID();
                await client.query(`
          INSERT INTO checklist_items (id, "checklistId", text, "isRequired", "displayOrder")
          VALUES ($1, $2, $3, $4, $5)
        `, [itemId, id, item.text, item.isRequired || false, i + 1]);
            }
        }

        await client.query('COMMIT');

        // Fetch the updated checklist
        const result = await pool.query(`
      SELECT 
        ct.*,
        json_agg(
          json_build_object(
            'id', ci.id,
            'text', ci.text,
            'isRequired', ci."isRequired",
            'displayOrder', ci."displayOrder"
          ) ORDER BY ci."displayOrder"
        ) FILTER (WHERE ci.id IS NOT NULL) as items
      FROM checklist_templates ct
      LEFT JOIN checklist_items ci ON ct.id = ci."checklistId"
      WHERE ct.id = $1
      GROUP BY ct.id
    `, [id]);

        res.json({
            success: true,
            message: 'Checklist updated successfully',
            data: {
                checklist: result.rows[0]
            }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Update checklist error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating checklist'
        });
    } finally {
        client.release();
    }
};

// Delete checklist
exports.deleteChecklist = async (req, res) => {
    try {
        const { id } = req.params;

        const checklistCheck = await pool.query('SELECT id FROM checklist_templates WHERE id = $1', [id]);

        if (checklistCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Checklist not found'
            });
        }

        await pool.query('DELETE FROM checklist_templates WHERE id = $1', [id]);

        res.json({
            success: true,
            message: 'Checklist deleted successfully'
        });
    } catch (error) {
        console.error('Delete checklist error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while deleting checklist'
        });
    }
};

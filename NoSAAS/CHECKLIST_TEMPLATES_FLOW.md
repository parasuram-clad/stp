# Checklist Templates - Complete Code Flow Documentation

This document provides a comprehensive overview of the Checklist Templates feature, tracing the complete flow from frontend to backend for all operations.

---

## Table of Contents
1. [Architecture Overview](#architecture-overview)
2. [Database Schema](#database-schema)
3. [API Routes](#api-routes)
4. [Feature Flows](#feature-flows)
   - [Get All Checklist Templates](#1-get-all-checklist-templates)
   - [Get Single Checklist Template](#2-get-single-checklist-template)
   - [Create New Checklist Template](#3-create-new-checklist-template)
   - [Edit/Update Checklist Template](#4-editupdate-checklist-template)
   - [Delete Checklist Template](#5-delete-checklist-template)
   - [Copy/Duplicate Checklist Template](#6-copyduplicate-checklist-template)
   - [Search & Filter](#7-search--filter)
   - [Pagination](#8-pagination)

---

## Architecture Overview

### Frontend (STP)
```
STP/src/
├── components/
│   └── ChecklistManager.tsx          # Main UI component
├── services/
│   ├── api.ts                        # Axios instance & interceptors
│   └── checklistService.ts           # API service layer
```

### Backend
```
Backend/src/
├── routes/
│   └── checklistRoutes.js            # Route definitions
├── controllers/
│   └── checklistController.js        # Business logic
├── middleware/
│   └── auth.js                       # Authentication & authorization
├── database/
│   └── migrate.js                    # Database schema
```

---

## Database Schema

### Table: `checklist_templates`
```sql
CREATE TABLE IF NOT EXISTS checklist_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  description TEXT,
  category VARCHAR(100),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Table: `checklist_items`
```sql
CREATE TABLE IF NOT EXISTS checklist_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  checklist_id UUID REFERENCES checklist_templates(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  is_required BOOLEAN DEFAULT false,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Relationship:** One-to-Many (One checklist template has many checklist items)

---

## API Routes

**Base URL:** `http://localhost:5000/api`

| Method | Endpoint | Auth Required | Roles Allowed | Description |
|--------|----------|---------------|---------------|-------------|
| GET | `/checklists` | ✅ | All authenticated users | Get all checklist templates (with optional category filter) |
| GET | `/checklists/:id` | ✅ | All authenticated users | Get single checklist template by ID |
| POST | `/checklists` | ✅ | Admin, PlantManager, ProcessEngineer, MechanicalEngineer, LabEngineer | Create new checklist template |
| PUT | `/checklists/:id` | ✅ | Admin, PlantManager, ProcessEngineer, MechanicalEngineer, LabEngineer | Update existing checklist template |
| DELETE | `/checklists/:id` | ✅ | Admin, PlantManager, ProcessEngineer, MechanicalEngineer, LabEngineer | Delete checklist template |

**Route Configuration:**
```javascript
// File: Backend/src/routes/checklistRoutes.js
const express = require('express');
const router = express.Router();
const checklistController = require('../controllers/checklistController');
const { authMiddleware, authorize } = require('../middleware/auth');

router.use(authMiddleware);  // All routes require authentication

router.get('/', checklistController.getAllChecklists);
router.get('/:id', checklistController.getChecklist);
router.post('/', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.createChecklist);
router.put('/:id', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.updateChecklist);
router.delete('/:id', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.deleteChecklist);
```

---

## Feature Flows

### 1. Get All Checklist Templates

**Use Case:** Display all checklist templates on the Checklist Manager page, optionally filtered by category.

#### Frontend Flow

**File:** `STP/src/components/ChecklistManager.tsx`

```typescript
// Lines 21-31: Fetch function
const fetchChecklists = async () => {
  setIsLoading(true);
  try {
    const data = await checklistService.getAllChecklists();
    setChecklists(data);
  } catch (error) {
    console.error('Failed to fetch checklists:', error);
  } finally {
    setIsLoading(false);
  }
};

// Lines 33-35: Called on component mount
useEffect(() => {
  fetchChecklists();
}, []);
```

**File:** `STP/src/services/checklistService.ts`

```typescript
// Lines 5-13: Service method
getAllChecklists: async (category?: string) => {
  const response = await api.get('/checklists', { params: { category } });
  // Map created_by_name to createdBy for frontend compatibility
  const checklists = response.data.data.checklists.map((checklist: any) => ({
    ...checklist,
    createdBy: checklist.created_by_name || 'Unknown'
  }));
  return checklists;
}
```

**File:** `STP/src/services/api.ts`

```typescript
// Lines 5-10: Axios instance
const api = axios.create({
  baseURL: 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Lines 13-30: Request interceptor adds JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

#### Backend Flow

**File:** `Backend/src/routes/checklistRoutes.js`

```javascript
// Line 8: Route definition
router.get('/', checklistController.getAllChecklists);
```

**File:** `Backend/src/controllers/checklistController.js`

```javascript
// Lines 5-53: Controller method
exports.getAllChecklists = async (req, res) => {
  try {
    const { category } = req.query;  // Optional category filter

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

    // Apply category filter if provided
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
```

**Response Format:**
```json
{
  "success": true,
  "data": {
    "checklists": [
      {
        "id": "uuid",
        "name": "Daily pH Monitoring",
        "description": "Check pH levels",
        "category": "Water Quality",
        "createdById": "user-uuid",
        "created_by_name": "John Doe",
        "createdAt": "2025-12-17T10:00:00Z",
        "updatedAt": "2025-12-17T10:00:00Z",
        "items": [
          {
            "id": "item-uuid",
            "text": "Check pH meter calibration",
            "isRequired": true,
            "displayOrder": 1
          }
        ]
      }
    ]
  }
}
```

---

### 2. Get Single Checklist Template

**Use Case:** View details of a specific checklist template.

#### Frontend Flow

**File:** `STP/src/components/ChecklistManager.tsx`

```typescript
// Lines 292-301: View checklist modal
{viewChecklist && (
  <ChecklistDetailsModal
    checklist={viewChecklist}
    onClose={() => setViewChecklist(null)}
    onEdit={(checklist) => {
      setViewChecklist(null);
      setSelectedChecklist(checklist);
    }}
  />
)}

// Lines 503-617: ChecklistDetailsModal component displays full details
```

**File:** `STP/src/services/checklistService.ts`

```typescript
// Lines 15-23: Service method
getChecklist: async (id: string) => {
  const response = await api.get(`/checklists/${id}`);
  const checklist = response.data.data.checklist;
  // Map created_by_name to createdBy for frontend compatibility
  return {
    ...checklist,
    createdBy: checklist.created_by_name || 'Unknown'
  };
}
```

#### Backend Flow

**File:** `Backend/src/routes/checklistRoutes.js`

```javascript
// Line 9: Route definition
router.get('/:id', checklistController.getChecklist);
```

**File:** `Backend/src/controllers/checklistController.js`

```javascript
// Lines 56-99: Controller method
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
```

---

### 3. Create New Checklist Template

**Use Case:** Create a new checklist template with multiple items.

#### Frontend Flow

**File:** `STP/src/components/ChecklistManager.tsx`

```typescript
// Lines 105-111: Create button
<button
  onClick={() => setShowCreateForm(true)}
  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
>
  <Plus className="w-4 h-4" />
  Create Template
</button>

// Lines 37-48: Create handler
const handleCreateChecklist = async (newChecklist: any) => {
  try {
    console.log('Creating checklist:', newChecklist);
    await checklistService.createChecklist(newChecklist);
    fetchChecklists();  // Refresh list
    setShowCreateForm(false);
  } catch (error: any) {
    console.error('Failed to create checklist:', error);
    const errorMessage = error.response?.data?.message || 'Failed to create checklist. Please try again.';
    alert(errorMessage);
  }
};

// Lines 314-494: ChecklistForm component
// Lines 344-367: Form submission
const handleSubmit = (e: React.FormEvent) => {
  e.preventDefault();

  // Filter out empty items
  const validItems = items.filter(item => item.text.trim() !== '');

  if (validItems.length === 0) {
    alert('Please add at least one checklist item.');
    return;
  }

  const newChecklist = {
    id: checklist?.id, // Include ID if editing
    ...formData,
    items: validItems.map(item => ({
      text: item.text,
      isRequired: item.required
    })),
    createdBy: checklist?.createdBy || currentUser.name
  };

  console.log('Submitting checklist:', newChecklist);
  onSave(newChecklist);
};
```

**File:** `STP/src/services/checklistService.ts`

```typescript
// Lines 25-28: Service method
createChecklist: async (checklistData: Partial<ChecklistTemplate>) => {
  const response = await api.post('/checklists', checklistData);
  return response.data.data.checklist;
}
```

#### Backend Flow

**File:** `Backend/src/routes/checklistRoutes.js`

```javascript
// Line 10: Route definition with authorization
router.post('/', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.createChecklist);
```

**File:** `Backend/src/controllers/checklistController.js`

```javascript
// Lines 102-177: Controller method
exports.createChecklist = async (req, res) => {
  const client = await pool.connect();

  try {
    const { name, description, category, items } = req.body;

    console.log('Creating checklist with data:', { name, description, category, itemsCount: items?.length });

    // Validation
    if (!name || !items || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name and at least one checklist item'
      });
    }

    await client.query('BEGIN');  // Start transaction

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

    await client.query('COMMIT');  // Commit transaction

    // Fetch the complete checklist with items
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
    await client.query('ROLLBACK');  // Rollback on error
    console.error('Create checklist error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating checklist: ' + error.message
    });
  } finally {
    client.release();
  }
};
```

**Request Payload:**
```json
{
  "name": "Daily pH Monitoring",
  "description": "Check pH levels",
  "category": "Water Quality",
  "items": [
    {
      "text": "Check pH meter calibration",
      "isRequired": true
    },
    {
      "text": "Record pH readings",
      "isRequired": true
    }
  ]
}
```

---

### 4. Edit/Update Checklist Template

**Use Case:** Modify an existing checklist template's name, description, category, or items.

#### Frontend Flow

**File:** `STP/src/components/ChecklistManager.tsx`

```typescript
// Lines 185-191: Edit button in checklist card
<button
  onClick={() => setSelectedChecklist(checklist)}
  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-sm"
>
  <Edit2 className="w-4 h-4" />
  Edit
</button>

// Lines 50-58: Update handler
const handleUpdateChecklist = async (updatedChecklist: ChecklistTemplate) => {
  try {
    await checklistService.updateChecklist(updatedChecklist.id, updatedChecklist);
    fetchChecklists();  // Refresh list
    setSelectedChecklist(null);
  } catch (error) {
    console.error('Failed to update checklist:', error);
  }
};

// Lines 279-289: Form modal (reused for create/edit)
{(showCreateForm || selectedChecklist) && (
  <ChecklistForm
    checklist={selectedChecklist || undefined}
    onClose={() => {
      setShowCreateForm(false);
      setSelectedChecklist(null);
    }}
    onSave={selectedChecklist ? handleUpdateChecklist : handleCreateChecklist}
    currentUser={currentUser}
  />
)}
```

**File:** `STP/src/services/checklistService.ts`

```typescript
// Lines 30-33: Service method
updateChecklist: async (id: string, checklistData: Partial<ChecklistTemplate>) => {
  const response = await api.put(`/checklists/${id}`, checklistData);
  return response.data.data.checklist;
}
```

#### Backend Flow

**File:** `Backend/src/routes/checklistRoutes.js`

```javascript
// Line 11: Route definition with authorization
router.put('/:id', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.updateChecklist);
```

**File:** `Backend/src/controllers/checklistController.js`

```javascript
// Lines 180-261: Controller method
exports.updateChecklist = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const { name, description, category, items } = req.body;

    // Check if checklist exists
    const checklistCheck = await client.query('SELECT id FROM checklist_templates WHERE id = $1', [id]);

    if (checklistCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Checklist not found'
      });
    }

    await client.query('BEGIN');  // Start transaction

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

    await client.query('COMMIT');  // Commit transaction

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
    await client.query('ROLLBACK');  // Rollback on error
    console.error('Update checklist error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating checklist'
    });
  } finally {
    client.release();
  }
};
```

**Note:** The update operation uses a **replace strategy** for items - it deletes all existing items and inserts the new ones. This ensures the display order is maintained correctly.

---

### 5. Delete Checklist Template

**Use Case:** Remove a checklist template and all its associated items.

#### Frontend Flow

**File:** `STP/src/components/ChecklistManager.tsx`

```typescript
// Lines 198-203: Delete button in checklist card
<button
  onClick={() => handleDeleteChecklist(checklist.id)}
  className="flex items-center justify-center gap-2 px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-sm"
>
  <Trash2 className="w-4 h-4" />
</button>

// Lines 60-69: Delete handler with confirmation
const handleDeleteChecklist = async (id: string) => {
  if (confirm('Are you sure you want to delete this checklist template?')) {
    try {
      await checklistService.deleteChecklist(id);
      fetchChecklists();  // Refresh list
    } catch (error) {
      console.error('Failed to delete checklist:', error);
    }
  }
};
```

**File:** `STP/src/services/checklistService.ts`

```typescript
// Lines 35-38: Service method
deleteChecklist: async (id: string) => {
  const response = await api.delete(`/checklists/${id}`);
  return response.data;
}
```

#### Backend Flow

**File:** `Backend/src/routes/checklistRoutes.js`

```javascript
// Line 12: Route definition with authorization
router.delete('/:id', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.deleteChecklist);
```

**File:** `Backend/src/controllers/checklistController.js`

```javascript
// Lines 264-290: Controller method
exports.deleteChecklist = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if checklist exists
    const checklistCheck = await pool.query('SELECT id FROM checklist_templates WHERE id = $1', [id]);

    if (checklistCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Checklist not found'
      });
    }

    // Delete checklist (items are cascade deleted)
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
```

**Note:** Due to the `ON DELETE CASCADE` constraint on `checklist_items`, all associated items are automatically deleted when the template is deleted.

---

### 6. Copy/Duplicate Checklist Template

**Use Case:** Create a copy of an existing checklist template with all its items.

#### Frontend Flow

**File:** `STP/src/components/ChecklistManager.tsx`

```typescript
// Lines 192-197: Copy button in checklist card
<button
  onClick={() => handleDuplicateChecklist(checklist)}
  className="flex items-center justify-center gap-2 px-3 py-2 bg-gray-50 text-gray-600 rounded-lg hover:bg-gray-100 transition-colors text-sm"
>
  <Copy className="w-4 h-4" />
</button>

// Lines 71-85: Duplicate handler
const handleDuplicateChecklist = async (checklist: ChecklistTemplate) => {
  const duplicated = {
    name: `${checklist.name} (Copy)`,  // Append "(Copy)" to name
    description: checklist.description,
    category: checklist.category,
    items: checklist.items,
    createdBy: currentUser.name
  };
  try {
    await checklistService.createChecklist(duplicated);
    fetchChecklists();  // Refresh list
  } catch (error) {
    console.error('Failed to duplicate checklist:', error);
  }
};
```

**Note:** Duplication is implemented as a **create operation** with modified data. It reuses the `createChecklist` service method and backend endpoint.

---

### 7. Search & Filter

**Use Case:** Search checklist templates by name or category.

#### Frontend Flow

**File:** `STP/src/components/ChecklistManager.tsx`

```typescript
// Line 16: Search state
const [searchTerm, setSearchTerm] = useState('');

// Lines 116-122: Search input
<input
  type="text"
  placeholder="Search templates..."
  value={searchTerm}
  onChange={(e) => setSearchTerm(e.target.value)}
  className="w-full max-w-md text-white px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
/>

// Lines 87-90: Filter logic
const filteredChecklists = checklists.filter(c =>
  c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
  c.category.toLowerCase().includes(searchTerm.toLowerCase())
);

// Lines 93-95: Reset to page 1 when search changes
useEffect(() => {
  setCurrentPage(1);
}, [searchTerm]);
```

**Note:** Filtering is done **client-side** after fetching all checklists. For large datasets, consider implementing server-side search.

**Backend Support for Category Filter:**

The `getAllChecklists` endpoint supports an optional `category` query parameter:

```javascript
// Backend/src/controllers/checklistController.js (Lines 30-34)
if (category) {
  query += ` AND ct.category = $${paramCount}`;
  params.push(category);
  paramCount++;
}
```

**Usage:**
```typescript
// To filter by category on the backend
await checklistService.getAllChecklists('Water Quality');
```

---

### 8. Pagination

**Use Case:** Display checklists in pages to improve performance and UX.

#### Frontend Flow

**File:** `STP/src/components/ChecklistManager.tsx`

```typescript
// Lines 18-19: Pagination state
const [currentPage, setCurrentPage] = useState(1);
const [itemsPerPage, setItemsPerPage] = useState(9);

// Lines 123-138: Items per page selector
<div className="flex items-center text-sm text-gray-400">
  <span className="mr-2">Rows per page:</span>
  <select
    value={itemsPerPage}
    onChange={(e) => {
      setItemsPerPage(Number(e.target.value));
      setCurrentPage(1);  // Reset to page 1
    }}
    className="border border-gray-300 rounded px-2 py-1 focus:ring-blue-500 focus:border-blue-500 bg-[#1e293b] text-white"
  >
    <option value={9}>9</option>
    <option value={18}>18</option>
    <option value={27}>27</option>
    <option value={45}>45</option>
  </select>
</div>

// Lines 150-154: Pagination calculation
const totalPages = Math.ceil(filteredChecklists.length / itemsPerPage);
const startIndex = (currentPage - 1) * itemsPerPage;
const endIndex = startIndex + itemsPerPage;
const paginatedChecklists = filteredChecklists.slice(startIndex, endIndex);

// Lines 158-206: Render paginated checklists
{paginatedChecklists.map(checklist => (
  // ... checklist card
))}

// Lines 228-276: Pagination controls
{!isLoading && filteredChecklists.length > 0 && (() => {
  const totalPages = Math.ceil(filteredChecklists.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, filteredChecklists.length);

  return totalPages > 1 ? (
    <div className="flex items-center justify-between mt-6 bg-white rounded-lg border border-gray-200 p-4">
      <div className="text-sm text-gray-600">
        Showing {startIndex + 1} to {endIndex} of {filteredChecklists.length} templates
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
          disabled={currentPage === 1}
          className={/* ... */}
        >
          Previous
        </button>
        <div className="flex items-center gap-1">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
            <button
              key={page}
              onClick={() => setCurrentPage(page)}
              className={currentPage === page ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-50 border border-gray-300'}
            >
              {page}
            </button>
          ))}
        </div>
        <button
          onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
          disabled={currentPage === totalPages}
          className={/* ... */}
        >
          Next
        </button>
      </div>
    </div>
  ) : null;
})()}
```

**Note:** Pagination is implemented **client-side**. All checklists are fetched at once, then sliced for display. For large datasets, consider implementing server-side pagination with `LIMIT` and `OFFSET` in SQL.

---

## Authentication & Authorization Flow

### JWT Token Flow

1. **Login:** User logs in, receives JWT token and refresh token
2. **Storage:** Tokens stored in `localStorage`
3. **Request Interceptor:** Every API request includes JWT in `Authorization` header
4. **Token Validation:** Backend middleware validates token
5. **Token Refresh:** If token expires (401), automatically refresh using refresh token
6. **Logout:** If refresh fails, clear tokens and redirect to login

**File:** `STP/src/services/api.ts`

```typescript
// Lines 13-30: Request interceptor
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Lines 33-74: Response interceptor for token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401 && !originalRequest._retry) {
      // Try to refresh token
      const refreshToken = localStorage.getItem('refreshToken');
      const response = await axios.post(`${API_URL}/auth/refresh-token`, { refreshToken });
      const { token } = response.data.data;
      localStorage.setItem('token', token);
      // Retry original request
      return api(originalRequest);
    }
    return Promise.reject(error);
  }
);
```

### Role-Based Authorization

**File:** `Backend/src/routes/checklistRoutes.js`

```javascript
// Line 6: All routes require authentication
router.use(authMiddleware);

// Lines 10-12: Create, Update, Delete require specific roles
router.post('/', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.createChecklist);
router.put('/:id', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.updateChecklist);
router.delete('/:id', authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), checklistController.deleteChecklist);
```

**Roles Allowed:**
- **Read (GET):** All authenticated users
- **Create/Update/Delete:** Admin, Plant Manager, Process Engineer, Mechanical Engineer, Lab Engineer

---

## Error Handling

### Frontend Error Handling

```typescript
// Example from ChecklistManager.tsx
try {
  await checklistService.createChecklist(newChecklist);
  fetchChecklists();
  setShowCreateForm(false);
} catch (error: any) {
  console.error('Failed to create checklist:', error);
  const errorMessage = error.response?.data?.message || 'Failed to create checklist. Please try again.';
  alert(errorMessage);  // Display user-friendly error
}
```

### Backend Error Handling

```javascript
// Example from checklistController.js
try {
  // ... operation
} catch (error) {
  await client.query('ROLLBACK');  // Rollback transaction on error
  console.error('Create checklist error:', error);
  res.status(500).json({
    success: false,
    message: 'Server error while creating checklist: ' + error.message
  });
}
```

**Common HTTP Status Codes:**
- `200 OK` - Successful GET, PUT, DELETE
- `201 Created` - Successful POST
- `400 Bad Request` - Validation error
- `401 Unauthorized` - Missing or invalid token
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `500 Internal Server Error` - Server error

---

## Transaction Management

All create and update operations use **database transactions** to ensure data consistency:

```javascript
const client = await pool.connect();
try {
  await client.query('BEGIN');
  
  // Multiple database operations
  await client.query('INSERT INTO checklist_templates ...');
  await client.query('INSERT INTO checklist_items ...');
  
  await client.query('COMMIT');
} catch (error) {
  await client.query('ROLLBACK');  // Undo all changes on error
  throw error;
} finally {
  client.release();  // Return connection to pool
}
```

This ensures that if any operation fails, all changes are rolled back, preventing partial data corruption.

---

## Data Flow Summary

```
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND (STP)                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ChecklistManager.tsx (UI Component)                            │
│         │                                                       │
│         ├─ User interactions (click, type, submit)             │
│         │                                                       │
│         ▼                                                       │
│  checklistService.ts (API Service Layer)                        │
│         │                                                       │
│         ├─ Transforms data for backend                         │
│         │                                                       │
│         ▼                                                       │
│  api.ts (Axios Instance)                                        │
│         │                                                       │
│         ├─ Adds JWT token to headers                           │
│         ├─ Handles token refresh                               │
│         │                                                       │
└─────────┼───────────────────────────────────────────────────────┘
          │
          │ HTTP Request (JSON)
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│                        BACKEND (Node.js)                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  checklistRoutes.js (Route Definitions)                         │
│         │                                                       │
│         ├─ authMiddleware (validates JWT)                      │
│         ├─ authorize (checks user role)                        │
│         │                                                       │
│         ▼                                                       │
│  checklistController.js (Business Logic)                        │
│         │                                                       │
│         ├─ Validates request data                              │
│         ├─ Builds SQL queries                                  │
│         ├─ Manages transactions                                │
│         │                                                       │
│         ▼                                                       │
│  PostgreSQL Database                                            │
│         │                                                       │
│         ├─ checklist_templates table                           │
│         ├─ checklist_items table                               │
│         ├─ users table (for created_by)                        │
│         │                                                       │
│         ▼                                                       │
│  Response (JSON)                                                │
│         │                                                       │
└─────────┼───────────────────────────────────────────────────────┘
          │
          │ HTTP Response (JSON)
          │
          ▼
┌─────────────────────────────────────────────────────────────────┐
│                         FRONTEND (STP)                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  checklistService.ts                                            │
│         │                                                       │
│         ├─ Transforms backend data for frontend                │
│         │                                                       │
│         ▼                                                       │
│  ChecklistManager.tsx                                           │
│         │                                                       │
│         ├─ Updates component state                             │
│         ├─ Re-renders UI                                       │
│         │                                                       │
└─────────────────────────────────────────────────────────────────┘
```

---

## Key Files Reference

### Frontend Files

| File | Path | Purpose |
|------|------|---------|
| ChecklistManager.tsx | `STP/src/components/ChecklistManager.tsx` | Main UI component with all user interactions |
| checklistService.ts | `STP/src/services/checklistService.ts` | API service layer for checklist operations |
| api.ts | `STP/src/services/api.ts` | Axios instance with interceptors |

### Backend Files

| File | Path | Purpose |
|------|------|---------|
| checklistRoutes.js | `Backend/src/routes/checklistRoutes.js` | Route definitions and middleware |
| checklistController.js | `Backend/src/controllers/checklistController.js` | Business logic and database operations |
| migrate.js | `Backend/src/database/migrate.js` | Database schema definitions |
| auth.js | `Backend/src/middleware/auth.js` | Authentication and authorization middleware |

---

## Additional Notes

### Categories Available
- General
- Water Quality
- Mechanical
- Electrical
- Laboratory
- Safety

### Checklist Item Properties
- `text` - Item description
- `isRequired` - Whether the item must be completed
- `displayOrder` - Order in which items appear

### Database Constraints
- Checklist items are **cascade deleted** when template is deleted
- `created_by` uses **SET NULL** on user deletion
- All IDs are UUIDs generated by PostgreSQL

### Performance Considerations
- All checklists are fetched at once (consider pagination for large datasets)
- Search and filtering are client-side (consider server-side for better performance)
- Database uses indexes on frequently queried columns
- Transactions ensure data consistency

---

## Conclusion

This document provides a complete end-to-end flow of the Checklist Templates feature. Each operation follows a consistent pattern:

1. **User Action** → UI Component
2. **Service Call** → API Service Layer
3. **HTTP Request** → Axios with JWT
4. **Route Handling** → Express Router with Middleware
5. **Business Logic** → Controller
6. **Database Operation** → PostgreSQL
7. **Response** → Back through the chain
8. **UI Update** → Component re-renders

All operations are protected by authentication and role-based authorization, with proper error handling and transaction management throughout the stack.

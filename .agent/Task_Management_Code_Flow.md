# Task Management - Complete Code Flow Documentation

This document provides a comprehensive overview of the Task Management system, showing the complete flow from frontend (STP) to backend for all operations.

---

## 📁 File Structure Overview

### **Frontend (STP)**
- **Component**: `STP/src/components/TaskManagement.tsx` - Main UI component
- **Service**: `STP/src/services/taskService.ts` - API service layer
- **API Config**: `STP/src/services/api.ts` - Axios instance with interceptors

### **Backend**
- **Routes**: `Backend/src/routes/taskRoutes.js` - Route definitions
- **Controller**: `Backend/src/controllers/taskController.js` - Business logic
- **Middleware**: `Backend/src/middleware/auth.js` - Authentication & authorization
- **Database**: PostgreSQL with connection pooling

---

## 🔄 Complete Flow for Each Operation

### 1️⃣ **GET ALL TASKS** (with Pagination, Filters, Search)

#### **Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx`

```typescript
// Component State (Lines 16-27)
const [tasks, setTasks] = useState<Task[]>([]);
const [filteredTasks, setFilteredTasks] = useState<Task[]>([]);
const [searchTerm, setSearchTerm] = useState('');
const [filterStatus, setFilterStatus] = useState<string>('all');
const [filterPriority, setFilterPriority] = useState<string>('all');
const [isLoading, setIsLoading] = useState(false);
const [currentPage, setCurrentPage] = useState(1);
const [itemsPerPage, setItemsPerPage] = useState(10);

// Fetch Tasks Function (Lines 38-49)
// NOTE: No filters are sent to backend - ALL tasks are fetched based on user role
const fetchTasks = async () => {
    setIsLoading(true);
    try {
        const data = await taskService.getAllTasks();
        setTasks(data);
        setFilteredTasks(data);
    } catch (error) {
        console.error('Failed to fetch tasks:', error);
    } finally {
        setIsLoading(false);
    }
};

// Triggered on component mount ONLY (Lines 51-53)
useEffect(() => {
    fetchTasks();
}, []);

// FRONTEND FILTERING (Lines 55-78)
// All filtering happens on the frontend after fetching all tasks
useEffect(() => {
    let filtered = tasks;

    // Filter by search term
    if (searchTerm) {
        filtered = filtered.filter(task =>
            task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
            task.description.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }

    // Filter by status
    if (filterStatus !== 'all') {
        filtered = filtered.filter(task => task.status === filterStatus);
    }

    // Filter by priority
    if (filterPriority !== 'all') {
        filtered = filtered.filter(task => task.priority === filterPriority);
    }

    setFilteredTasks(filtered);
    setCurrentPage(1); // Reset to first page when filters change
}, [searchTerm, filterStatus, filterPriority, tasks]);

// PAGINATION (Lines 285-289)
// Pagination is done on the frontend by slicing the filteredTasks array
const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
const startIndex = (currentPage - 1) * itemsPerPage;
const endIndex = startIndex + itemsPerPage;
const paginatedTasks = filteredTasks.slice(startIndex, endIndex);
```

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 5-8
getAllTasks: async (filters?: any) => {
    const response = await api.get('/tasks', { params: filters });
    return response.data.data.tasks;
}
```

**File**: `STP/src/services/api.ts`

```typescript
// Lines 1-10
import axios from 'axios';
export const API_URL = 'http://localhost:5000/api';

const api = axios.create({
    baseURL: API_URL,
    headers: { 'Content-Type': 'application/json' }
});

// Request Interceptor - Adds JWT token (Lines 13-30)
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});
```

**API Call**: `GET http://localhost:5000/api/tasks`

**Important Notes**:
- ✅ **NO query parameters** are sent from frontend (filters are applied client-side)
- ✅ Backend returns ALL tasks the user has permission to see (based on JWT token role)
- ✅ Frontend then filters this data by status, priority, and search term
- ✅ Pagination is also handled on the frontend


---

#### **Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Lines 6-13
router.use(authMiddleware); // Authentication required
router.get('/', taskController.getAllTasks); // Route handler
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 5-97
exports.getAllTasks = async (req, res) => {
    try {
        const { status, priority, assignedTo, search } = req.query;
        
        // Base SQL Query with JOINs (Lines 10-21)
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
        
        // ROLE-BASED FILTERING (Lines 26-46)
        // Admin & PlantManager: See ALL tasks
        // Engineers: See tasks they created OR assigned to their role
        // Employees: See tasks assigned to their role
        
        if (req.user.role !== 'Admin' && req.user.role !== 'PlantManager') {
            if (req.user.role === 'MechanicalEngineer' || 
                req.user.role === 'ProcessEngineer' || 
                req.user.role === 'LabEngineer') {
                query += ` AND (t."createdById" = $${paramCount} OR 
                          (t."assignedToRole" = $${paramCount + 1} AND 
                          (t."assignedToId" IS NULL OR t."assignedToId" = $${paramCount})))`;
                params.push(req.user.id);
                paramCount++;
                params.push(req.user.role);
                paramCount++;
            } else {
                // Employees
                query += ` AND t."assignedToRole" = $${paramCount} AND 
                          (t."assignedToId" IS NULL OR t."assignedToId" = $${paramCount + 1})`;
                params.push(req.user.role);
                paramCount++;
                params.push(req.user.id);
                paramCount++;
            }
        }
        
        // STATUS FILTER (Lines 48-53)
        if (status) {
            query += ` AND t.status = $${paramCount}`;
            params.push(status);
            paramCount++;
        }
        
        // PRIORITY FILTER (Lines 55-60)
        if (priority) {
            query += ` AND t.priority = $${paramCount}`;
            params.push(priority);
            paramCount++;
        }
        
        // ASSIGNED USER FILTER (Lines 62-67)
        if (assignedTo) {
            query += ` AND t."assignedToId" = $${paramCount}`;
            params.push(assignedTo);
            paramCount++;
        }
        
        // SEARCH (Lines 69-74)
        if (search) {
            query += ` AND (t.title ILIKE $${paramCount} OR t.description ILIKE $${paramCount})`;
            params.push(`%${search}%`);
            paramCount++;
        }
        
        // SORTING (Line 76)
        query += ' ORDER BY t."dueDate" ASC, t."createdAt" DESC';
        
        // Execute Query (Line 78)
        const result = await pool.query(query, params);
        
        // Return Response (Lines 84-89)
        res.json({
            success: true,
            data: { tasks: result.rows }
        });
    } catch (error) {
        console.error('Get all tasks error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching tasks: ' + error.message
        });
    }
};
```

**Note**: Pagination is handled on the **frontend** by slicing the tasks array:
```typescript
// TaskManagement.tsx - Lines 286-289 for pagination display
const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
const startIndex = (currentPage - 1) * itemsPerPage;
const endIndex = startIndex + itemsPerPage;
const paginatedTasks = filteredTasks.slice(startIndex, endIndex);
```

---

### 2️⃣ **GET SINGLE TASK** (with Checklist Items & Attachments)

#### **Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx`

```typescript
// TaskDetailsModal Component (Lines 473-1171)
const TaskDetailsModal = ({ task, ... }) => {
    const [currentTask, setCurrentTask] = useState<any>(task);
    const [checklist, setChecklist] = useState<any>(null);
    const [attachments, setAttachments] = useState<any[]>([]);
    
    // Fetch Task Details (Lines 487-529)
    const fetchTaskDetails = async () => {
        try {
            const fullTask = await taskService.getTask(task.id);
            setCurrentTask(fullTask);
            setChecklist({
                name: fullTask.checklist_name || 'Checklist',
                items: fullTask.checklist_items
            });
            setAttachments(fullTask.attachments || []);
            setLocalStatus(fullTask.status);
        } catch (error) {
            console.error('Error fetching task details:', error);
        }
    };
    
    useEffect(() => {
        fetchTaskDetails();
    }, [task.id]);
};
```

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 15-18
getTask: async (id: string) => {
    const response = await api.get(`/tasks/${id}`);
    return response.data.data.task;
}
```

**API Call**: `GET http://localhost:5000/api/tasks/{taskId}`

---

#### **Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Line 14
router.get('/:id', taskController.getTask);
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 99-186
exports.getTask = async (req, res) => {
    try {
        const { id } = req.params;
        
        // 1. FETCH TASK DETAILS (Lines 105-118)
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
        
        // 2. PERMISSION CHECK (Lines 129-141)
        const isAdmin = req.user.role === 'Admin' || req.user.role === 'PlantManager';
        const isCreator = task.createdById === req.user.id;
        const isAssignedToRole = task.assignedToRole === req.user.role;
        const isAssignedToUser = !task.assignedToId || task.assignedToId === req.user.id;
        
        if (!isAdmin && !isCreator && !(isAssignedToRole && isAssignedToUser)) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to view this task'
            });
        }
        
        // 3. FETCH CHECKLIST ITEMS (Lines 143-162)
        let checklistItems = [];
        if (task.checklistId) {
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
                LEFT JOIN task_checklist_progress tcp 
                    ON tcp."taskId" = $1 AND ci.id = tcp."checklistItemId"
                LEFT JOIN users u3 ON tcp."completedById" = u3.id
                WHERE ci."checklistId" = $2
                ORDER BY ci."displayOrder"
            `, [id, task.checklistId]);
            checklistItems = itemsResult.rows;
        }
        
        // 4. FETCH ATTACHMENTS (Lines 164-167)
        const attachmentsResult = await pool.query(`
            SELECT * FROM task_attachments 
            WHERE "taskId" = $1 
            ORDER BY "uploadedAt" DESC
        `, [id]);
        
        // 5. ATTACH DATA TO TASK (Lines 169-171)
        task.checklist_items = checklistItems;
        task.attachments = attachmentsResult.rows;
        
        // 6. RETURN RESPONSE (Lines 173-178)
        res.json({
            success: true,
            data: { task }
        });
    } catch (error) {
        console.error('Get task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while fetching task: ' + error.message
        });
    }
};
```

---

### 3️⃣ **CREATE NEW TASK**

#### **Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx`

```typescript
// Create Task Handler (Lines 80-89)
const handleCreateTask = async (newTask: any) => {
    try {
        await taskService.createTask(newTask);
        fetchTasks(); // Refresh list from backend
        setShowCreateForm(false);
    } catch (error) {
        console.error('Error creating task:', error);
    }
};
```

**File**: `STP/src/components/TaskForm.tsx` (Separate component for form)
- User fills in: Title, Description, Type, Priority, Assigned To Role, Assigned To User, Due Date, Recurrence, Checklist Template

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 20-23
createTask: async (taskData: Partial<Task>) => {
    const response = await api.post('/tasks', taskData);
    return response.data.data.task;
}
```

**API Call**: `POST http://localhost:5000/api/tasks`

**Request Body**:
```json
{
    "title": "Task Title",
    "description": "Task Description",
    "type": "One-Time",
    "priority": "High",
    "assignedToRole": "MechanicalEngineer",
    "assignedToId": "user-uuid-here",
    "dueDate": "2025-12-31",
    "recurrence": "None",
    "checklistId": "checklist-uuid-here"
}
```

---

#### **Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Lines 17-18
router.post('/', 
    authorize('Admin', 'PlantManager', 'ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), 
    taskController.createTask
);
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 290-371
exports.createTask = async (req, res) => {
    const client = await pool.connect();
    try {
        const {
            title, description, type, priority, assignedTo, assignedToId: bodyAssignedToId,
            assignedToRole, dueDate, recurrence, checklistId
        } = req.body;
        
        // 1. VALIDATE REQUIRED FIELDS (Lines 307-313)
        if (!title || !type || !priority || !assignedToRole || !dueDate) {
            return res.status(400).json({
                success: false,
                message: 'Please provide all required fields'
            });
        }
        
        // 2. MAP ENUM VALUES (Lines 315-317)
        const mappedType = type === 'One-Time' ? 'OneTime' : type;
        const mappedPriority = priority;
        
        // 3. GENERATE UUID (Line 319)
        const id = crypto.randomUUID();
        
        // 4. HANDLE CHECKLIST ID (Lines 320-321)
        const validChecklistId = (checklistId && checklistId.trim() !== '') ? checklistId : null;
        
        // 5. HANDLE ASSIGNED USER ID (Lines 323-329)
        let assignedToId = null;
        if (bodyAssignedToId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bodyAssignedToId)) {
            assignedToId = bodyAssignedToId;
        } else if (assignedTo && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assignedTo)) {
            assignedToId = assignedTo;
        }
        
        // 6. START TRANSACTION (Line 331)
        await client.query('BEGIN');
        
        // 7. INSERT TASK (Lines 333-342)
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
        
        // 8. CREATE NOTIFICATION (Lines 344-350)
        if (assignedToId) {
            await client.query(`
                INSERT INTO notifications (id, type, title, message, "userId", "createdAt")
                VALUES ($1, 'TaskAssigned', 'New Task Assigned', $2, $3, NOW())
            `, [crypto.randomUUID(), `You have been assigned: ${title}`, assignedToId]);
        }
        
        // 9. COMMIT TRANSACTION (Line 352)
        await client.query('COMMIT');
        
        // 10. RETURN RESPONSE (Lines 354-360)
        res.status(201).json({
            success: true,
            message: 'Task created successfully',
            data: { task: result.rows[0] }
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
```

---

### 4️⃣ **UPDATE/EDIT TASK**

#### **Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx`

```typescript
// Update Task Handler (Lines 91-100)
const handleUpdateTask = async (updatedTask: Task) => {
    try {
        await taskService.updateTask(updatedTask.id, updatedTask);
        fetchTasks(); // Refresh list from backend
        setShowTaskDetails(false);
        setSelectedTask(null);
    } catch (error) {
        console.error('Error updating task:', error);
    }
};
```

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 25-28
updateTask: async (id: string, taskData: Partial<Task>) => {
    const response = await api.put(`/tasks/${id}`, taskData);
    return response.data.data.task;
}
```

**API Call**: `PUT http://localhost:5000/api/tasks/{taskId}`

**Request Body**: Same structure as create, with updated values

---

#### **Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Line 19
router.put('/:id', taskController.updateTask);
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 373-482
exports.updateTask = async (req, res) => {
    try {
        const { id } = req.params;
        const {
            title, description, type, priority, status, assignedTo, assignedToId: bodyAssignedToId,
            assignedToRole, dueDate, recurrence, checklistId
        } = req.body;
        
        // 1. CHECK IF TASK EXISTS (Lines 391-399)
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }
        
        const existingTask = taskCheck.rows[0];
        
        // 2. PERMISSION CHECK (Lines 403-414)
        const isAdmin = req.user.role === 'Admin' || req.user.role === 'PlantManager';
        const isCreator = existingTask.createdById === req.user.id;
        const isAssignedToRole = existingTask.assignedToRole === req.user.role;
        const isAssignedToUser = !existingTask.assignedToId || existingTask.assignedToId === req.user.id;
        
        if (!isAdmin && !isCreator && !(isAssignedToRole && isAssignedToUser)) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to update this task'
            });
        }
        
        // 3. HANDLE COMPLETED STATUS (Lines 416-420)
        let completedAt = existingTask.completedAt;
        if (status === 'Completed' && existingTask.status !== 'Completed') {
            completedAt = new Date();
        }
        
        // 4. MAP TYPE & CHECKLIST (Lines 422-424)
        const mappedType = type === 'One-Time' ? 'OneTime' : type;
        const validChecklistId = checklistId && checklistId.trim() !== '' ? checklistId : null;
        
        // 5. HANDLE ASSIGNED USER ID (Lines 426-431)
        let assignedToId = null;
        if (bodyAssignedToId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bodyAssignedToId)) {
            assignedToId = bodyAssignedToId;
        } else if (assignedTo && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(assignedTo)) {
            assignedToId = assignedTo;
        }
        
        // 6. CHECK EDIT PERMISSIONS (Lines 433-435)
        // Only Admin can edit all fields, others can only update status
        const isFullEditAllowed = req.user.role === 'Admin';
        
        // 7. UPDATE TASK (Lines 437-466)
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
        
        // 8. RETURN RESPONSE (Lines 468-474)
        res.json({
            success: true,
            message: 'Task updated successfully',
            data: { task: result.rows[0] }
        });
    } catch (error) {
        console.error('Update task error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating task'
        });
    }
};
```

---

### 5️⃣ **DELETE TASK**

#### **Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx`

```typescript
// Delete Task Handler (Lines 102-115)
const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm('Are you sure you want to delete this task?')) {
        return;
    }
    
    try {
        await taskService.deleteTask(taskId);
        setTasks(tasks.filter(t => t.id !== taskId));
        setSelectedTask(null);
    } catch (error) {
        console.error('Error deleting task:', error);
    }
};
```

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 30-33
deleteTask: async (id: string) => {
    const response = await api.delete(`/tasks/${id}`);
    return response.data;
}
```

**API Call**: `DELETE http://localhost:5000/api/tasks/{taskId}`

---

#### **Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Line 21
router.delete('/:id', taskController.deleteTask);
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 484-527
exports.deleteTask = async (req, res) => {
    try {
        const { id } = req.params;
        
        // 1. CHECK IF TASK EXISTS (Lines 489-497)
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }
        
        const existingTask = taskCheck.rows[0];
        
        // 2. PERMISSION CHECK (Lines 501-512)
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
        
        // 3. DELETE TASK (Line 514)
        // Cascading deletes will handle related records (checklist progress, attachments, etc.)
        await pool.query('DELETE FROM tasks WHERE id = $1', [id]);
        
        // 4. RETURN RESPONSE (Lines 516-519)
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
```

---

### 6️⃣ **UPDATE CHECKLIST ITEM PROGRESS**

#### **Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx` (TaskDetailsModal)

```typescript
// Checklist Item Toggle Handler (Lines 533-546)
// NOTE: This updates local state ONLY. API call happens on handleSaveChanges.
const handleChecklistItemToggle = (itemId: string) => {
    if (!canModify) return;
    if (checklist) {
        const updatedChecklist = {
            ...checklist,
            items: checklist.items.map((item: any) =>
                item.id === itemId ? { ...item, completed: !item.completed } : item
            )
        };
        setChecklist(updatedChecklist);
        setHasChanges(true);
    }
};

// Expense Amount Change Handler (Lines 548-575)
// NOTE: This updates local state ONLY. API call happens on handleSaveChanges.
const handleExpenseChange = (itemId: string, amount: string) => {
    if (!checklist) return;
    // ... validation logic ...
    const updatedChecklist = {
        ...checklist,
        items: checklist.items.map((item: any) =>
            item.id === itemId ? { ...item, expenseAmount: parseFloat(amount) } : item
        )
    };
    setChecklist(updatedChecklist);
    setHasChanges(true);
};

// SAVE CHANGES HANDLER (Lines 617-667)
// This performs the actual API calls to update progress
const handleSaveChanges = async () => {
    setIsSaving(true);
    try {
        // ... validation ...
        if (checklist) {
            const updatePromises = checklist.items.map((item: any) =>
                taskService.updateChecklistProgress(task.id, item.id, item.completed, item.expenseAmount ?? 0)
            );
            await Promise.all(updatePromises);
        }
        setHasChanges(false);
        // ... refresh details ...
    } catch (error) {
        console.error('Failed to save changes:', error);
    } finally {
        setIsSaving(false);
    }
};
```

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 35-38
updateChecklistProgress: async (taskId: string, itemId: string, completed: boolean, expenseAmount?: number) => {
    const response = await api.put(`/tasks/${taskId}/checklist/${itemId}`, { completed, expenseAmount });
    return response.data;
}
```

**API Call**: `PUT http://localhost:5000/api/tasks/{taskId}/checklist/{itemId}`

**Request Body**:
```json
{
    "completed": true,
    "expenseAmount": 1500.50
}
```

---

#### **Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Line 24
router.put('/:taskId/checklist/:itemId', taskController.updateChecklistProgress);
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 529-583
exports.updateChecklistProgress = async (req, res) => {
    try {
        const { taskId, itemId } = req.params;
        const { completed, expenseAmount } = req.body;
        
        // 1. CHECK IF TASK EXISTS (Lines 535-543)
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [taskId]);
        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }
        
        const task = taskCheck.rows[0];
        
        // 2. PERMISSION CHECK (Lines 547-558)
        const isAdmin = req.user.role === 'Admin' || req.user.role === 'PlantManager';
        const isCreator = task.createdById === req.user.id;
        const isAssignedToRole = task.assignedToRole === req.user.role;
        const isAssignedToUser = !task.assignedToId || task.assignedToId === req.user.id;
        
        if (!isAdmin && !isCreator && !(isAssignedToRole && isAssignedToUser)) {
            return res.status(403).json({
                success: false,
                message: 'You do not have permission to update this task'
            });
        }
        
        // 3. UPSERT CHECKLIST PROGRESS (Lines 560-570)
        await pool.query(`
            INSERT INTO task_checklist_progress 
                (id, "taskId", "checklistItemId", completed, "completedById", "completedAt", "expenseAmount")
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            ON CONFLICT ("taskId", "checklistItemId")
            DO UPDATE SET
                completed = $4,
                "completedById" = $5,
                "completedAt" = $6,
                "expenseAmount" = $7
        `, [
            crypto.randomUUID(), 
            taskId, 
            itemId, 
            completed, 
            completed ? req.user.id : null, 
            completed ? new Date() : null, 
            expenseAmount || 0
        ]);
        
        // 4. RETURN RESPONSE (Lines 572-575)
        res.json({
            success: true,
            message: 'Checklist progress updated successfully'
        });
    } catch (error) {
        console.error('Update checklist progress error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while updating checklist progress'
        });
    }
};
```

---

### 7️⃣ **UPLOAD ATTACHMENT**

#### **Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx` (TaskDetailsModal)

```typescript
// File Upload Handler (Lines 582-600)
const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    try {
        setIsUploading(true);
        const attachment = await taskService.uploadAttachment(task.id, file);
        setAttachments([...attachments, attachment]);
        await fetchTaskDetails();
    } catch (error) {
        console.error('Error uploading file:', error);
        alert('Failed to upload file');
    } finally {
        setIsUploading(false);
    }
};
```

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 40-45
uploadAttachment: async (taskId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post(`/tasks/${taskId}/attachments`, formData);
    return response.data.data.attachment;
}
```

**API Call**: `POST http://localhost:5000/api/tasks/{taskId}/attachments`

**Request**: `multipart/form-data` with file

---

#### **Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Lines 27-28
const upload = require('../middleware/upload');
router.post('/:id/attachments', upload.single('file'), taskController.uploadAttachment);
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 188-239
exports.uploadAttachment = async (req, res) => {
    try {
        const { id } = req.params;
        
        // 1. CHECK IF FILE EXISTS (Lines 193-198)
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded. Please select a file.'
            });
        }
        
        // 2. CHECK IF TASK EXISTS (Lines 200-207)
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }
        
        // 3. GENERATE ATTACHMENT ID (Line 209)
        const attachmentId = crypto.randomUUID();
        
        // 4. INSERT ATTACHMENT RECORD (Lines 211-223)
        const result = await pool.query(`
            INSERT INTO task_attachments (
                id, "taskId", "fileName", "filePath", "fileSize", "uploadedById", "uploadedAt"
            ) VALUES ($1, $2, $3, $4, $5, $6, NOW())
            RETURNING *
        `, [
            attachmentId,
            id,
            req.file.originalname,
            'tasks/' + req.file.filename, // Relative path
            req.file.size,
            req.user.id
        ]);
        
        // 5. RETURN RESPONSE (Lines 225-231)
        res.status(201).json({
            success: true,
            message: 'File uploaded successfully',
            data: { attachment: result.rows[0] }
        });
    } catch (error) {
        console.error('Upload attachment error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while uploading file: ' + error.message
        });
    }
};
```

---

### 8️⃣ **DELETE ATTACHMENT**

#### **Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx` (TaskDetailsModal)

```typescript
// Delete Attachment Handler (Lines 602-615)
const handleDeleteAttachment = async (e: React.MouseEvent, attachmentId: string) => {
    e.preventDefault();
    if (!window.confirm('Are you sure you want to delete this attachment?')) {
        return;
    }
    
    try {
        await taskService.deleteAttachment(task.id, attachmentId);
        setAttachments(attachments.filter(a => a.id !== attachmentId));
    } catch (error) {
        console.error('Error deleting attachment:', error);
    }
};
```

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 47-50
deleteAttachment: async (taskId: string, attachmentId: string) => {
    const response = await api.delete(`/tasks/${taskId}/attachments/${attachmentId}`);
    return response.data;
}
```

**API Call**: `DELETE http://localhost:5000/api/tasks/{taskId}/attachments/{attachmentId}`

---

#### **Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Line 29
router.delete('/:id/attachments/:attachmentId', taskController.deleteAttachment);
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 241-288
exports.deleteAttachment = async (req, res) => {
    try {
        const { id, attachmentId } = req.params;
        const fs = require('fs');
        const path = require('path');
        
        // 1. CHECK IF TASK EXISTS (Lines 248-255)
        const taskCheck = await pool.query('SELECT * FROM tasks WHERE id = $1', [id]);
        if (taskCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }
        
        // 2. CHECK IF ATTACHMENT EXISTS (Lines 257-264)
        const attachmentCheck = await pool.query(
            'SELECT * FROM task_attachments WHERE id = $1 AND "taskId" = $2', 
            [attachmentId, id]
        );
        if (attachmentCheck.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Attachment not found'
            });
        }
        
        const attachment = attachmentCheck.rows[0];
        
        // 3. DELETE FILE FROM DISK (Lines 268-272)
        const filePath = path.join(__dirname, '../../uploads', attachment.filePath);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        
        // 4. DELETE FROM DATABASE (Line 275)
        await pool.query('DELETE FROM task_attachments WHERE id = $1', [attachmentId]);
        
        // 5. RETURN RESPONSE (Lines 277-280)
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
```

---

### 9️⃣ **TASK APPROVAL WORKFLOW**

#### **A. Submit Task for Approval (Engineer → Plant Manager)**

**Frontend Flow**

**File**: `STP/src/components/TaskManagement.tsx` (TaskDetailsModal)

```typescript
// Submit for Approval Handler (Lines 669-705)
const handleSubmitForApproval = async () => {
    // 1. Validate expenses...
    // 2. Save pending changes if any
    if (hasChanges) {
        await handleSaveChanges();
    }
    
    try {
        setIsSubmitting(true);
        const updatedTask = await taskService.submitTaskForApproval(task.id);
        setCurrentTask(updatedTask);
        setLocalStatus(updatedTask.status);
        alert('Task submitted for approval successfully!');
        window.location.reload(); // Refresh parent list
    } catch (error) {
        console.error('Error submitting task:', error);
    } finally {
        setIsSubmitting(false);
    }
};
```

**File**: `STP/src/services/taskService.ts`

```typescript
// Lines 53-56
submitTaskForApproval: async (taskId: string) => {
    const response = await api.post(`/tasks/${taskId}/submit`);
    return response.data.data.task;
}
```

**API Call**: `POST http://localhost:5000/api/tasks/{taskId}/submit`

**Backend Flow**

**File**: `Backend/src/routes/taskRoutes.js`

```javascript
// Line 32
router.post('/:id/submit', 
    authorize('ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'), 
    taskController.submitTaskForApproval
);
```

**File**: `Backend/src/controllers/taskController.js`

```javascript
// Lines 651-756
exports.submitTaskForApproval = async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;
        await client.query('BEGIN');
        
        // 1. CHECK TASK EXISTS (Lines 659-668)
        const taskCheck = await client.query('SELECT * FROM tasks WHERE id = $1', [id]);
        if (taskCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({
                success: false,
                message: 'Task not found'
            });
        }
        
        const task = taskCheck.rows[0];
        
        // 2. CHECK PERMISSION (Lines 672-680)
        const canSubmit = ['ProcessEngineer', 'MechanicalEngineer', 'LabEngineer'].includes(req.user.role);
        if (!canSubmit) {
            await client.query('ROLLBACK');
            return res.status(403).json({
                success: false,
                message: 'Only Process Engineers, Mechanical Engineers, and Lab Engineers can submit tasks for approval'
            });
        }
        
        // 3. CHECK STATUS (Lines 682-689)
        if (task.status !== 'Completed') {
            await client.query('ROLLBACK');
            return res.status(400).json({
                success: false,
                message: 'Only completed tasks can be submitted for approval'
            });
        }
        
        // 4. UPDATE TASK STATUS (Lines 691-701)
        const result = await client.query(`
            UPDATE tasks SET
                status = 'SubmittedToPlantManager',
                "submittedById" = $1,
                "submittedAt" = NOW(),
                "submissionCount" = "submissionCount" + 1,
                "updatedAt" = NOW()
            WHERE id = $2
            RETURNING *
        `, [req.user.id, id]);
        
        // 5. NOTIFY PLANT MANAGERS (Lines 703-718)
        const plantManagers = await client.query(`
            SELECT id FROM users WHERE role = 'PlantManager' AND "isActive" = true
        `);
        
        for (const pm of plantManagers.rows) {
            const isResubmission = task.submissionCount > 0;
            await createNotification(
                client,
                'TaskSubmittedForApproval',
                isResubmission ? 'Task Re-submitted for Approval' : 'Task Submitted for Approval',
                `${req.user.name} has ${isResubmission ? 're-' : ''}submitted task "${task.title}" for your approval`,
                pm.id
            );
        }
        
        // 6. NOTIFY ADMINS (Lines 720-735)
        const admins = await client.query(`
            SELECT id FROM users WHERE role = 'Admin' AND "isActive" = true
        `);
        
        for (const admin of admins.rows) {
            const isResubmission = task.submissionCount > 0;
            await createNotification(
                client,
                'TaskSubmittedForApproval',
                isResubmission ? 'Task Re-submitted for Approval' : 'Task Submitted for Approval',
                `${req.user.name} has ${isResubmission ? 're-' : ''}submitted task "${task.title}" to Plant Manager for approval`,
                admin.id
            );
        }
        
        await client.query('COMMIT');
        
        res.json({
            success: true,
            message: 'Task submitted for approval successfully',
            data: { task: result.rows[0] }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Submit task for approval error:', error);
        res.status(500).json({
            success: false,
            message: 'Server error while submitting task for approval'
        });
    } finally {
        client.release();
    }
};
```

---

#### **B. Plant Manager Approve Task**

**Frontend**: Similar pattern with `taskService.plantManagerApprove(taskId)`

**Backend**: `Backend/src/controllers/taskController.js` Lines 758-854
- Changes status to `'SubmittedToAdmin'`
- Notifies all Admins
- Notifies task creator

---

#### **C. Plant Manager Reject Task**

**Frontend**: `taskService.plantManagerReject(taskId, reason)`

**Backend**: Lines 856-945
- Changes status back to `'Completed'` or `'InProgress'`
- Stores rejection reason
- Notifies task creator

---

#### **D. Admin Approve Task**

**Frontend**: `taskService.adminApprove(taskId)`

**Backend**: Lines 947-1038
- Changes status to `'ApprovedByAdmin'`
- Marks as final approval
- Notifies task creator and Plant Manager

---

#### **E. Admin Reject Task**

**Frontend**: `taskService.adminReject(taskId, reason)`

**Backend**: Lines 1040-1140
- Changes status back to previous state
- Stores rejection reason
- Notifies task creator and Plant Manager

---

## 🔐 Authentication & Authorization

### **Middleware**: `Backend/src/middleware/auth.js`

1. **authMiddleware**: Verifies JWT token on every request
2. **authorize(...roles)**: Checks if user has required role

### **Token Flow**:
1. User logs in → Receives JWT token
2. Token stored in `localStorage`
3. `api.ts` interceptor attaches token to every request
4. Backend validates token and extracts user info
5. User info available as `req.user` in controllers

---

## 📊 Database Schema (PostgreSQL)

### **Main Tables**:

1. **tasks**
   - id (UUID, PK)
   - title, description, type, priority, status
   - assignedToId, assignedToRole
   - createdById, dueDate, recurrence
   - checklistId (FK to checklist_templates)
   - submittedById, submittedAt, submissionCount
   - completedAt, createdAt, updatedAt

2. **task_checklist_progress**
   - id (UUID, PK)
   - taskId (FK), checklistItemId (FK)
   - completed, completedById, completedAt
   - expenseAmount

3. **task_attachments**
   - id (UUID, PK)
   - taskId (FK), fileName, filePath, fileSize
   - uploadedById, uploadedAt

4. **notifications**
   - id (UUID, PK)
   - type, title, message
   - userId (FK), createdAt, isRead, is_deleted

---

## 🎯 Key Features Summary

### **Filters**:
- Status (Pending, InProgress, Completed, etc.)
- Priority (Low, Medium, High)
- Assigned User
- Search (Title & Description)

### **Pagination**:
- Frontend-based slicing
- Configurable items per page (10, 25, 50, 100)

### **Role-Based Access**:
- **Admin/PlantManager**: See all tasks
- **Engineers**: See tasks they created OR assigned to their role
- **Employees**: See tasks assigned to their role

### **Approval Workflow**:
1. Engineer completes task
2. Engineer submits → `SubmittedToPlantManager`
3. Plant Manager approves → `SubmittedToAdmin`
4. Admin approves → `ApprovedByAdmin` (Final)

### **Notifications**:
- Task assignment
- Task submission
- Task approval/rejection
- Real-time updates

---

## 📝 Notes

- **Frontend Pagination**: Handled client-side by slicing the tasks array
- **Backend Filtering**: SQL WHERE clauses for role-based access and filters
- **File Uploads**: Stored in `Backend/uploads/tasks/` directory
- **Cascading Deletes**: Deleting a task removes related checklist progress and attachments
- **Transaction Safety**: Create/Submit/Approve operations use database transactions

---

**End of Documentation**

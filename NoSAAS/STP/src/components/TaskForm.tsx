import { useState, useEffect } from 'react';
import { User } from '../App';
import { Task } from '../utils/mockData';
import { checklistService } from '../services/checklistService';
import { userService } from '../services/userService';
import { X } from 'lucide-react';

interface TaskFormProps {
  onClose: () => void;
  onSave: (task: any) => void;
  currentUser: User;
  task?: Task;
}

export default function TaskForm({ onClose, onSave, currentUser, task }: TaskFormProps) {
  const isEngineer = currentUser.role === 'MechanicalEngineer' ||
    currentUser.role === 'ProcessEngineer' ||
    currentUser.role === 'LabEngineer' ||
    currentUser.role === 'Mechanical Engineer' ||
    currentUser.role === 'Process Engineer' ||
    currentUser.role === 'Lab Engineer';

  // Determine default assignment based on user role
  const getDefaultAssignedToRole = () => {
    if (task?.assignedToRole) return task.assignedToRole; // If editing, keep existing

    // For new tasks, set appropriate defaults
    if (isEngineer) {
      return currentUser.role; // Engineers are auto-assigned to themselves
    }
    return 'ProcessEngineer'; // Admin and Plant Manager default to ProcessEngineer
  };

  const [formData, setFormData] = useState({
    title: task?.title || '',
    type: task?.type || 'One-Time' as 'Recurring' | 'One-Time',
    priority: task?.priority || 'Medium' as 'Low' | 'Medium' | 'High',
    assignedToRole: getDefaultAssignedToRole(),
    assignedToId: task?.assignedToId || (isEngineer ? currentUser.id : ''), // Specific user ID
    dueDate: task?.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
    description: task?.description || '',
    checklistId: task?.checklistId || '',
    recurrence: task?.recurrence || 'Daily' as 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly'
  });

  const [checklists, setChecklists] = useState<any[]>([]);
  const [availableUsers, setAvailableUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // Fetch checklists on mount
  useEffect(() => {
    const fetchChecklists = async () => {
      try {
        const data = await checklistService.getAllChecklists();
        setChecklists(data);
      } catch (error) {
        console.error('Failed to fetch checklists:', error);
      }
    };
    fetchChecklists();
  }, []);

  // Fetch users when assignedToRole changes
  useEffect(() => {
    const fetchUsers = async () => {
      if (!formData.assignedToRole) {
        console.log('⚠️ No role selected, skipping user fetch');
        return;
      }

      console.log('🔍 Fetching users for role:', formData.assignedToRole);
      setLoadingUsers(true);
      setAvailableUsers([]); // Clear previous users immediately

      try {
        const params = {
          role: formData.assignedToRole,
          isActive: 'true',
          limit: 100 // Get all active users of this role
        };
        console.log('📤 Request params:', params);

        const response = await userService.getAllUsers(params);
        console.log('📥 Raw response received:', response);

        // userService.getAllUsers returns {users: [], pagination: {}}
        const users = response.users || [];

        console.log('👥 Users found:', users.length);
        console.log('📋 User list:', users.map((u: any) => `${u.name} (${u.email})`).join(', '));

        setAvailableUsers(users);

        // If there's only one user, auto-select them
        if (users.length === 1 && !formData.assignedToId) {
          console.log('✅ Auto-selecting single user:', users[0].name);
          setFormData(prev => ({ ...prev, assignedToId: users[0].id }));
        }
        // If editing and the assigned user is not in the list, reset
        else if (formData.assignedToId && !users.find((u: any) => u.id === formData.assignedToId)) {
          console.log('⚠️ Assigned user not in list, resetting');
          setFormData(prev => ({ ...prev, assignedToId: '' }));
        }

        if (users.length === 0) {
          console.warn(`⚠️ No active users found for role: ${formData.assignedToRole}`);
          console.log('💡 Please ensure users with this role exist and are active in the database');
        }
      } catch (error: any) {
        console.error('❌ Failed to fetch users:', error);
        console.error('Error details:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
          url: error.config?.url,
          method: error.config?.method
        });

        // Check for specific error types
        if (error.response?.status === 401) {
          console.error('🔒 Authentication error - you may need to log in again');
        } else if (error.response?.status === 403) {
          console.error('🚫 Permission denied - you may not have access to view users');
        } else if (error.code === 'ERR_NETWORK' || error.message.includes('Network Error')) {
          console.error('🌐 Network error - backend server may not be running');
          console.log('💡 Try starting the backend: cd Backend && npm start');
        }

        setAvailableUsers([]);
      } finally {
        setLoadingUsers(false);
      }
    };
    fetchUsers();
  }, [formData.assignedToRole]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Get the name of the assigned user if selected
    const assignedUser = availableUsers.find(u => u.id === formData.assignedToId);
    let assignedName = assignedUser ? assignedUser.name : formData.assignedToRole;

    // For engineers, ensure their name is used if they are auto-assigned
    if (isEngineer && formData.assignedToId === currentUser.id) {
      assignedName = currentUser.name;
    }

    const newTask: any = {
      ...formData,
      assignedTo: assignedName,
      checklistId: formData.checklistId || null, // Send null if empty
      recurrence: formData.type === 'One-Time' ? null : formData.recurrence
    };

    if (task) {
      newTask.id = task.id;
    }

    onSave(newTask);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between sticky top-0 bg-white">
          <h2 className="text-black">{task ? 'Edit Task' : 'Create New Task'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Title */}
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Task Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Enter task title"
            />
          </div>

          {/* Type and Priority */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-700 mb-2">
                Task Type <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as 'Recurring' | 'One-Time' })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="One-Time">One-Time</option>
                <option value="Recurring">Recurring</option>
              </select>
            </div>

            <div>
              <label className="block text-sm text-gray-700 mb-2">
                Priority <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value as 'Low' | 'Medium' | 'High' })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
          </div>

          {/* Recurrence (if recurring) */}
          {formData.type === 'Recurring' && (
            <div>
              <label className="block text-sm text-gray-700 mb-2">
                Recurrence Pattern <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.recurrence}
                onChange={(e) => setFormData({ ...formData, recurrence: e.target.value as any })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Daily">Daily</option>
                <option value="Weekly">Weekly</option>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
              </select>
            </div>
          )}

          {/* Assigned To */}
          {!isEngineer && (
            <div>
              <label className="block text-sm text-gray-700 mb-2">
                Assign To Role <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.assignedToRole}
                onChange={(e) => setFormData({ ...formData, assignedToRole: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select Role</option>
                {/* Admin can assign to specific engineering roles */}
                {currentUser.role === 'Admin' && (
                  <>
                    <option value="ProcessEngineer">Process Engineer</option>
                    <option value="MechanicalEngineer">Mechanical Engineer</option>
                    <option value="LabEngineer">Lab Engineer</option>
                  </>
                )}

                {/* Plant Manager can assign only to Process/Mechanical/Lab Engineers */}
                {currentUser.role === 'PlantManager' && (
                  <>
                    <option value="ProcessEngineer">Process Engineer</option>
                    <option value="MechanicalEngineer">Mechanical Engineer</option>
                    <option value="LabEngineer">Lab Engineer</option>
                  </>
                )}

                {/* Engineers can assign only to Employee */}
                {(currentUser.role === 'ProcessEngineer' ||
                  currentUser.role === 'MechanicalEngineer' ||
                  currentUser.role === 'LabEngineer') && (
                    <>
                      <option value="Employee">Employee</option>
                    </>
                  )}
              </select>
            </div>
          )}

          {/* Assign To User */}
          {!isEngineer && formData.assignedToRole && (
            <div>
              <label className="block text-sm text-gray-700 mb-2">
                Assign to User <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.assignedToId}
                onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={loadingUsers}
              >
                <option value="">
                  {loadingUsers
                    ? 'Loading users...'
                    : availableUsers.length === 0
                      ? 'No active users found for this role'
                      : 'Select a user'}
                </option>
                {availableUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} ({user.role})
                  </option>
                ))}
              </select>
              {!loadingUsers && availableUsers.length === 0 && (
                <p className="mt-1 text-sm text-orange-600">
                  ⚠️ No active users found with role "{formData.assignedToRole}". Please create a user with this role first.
                </p>
              )}
            </div>
          )}

          {/* Due Date */}
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Due Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              required
              value={formData.dueDate}
              onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={4}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Describe the task in detail..."
            />
          </div>

          {/* Checklist Template */}
          <div>
            <label className="block text-sm text-gray-700 mb-2">
              Checklist Template (Optional)
            </label>
            <select
              value={formData.checklistId}
              onChange={(e) => setFormData({ ...formData, checklistId: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">No checklist</option>
              {checklists.map(checklist => (
                <option key={checklist.id} value={checklist.id}>
                  {checklist.name} ({checklist.items.length} items)
                </option>
              ))}
            </select>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {task ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form >
      </div >
    </div >
  );
}
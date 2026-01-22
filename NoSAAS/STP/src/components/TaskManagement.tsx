import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { User } from '../App';
import { Task } from '../utils/mockData';
import { taskService } from '../services/taskService';

import { checklistService } from '../services/checklistService';
import { userService } from '../services/userService';
import { Plus, Filter, Search, Calendar, AlertCircle, CheckCircle, Clock, Edit2, Trash2, Upload, FileText, ChevronLeft, ChevronRight, Users, X } from 'lucide-react';
import TaskForm from './TaskForm';
import { type DateRange } from "react-day-picker";
import DateRangePicker from './ui/date-range-picker';


interface TaskManagementProps {
  currentUser: User;
}

export default function TaskManagement({ currentUser }: TaskManagementProps) {
  const location = useLocation();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filteredTasks, setFilteredTasks] = useState<Task[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showTaskDetails, setShowTaskDetails] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [dueRange, setDueRange] = useState<DateRange | undefined>(undefined);
  const [createdRange, setCreatedRange] = useState<DateRange | undefined>(undefined);



  useEffect(() => {
    if (location.state && (location.state as any).action === 'create') {
      setShowCreateForm(true);
    }

    // Handle taskId in navigation state
    const stateTaskId = (location.state as any)?.taskId;
    if (stateTaskId && tasks.length > 0) {
      const taskToSelect = tasks.find(t => t.id === stateTaskId);
      if (taskToSelect) {
        setSelectedTask(taskToSelect);
        setShowTaskDetails(true);
        // Clean up state so it doesn't reopen if user comes back
        window.history.replaceState({}, document.title);
      }
    }
  }, [location, tasks]);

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

  useEffect(() => {
    fetchTasks();
  }, []);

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

    // Filter by Due Date
    if (dueRange?.from || dueRange?.to) {
      filtered = filtered.filter(task => {
        if (!task.dueDate) return false;
        const taskDate = new Date(task.dueDate);
        taskDate.setHours(0, 0, 0, 0);

        if (dueRange.from) {
          const from = new Date(dueRange.from);
          from.setHours(0, 0, 0, 0);
          if (taskDate < from) return false;
        }
        if (dueRange.to) {
          const to = new Date(dueRange.to);
          to.setHours(23, 59, 59, 999);
          if (taskDate > to) return false;
        }
        return true;
      });
    }

    // Filter by Created Date
    if (createdRange?.from || createdRange?.to) {
      filtered = filtered.filter(task => {
        if (!task.createdAt) return false;
        const taskDate = new Date(task.createdAt);
        taskDate.setHours(0, 0, 0, 0);

        if (createdRange.from) {
          const from = new Date(createdRange.from);
          from.setHours(0, 0, 0, 0);
          if (taskDate < from) return false;
        }
        if (createdRange.to) {
          const to = new Date(createdRange.to);
          to.setHours(23, 59, 59, 999);
          if (taskDate > to) return false;
        }
        return true;
      });
    }

    setFilteredTasks(filtered);
    setCurrentPage(1); // Reset to first page when filters change
  }, [searchTerm, filterStatus, filterPriority, dueRange, createdRange, tasks]);

  const handleCreateTask = async (newTask: any) => {
    try {
      await taskService.createTask(newTask);
      fetchTasks();
      setShowCreateForm(false);
    } catch (error) {
      console.error('Failed to create task:', error);
      alert('Failed to create task. Please check the console or try again.');
    }
  };

  const handleUpdateTask = async (updatedTask: Task) => {
    try {
      await taskService.updateTask(updatedTask.id, updatedTask);
      fetchTasks();
      setShowTaskDetails(false);
      setSelectedTask(null);
    } catch (error) {
      console.error('Failed to update task:', error);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (confirm('Are you sure you want to delete this task?')) {
      try {
        await taskService.deleteTask(taskId);
        fetchTasks();
        setShowTaskDetails(false);
        setSelectedTask(null);
      } catch (error: any) {
        console.error('Failed to delete task:', error);
        const errorMessage = error.response?.data?.message || 'Failed to delete task.';
        alert(errorMessage);
      }
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: Task['status']) => {
    try {
      await taskService.updateTask(taskId, { status: newStatus });
      fetchTasks();
    } catch (error) {
      console.error('Failed to update task status:', error);
      throw error;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Completed':
      case 'Verified':
        return <CheckCircle className="w-4 h-4" />;
      case 'InProgress':
      case 'In Progress':
        return <Clock className="w-4 h-4" />;
      case 'Pending':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed':
      case 'Verified':
        return 'text-green-600 bg-green-50';
      case 'InProgress':
      case 'In Progress':
        return 'text-blue-600 bg-blue-50';
      case 'Pending':
        return 'text-yellow-600 bg-yellow-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'High':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'Medium':
        return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'Low':
        return 'text-green-600 bg-green-50 border-green-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const isOverdue = (dueDate: string, status: string) => {
    return new Date(dueDate) < new Date() && status !== 'Completed' && status !== 'Verified';
  };

  const canModifyTask = (task: Task) => {
    // Admin, PlantManager, and Engineers have full access
    // Mechanical Engineer, Process Engineer, Lab Engineer have full CRUD access
    return currentUser.role === 'Admin' ||
      currentUser.role === 'PlantManager' ||
      currentUser.role === 'Plant Manager' ||
      currentUser.role === 'MechanicalEngineer' ||
      currentUser.role === 'Mechanical Engineer' ||
      currentUser.role === 'ProcessEngineer' ||
      currentUser.role === 'Process Engineer' ||
      currentUser.role === 'LabEngineer' ||
      currentUser.role === 'Lab Engineer' ||
      (task.assignedToRole === currentUser.role && (!task.assignedToId || task.assignedToId === currentUser.id)) ||
      (currentUser.role === 'Employee' && (!task.assignedToId || task.assignedToId === currentUser.id)); // Employee can modify their assigned tasks (limited to status, checklist, attachments)
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-gray-100">Task Management</h2>
          <p className="text-gray-400 mt-1">Manage and track maintenance activities</p>
        </div>
        {(currentUser.role === 'Admin' ||
          currentUser.role === 'PlantManager' ||
          currentUser.role === 'Plant Manager' ||
          currentUser.role === 'MechanicalEngineer' ||
          currentUser.role === 'Mechanical Engineer' ||
          currentUser.role === 'ProcessEngineer' ||
          currentUser.role === 'Process Engineer' ||
          currentUser.role === 'LabEngineer' ||
          currentUser.role === 'Lab Engineer') && (
            <button
              onClick={() => {
                setSelectedTask(null);
                setShowCreateForm(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create Task
            </button>
          )}
      </div>

      <div className="bg-white rounded-xl border border-slate-100 p-3 mb-6 shadow-sm">
        <div className="flex items-end gap-5 overflow-x-auto no-scrollbar">
          {/* Search */}
          <div className="flex flex-col gap-1 shrink-0">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider ml-1">Search</span>
            <div className="relative w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-100 rounded-lg focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 bg-white placeholder:text-slate-400 outline-none transition-all placeholder:text-[13px]"
              />
            </div>
          </div>

          {/* Status Filter */}
          <div className="flex flex-col gap-1 shrink-0 min-w-[150px]">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider ml-1">Status</span>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-100 rounded-lg focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 bg-white font-medium outline-none cursor-pointer hover:bg-slate-50 transition-all text-slate-700 h-9"
            >
              <option value="all">All Status</option>
              <option value="Pending">Pending</option>
              <option value="InProgress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="SubmittedToPlantManager">Submitted to PM</option>
              <option value="RejectedByPlantManager">Rejected by PM</option>
              <option value="SubmittedToAdmin">Submitted to Admin</option>
              <option value="RejectedByAdmin">Rejected by Admin</option>
              <option value="ApprovedByAdmin">Approved by Admin</option>
              <option value="Verified">Verified</option>
            </select>
          </div>

          {/* Priority Filter */}
          <div className="flex flex-col gap-1 shrink-0 min-w-[130px]">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider ml-1">Priority</span>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-100 rounded-lg focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 bg-white font-medium outline-none cursor-pointer hover:bg-slate-50 transition-all text-slate-700 h-9"
            >
              <option value="all">All Priority</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          {/* Due Date Range Picker */}
          <div className="flex flex-col gap-1 shrink-0 min-w-[185px]">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider ml-1">Due Date</span>
            <DateRangePicker
              date={dueRange}
              onDateChange={setDueRange}
              className="w-auto"
            />
          </div>

          {/* Created Date Range Picker */}
          <div className="flex flex-col gap-1 shrink-0 min-w-[185px]">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider ml-1">Created Date</span>
            <DateRangePicker
              date={createdRange}
              onDateChange={setCreatedRange}
              className="w-auto"
            />
          </div>

          {/* Task Stats & Rows per page */}
          <div className="flex items-center gap-5 text-sm text-slate-600 ml-auto shrink-0 pl-1">
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-100/50 shadow-sm h-9">
              <Filter className="w-3.5 h-3.5 text-blue-500" />
              <div className="flex items-baseline gap-1">
                <span className="font-bold text-slate-800 text-[15px]">{filteredTasks.length}</span>
                <span className="text-slate-400 text-[12px] font-medium">tasks</span>
              </div>
            </div>
            <div className="flex items-center gap-2 h-9">
              <span className="text-slate-400 font-medium text-[13px]">Rows:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="border border-slate-100 rounded-lg px-2 py-1 text-xs focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 bg-white outline-none cursor-pointer hover:bg-slate-50 transition-all font-semibold text-slate-700 h-full"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {
          isLoading ? (
            <div className="text-center py-12 bg-white rounded-lg border border-gray-200" >
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600 mx-auto mb-3"></div>
              <p className="text-gray-600">Loading tasks...</p>
            </div>
          ) : (
            <>
              {(() => {
                const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
                const startIndex = (currentPage - 1) * itemsPerPage;
                const endIndex = startIndex + itemsPerPage;
                const paginatedTasks = filteredTasks.slice(startIndex, endIndex);

                return (
                  <>
                    {paginatedTasks.map(task => (
                      <div
                        key={task.id}
                        className={`bg-white rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow cursor-pointer ${isOverdue(task.dueDate, task.status) ? 'border-l-4 border-l-red-500' : ''
                          }`}
                        onClick={() => {
                          setSelectedTask(task);
                          setShowTaskDetails(true);
                        }}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="text-gray-900">{task.title}</h3>
                              <span className={`text-xs px-2 py-1 rounded border ${getPriorityColor(task.priority)}`}>
                                {task.priority}
                              </span>
                              {(task.type === 'Recurring' || task.type === 'OneTime' || task.type === 'One-Time') && (
                                <span className={`text-xs px-2 py-1 rounded border ${task.type === 'Recurring'
                                  ? 'bg-purple-50 text-purple-600 border-purple-200'
                                  : 'bg-blue-50 text-blue-600 border-blue-200'
                                  }`}>
                                  {task.type === 'Recurring' ? task.recurrence : 'One Time'}
                                </span>
                              )}
                            </div>
                            <p className="text-gray-600 text-sm mb-3">{task.description}</p>

                            <div className="flex items-center gap-6 text-sm">
                              <div className="flex items-center gap-2 text-gray-500">
                                <Calendar className="w-4 h-4" />
                                <span>Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                                {isOverdue(task.dueDate, task.status) && (
                                  <span className="text-red-600">(Overdue)</span>
                                )}
                              </div>
                              <div className="text-gray-500">
                                Assigned to: <span className="text-gray-700">
                                  {task.assignedTo && task.assignedTo !== task.assignedToRole
                                    ? `${task.assignedTo} (${task.assignedToRole})`
                                    : task.assignedToRole}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 ml-4">
                            <span className={`flex items-center gap-2 px-3 py-1.5 rounded text-sm ${getStatusColor(task.status)}`}>
                              {getStatusIcon(task.status)}
                              {task.status}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}

                    {filteredTasks.length === 0 && (
                      <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                        <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                        <p className="text-gray-600">No tasks found</p>
                        <p className="text-gray-500 text-sm mt-1">Try adjusting your filters or create a new task</p>
                      </div>
                    )}
                  </>
                );
              })()}
            </>
          )
        }
      </div>

      {/* Pagination Controls */}
      {
        !isLoading && filteredTasks.length > 0 && (() => {
          const totalPages = Math.ceil(filteredTasks.length / itemsPerPage);
          const startIndex = (currentPage - 1) * itemsPerPage;
          const endIndex = Math.min(startIndex + itemsPerPage, filteredTasks.length);

          return totalPages > 1 ? (
            <div className="flex items-center justify-between mt-6 bg-white rounded-lg border border-gray-200 p-4">
              <div className="text-sm text-gray-600">
                Showing {startIndex + 1} to {endIndex} of {filteredTasks.length} tasks
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className={`px-3 py-2 rounded-lg border ${currentPage === 1
                    ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  Previous
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`w-10 h-10 rounded-lg ${currentPage === page
                        ? 'bg-blue-600 text-white'
                        : 'text-gray-700 hover:bg-gray-50 border border-gray-300'
                        }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className={`px-3 py-2 rounded-lg border ${currentPage === totalPages
                    ? 'border-gray-200 text-gray-400 cursor-not-allowed'
                    : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  Next
                </button>
              </div>
            </div>
          ) : null;
        })()
      }

      {/* Create/Edit Task Modal */}
      {
        (showCreateForm || (selectedTask && !showTaskDetails)) && (
          <TaskForm
            onClose={() => {
              setShowCreateForm(false);
              if (!showTaskDetails) setSelectedTask(null);
            }}
            onSave={async (task) => {
              if (selectedTask && !showTaskDetails) {
                await handleUpdateTask(task);
                setSelectedTask(null);
              } else {
                await handleCreateTask(task);
              }
            }}
            currentUser={currentUser}
            task={(!showTaskDetails && selectedTask) || undefined}
          />
        )
      }

      {/* Task Details Modal */}
      {
        showTaskDetails && selectedTask && (
          <TaskDetailsModal
            task={selectedTask}
            onClose={() => {
              setShowTaskDetails(false);
              setSelectedTask(null);
            }}
            onUpdate={handleUpdateTask}
            onDelete={handleDeleteTask}
            onStatusChange={handleStatusChange}
            onEdit={() => {
              setShowTaskDetails(false);
              // selectedTask is already set, so we just close details to trigger edit form
              // But we need to distinguish between "closed details" and "editing"
              // Let's use a specific state or logic.
              // Actually, my logic above `(selectedTask && !showTaskDetails)` might be flawed if I just close details.
              // Because closing details usually sets selectedTask to null.
              // Let's introduce `isEditing` state.
            }}
            currentUser={currentUser}
            canModify={canModifyTask(selectedTask)}
          />
        )
      }
    </div>
  );
}

// Task Details Modal Component
interface TaskDetailsModalProps {
  task: Task;
  onClose: () => void;
  onUpdate: (task: Task) => void;
  onDelete: (taskId: string) => void;
  onStatusChange: (taskId: string, status: Task['status']) => void;
  onEdit: () => void;
  currentUser: User;
  canModify: boolean;
}

function TaskDetailsModal({ task, onClose, onUpdate, onDelete, onStatusChange, onEdit, currentUser, canModify }: TaskDetailsModalProps) {
  const [checklist, setChecklist] = useState<any>(null);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [localStatus, setLocalStatus] = useState<Task['status']>(task.status);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const [currentTask, setCurrentTask] = useState<any>(task);
  const [employees, setEmployees] = useState<any[]>([]);
  const [employeeSelectorItem, setEmployeeSelectorItem] = useState<string | null>(null);

  const isTaskLocked = ['SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager', 'ApprovedByAdmin'].includes(currentTask.status);

  useEffect(() => {
    const fetchEmployees = async () => {
      try {
        const result = await userService.getAllUsers({ role: 'Employee', limit: 100 });
        setEmployees(result.users);
      } catch (err) {
        console.error('Failed to fetch employees', err);
      }
    };
    fetchEmployees();
  }, []);

  useEffect(() => {
    const fetchTaskDetails = async () => {
      try {
        const fullTask = await taskService.getTask(task.id);

        // Check if task has checklist items (priority check)
        if (fullTask.checklist_items && fullTask.checklist_items.length > 0) {
          setChecklist({
            name: fullTask.checklist_name || 'Checklist',
            items: fullTask.checklist_items
          });
        } else if (fullTask.checklistId) {
          // Fallback: fetch checklist directly if ID is present but items not loaded
          try {
            const checklistTemplate = await checklistService.getChecklist(fullTask.checklistId);
            if (checklistTemplate) {
              // Since we don't have progress from the join, we assume not completed or fetch progress separately
              // For now, we'll show the items as is (uncompleted)
              setChecklist({
                name: checklistTemplate.name,
                items: checklistTemplate.items.map((item: any) => ({
                  ...item,
                  completed: false
                }))
              });
            }
          } catch (err) {
            console.error('Failed to fetch checklist fallback:', err);
          }
        }

        if (fullTask.attachments) {
          setAttachments(fullTask.attachments);
        }

        // Sync local status and currentTask with fetched task
        setLocalStatus(fullTask.status);
        setCurrentTask(fullTask);
      } catch (error) {
        console.error('Failed to fetch task details:', error);
      }
    };
    fetchTaskDetails();
  }, [task.id]);

  const allChecklistItemsCompleted = checklist?.items.every((item: any) => item.completed) || false;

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

  const handleExpenseChange = (itemId: string, amount: string) => {
    if (!checklist) return;

    // Allow empty string for input clearing
    if (amount === '') {
      const updatedChecklist = {
        ...checklist,
        items: checklist.items.map((item: any) =>
          item.id === itemId ? { ...item, expenseAmount: undefined } : item
        )
      };
      setChecklist(updatedChecklist);
      setHasChanges(true);
      return;
    }

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount)) return;

    const updatedChecklist = {
      ...checklist,
      items: checklist.items.map((item: any) =>
        item.id === itemId ? { ...item, expenseAmount: parsedAmount } : item
      )
    };
    setChecklist(updatedChecklist);
    setHasChanges(true);
  };



  const handleDescriptionChange = (itemId: string, description: string) => {
    if (!checklist) return;
    const updatedChecklist = {
      ...checklist,
      items: checklist.items.map((item: any) =>
        item.id === itemId ? { ...item, expenseDescription: description } : item
      )
    };
    setChecklist(updatedChecklist);
    setHasChanges(true);
  }

  const handleEmployeeToggle = (itemId: string, employeeId: string) => {
    if (!checklist) return;
    const item = checklist.items.find((i: any) => i.id === itemId);
    let currentAssigned = item.assignedEmployees || [];

    const exists = currentAssigned.some((e: any) => e.id === employeeId);
    let newAssigned;

    if (exists) {
      newAssigned = currentAssigned.filter((e: any) => e.id !== employeeId);
    } else {
      const emp = employees.find(e => e.id === employeeId);
      if (emp) {
        newAssigned = [...currentAssigned, { id: emp.id, name: emp.name }];
      } else {
        newAssigned = currentAssigned;
      }
    }

    const updatedChecklist = {
      ...checklist,
      items: checklist.items.map((i: any) =>
        i.id === itemId ? { ...i, assignedEmployees: newAssigned } : i
      )
    };
    setChecklist(updatedChecklist);
    setHasChanges(true);
  };

  const handleStatusChangeLocal = (newStatus: Task['status']) => {
    setLocalStatus(newStatus);
    setHasChanges(true);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const newAttachment = await taskService.uploadAttachment(task.id, file);
      setAttachments([newAttachment, ...attachments]);
      // Note: We don't set hasChanges(true) because upload is immediate
    } catch (error: any) {
      console.error('Failed to upload attachment:', error);
      const errorMessage = error.response?.data?.message || 'Failed to upload file. Please try again.';
      alert(errorMessage);
    } finally {
      setIsUploading(false);
      // Reset the file input
      event.target.value = '';
    }
  };

  const handleDeleteAttachment = async (e: React.MouseEvent, attachmentId: string) => {
    e.preventDefault(); // Prevent link click
    e.stopPropagation();

    if (!confirm('Are you sure you want to delete this attachment?')) return;

    try {
      await taskService.deleteAttachment(task.id, attachmentId);
      setAttachments(attachments.filter(a => a.id !== attachmentId));
    } catch (error) {
      console.error('Failed to delete attachment:', error);
      alert('Failed to delete attachment. Please try again.');
    }
  };

  const handleSaveChanges = async (silent: boolean = false): Promise<boolean> => {
    setIsSaving(true);
    try {
      // Validate expenses if completing and user is not an Employee
      if (localStatus === 'Completed' && checklist && currentUser.role !== 'Employee') {
        // Check if all checked items have expense amounts provided
        const checkedItems = checklist.items.filter((item: any) => item.completed);
        const itemsWithoutExpense = checkedItems.filter(
          (item: any) => item.expenseAmount === undefined || item.expenseAmount === null
        );

        if (itemsWithoutExpense.length > 0) {
          alert('Please provide expense amounts for all checked items before marking as Completed.');
          setIsSaving(false);
          return false;
        }
      }

      // Update status if changed
      if (localStatus !== task.status) {
        await onStatusChange(task.id, localStatus);
      }

      // Update checklist items
      if (checklist) {
        const updatePromises = checklist.items.map((item: any) =>
          taskService.updateChecklistProgress(
            task.id,
            item.id,
            item.completed,
            item.expenseAmount ?? 0,
            item.expenseDescription,
            item.assignedEmployees?.map((e: any) => e.id)
          )
        );
        await Promise.all(updatePromises);
      }

      // Reset hasChanges after successful save
      setHasChanges(false);

      // Refresh task details to show updated values
      const fullTask = await taskService.getTask(task.id);
      if (fullTask.attachments) {
        setAttachments(fullTask.attachments);
      }
      setLocalStatus(fullTask.status);
      setCurrentTask(fullTask);

      // Update checklist with freshly fetched data to show saved values
      if (fullTask.checklist_items && fullTask.checklist_items.length > 0) {
        setChecklist({
          name: fullTask.checklist_name || 'Checklist',
          items: fullTask.checklist_items
        });
      }

      // Show success message only if not silent
      if (!silent) {
        alert('Changes saved successfully!');
      }
      return true;
    } catch (error) {
      console.error('Failed to save changes:', error);
      alert('Failed to save changes. Please try again.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitForApproval = async () => {
    setIsSubmitting(true);
    try {
      // Ensure task is completed before submission
      if (localStatus !== 'Completed') {
        alert('Please change the task status to "Completed" before submitting for approval.');
        setIsSubmitting(false);
        return;
      }

      // Validate expenses before submission
      if (checklist && currentUser.role !== 'Employee') {
        const checkedItems = checklist.items.filter((item: any) => item.completed);
        const itemsWithoutExpense = checkedItems.filter(
          (item: any) => item.expenseAmount === undefined || item.expenseAmount === null
        );

        if (itemsWithoutExpense.length > 0) {
          alert('Please provide expense amounts for all checked items before submitting.');
          setIsSubmitting(false);
          return;
        }
      }

      // First save any pending changes
      if (hasChanges) {
        const saved = await handleSaveChanges(true); // Pass true for silent save
        if (!saved) {
          setIsSubmitting(false);
          return;
        }
      }

      // Then submit for approval
      const updatedTask = await taskService.submitTaskForApproval(task.id);
      setCurrentTask(updatedTask);
      setLocalStatus(updatedTask.status);
      alert('Task submitted for approval successfully!');

      // Refresh parent list
      window.location.reload();
    } catch (error: any) {
      console.error('Failed to submit task:', error);
      alert(error.response?.data?.message || 'Failed to submit task. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprove = async () => {
    if (!confirm('Are you sure you want to approve this task?')) return;

    setIsSaving(true);
    try {
      let updatedTask;
      if (currentUser.role === 'PlantManager' || currentUser.role === 'Plant Manager') {
        updatedTask = await taskService.plantManagerApprove(task.id);
        alert('Task approved and sent to Admin for final approval.');
      } else if (currentUser.role === 'Admin') {
        updatedTask = await taskService.adminApprove(task.id);
        alert('Task approved successfully!');
      }

      if (updatedTask) {
        setCurrentTask(updatedTask);
        setLocalStatus(updatedTask.status);
      }

      // Refresh parent list
      window.location.reload();
    } catch (error: any) {
      console.error('Failed to approve task:', error);
      alert(error.response?.data?.message || 'Failed to approve task. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      alert('Please provide a rejection reason.');
      return;
    }

    setIsSaving(true);
    try {
      let updatedTask;
      if (currentUser.role === 'PlantManager' || currentUser.role === 'Plant Manager') {
        updatedTask = await taskService.plantManagerReject(task.id, rejectionReason);
        alert('Task rejected and sent back to submitter.');
      } else if (currentUser.role === 'Admin') {
        updatedTask = await taskService.adminReject(task.id, rejectionReason);
        alert('Task rejected and sent back to Plant Manager and submitter.');
      }

      if (updatedTask) {
        setCurrentTask(updatedTask);
        setLocalStatus(updatedTask.status);
      }

      setShowRejectModal(false);
      setRejectionReason('');

      // Refresh parent list
      window.location.reload();
    } catch (error: any) {
      console.error('Failed to reject task:', error);
      alert(error.response?.data?.message || 'Failed to reject task. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 sticky top-0 bg-white z-10">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="text-gray-900 mb-2">{task.title}</h2>
              <div className="flex items-center gap-2">
                <span className={`text-xs px-2 py-1 rounded border ${task.priority === 'High' ? 'text-red-600 bg-red-50 border-red-200' :
                  task.priority === 'Medium' ? 'text-orange-600 bg-orange-50 border-orange-200' :
                    'text-green-600 bg-green-50 border-green-200'
                  }`}>
                  {task.priority} Priority
                </span>
                <span className="text-xs px-2 py-1 rounded bg-blue-50 text-blue-600 border border-blue-200">
                  {task.type}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {(currentUser.role === 'Admin' ||
                currentUser.role === 'PlantManager' ||
                currentUser.role === 'Plant Manager' ||
                currentUser.role === 'MechanicalEngineer' ||
                currentUser.role === 'Mechanical Engineer' ||
                currentUser.role === 'ProcessEngineer' ||
                currentUser.role === 'Process Engineer' ||
                currentUser.role === 'LabEngineer' ||
                currentUser.role === 'Lab Engineer') && (
                  <button
                    onClick={onEdit}
                    className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                    title="Edit Task"
                  >
                    <Edit2 className="w-5 h-5" />
                  </button>
                )}
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Description */}
          <div>
            <h3 className="text-gray-900 mb-2">Description</h3>
            <p className="text-gray-600">{task.description}</p>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500 mb-1">Status</p>
              {canModify && !['SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager', 'ApprovedByAdmin'].includes(currentTask.status) ? (
                <select
                  value={localStatus}
                  onChange={(e) => handleStatusChangeLocal(e.target.value as Task['status'])}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm w-full"
                >
                  <option value="Pending">Pending</option>
                  <option value="InProgress">In Progress</option>
                  <option value="Completed" disabled={!allChecklistItemsCompleted && !!checklist}>
                    Completed {(!allChecklistItemsCompleted && !!checklist) && '(Complete checklist first)'}
                  </option>
                  {['PlantManager', 'Plant Manager'].includes(currentUser.role) && <option value="Verified">Verified</option>}
                </select>
              ) : (
                <div className="flex items-center gap-2">
                  <p className="text-gray-900">{currentTask.status}</p>
                  {currentTask.submissionCount > 1 && (
                    <span className="text-xs px-2 py-1 rounded bg-orange-100 text-orange-700 border border-orange-200">
                      Re-submitted
                    </span>
                  )}
                </div>
              )}
            </div>

            <div>
              <p className="text-sm text-gray-500 mb-1">Due Date</p>
              <p className="text-gray-900">{new Date(task.dueDate).toLocaleDateString()}</p>
            </div>

            <div>
              <p className="text-sm text-gray-500 mb-1">Assigned To</p>
              <p className="text-gray-900">
                {task.assignedTo && task.assignedTo !== task.assignedToRole
                  ? `${task.assignedTo} (${task.assignedToRole})`
                  : task.assignedToRole}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500 mb-1">Created By</p>
              <p className="text-gray-900">{task.createdBy}</p>
            </div>

            <div>
              <p className="text-sm text-gray-500 mb-1">Created on</p>
              <p className="text-gray-900">{new Date(task.createdAt).toLocaleDateString()}</p>
            </div>

            <div>
              <p className="text-sm text-gray-500 mb-1">Task Type</p>
              <p className="text-gray-900">{task.type}</p>
            </div>

            {task.type === 'Recurring' && (
              <div>
                <p className="text-sm text-gray-500 mb-1">Recurrence Pattern</p>
                <p className="text-gray-900">{task.recurrence}</p>
              </div>
            )}

            {task.completedAt && (
              <div>
                <p className="text-sm text-gray-500 mb-1">Completed At</p>
                <p className="text-gray-900">{new Date(task.completedAt).toLocaleString()}</p>
              </div>
            )}
          </div>

          {/* Rejection Reason Display */}
          {(currentTask.plantManagerRejectionReason || currentTask.adminRejectionReason) && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <h3 className="text-red-900 font-semibold mb-2">Rejection Reason</h3>
              <p className="text-red-700">
                {currentTask.adminRejectionReason || currentTask.plantManagerRejectionReason}
              </p>
              {currentTask.status === 'RejectedByPlantManager' || currentTask.status === 'RejectedByAdmin' ? (
                <p className="text-sm text-red-600 mt-2">
                  Please make necessary changes and re-submit the task.
                </p>
              ) : null}
            </div>
          )}

          {/* Checklist */}
          {checklist && (
            <div>
              <h3 className="text-gray-900 mb-3">Acceptance Criteria Checklist</h3>
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm text-gray-600">{checklist.name}</p>
                  <span className="text-sm text-gray-600">
                    {checklist.items.filter((i: any) => i.completed).length} / {checklist.items.length} completed
                  </span>
                </div>
                {checklist.items.map((item: any) => (
                  <div key={item.id}>
                    <label className="flex items-start gap-3 p-2 hover:bg-white rounded cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => handleChecklistItemToggle(item.id)}
                        disabled={!canModify || isTaskLocked}
                        className="mt-1"
                      />
                      <span className={`flex-1 text-sm ${item.completed ? 'line-through text-gray-500' : 'text-gray-700'}`}>
                        {item.text || 'Unnamed Item'}
                        {item.isRequired && <span className="text-red-500 ml-1">*</span>}
                      </span>
                    </label>

                    {/* Expense and Employee Logic */}
                    {canModify && !['Employee'].includes(currentUser.role) && (
                      <div className="ml-8 mt-2 space-y-3">
                        <div className="flex items-center gap-3">
                          {/* Assigned Employees */}
                          <div className="relative">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => !isTaskLocked && setEmployeeSelectorItem(employeeSelectorItem === item.id ? null : item.id)}
                                disabled={isTaskLocked}
                                className={`flex items-center gap-1.5 px-2 py-1 text-xs rounded border transition-colors ${isTaskLocked
                                  ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed'
                                  : 'bg-blue-50 text-blue-600 border-blue-200 hover:bg-blue-100'
                                  }`}
                                title="Assign Employees"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Assign Employees</span>
                              </button>

                              {/* Display selected employees */}
                              <div className="flex flex-wrap gap-1">
                                {item.assignedEmployees?.map((emp: any) => (
                                  <span key={emp.id} className="text-xs px-2 py-0.5 bg-gray-100 text-gray-700 rounded border border-gray-200">
                                    {emp.name}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Employee Selector Dropdown */}
                            {employeeSelectorItem === item.id && (
                              <div className="absolute top-full left-0 mt-1 w-64 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-48 overflow-y-auto">
                                <div className="p-2 sticky top-0 bg-white border-b border-gray-100 flex justify-between items-center">
                                  <span className="text-xs font-semibold text-gray-600">Select Employees</span>
                                  <button onClick={() => setEmployeeSelectorItem(null)}><X className="w-3 h-3 text-gray-400" /></button>
                                </div>
                                <div className="p-1 space-y-1">
                                  {employees.length > 0 ? employees.map((emp) => {
                                    const isChecked = item.assignedEmployees?.some((e: any) => e.id === emp.id) || false;
                                    return (
                                      <label key={emp.id} className="flex items-center gap-2 px-2 py-1.5 hover:bg-gray-50 rounded cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={isChecked}
                                          onChange={() => handleEmployeeToggle(item.id, emp.id)}
                                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-3 h-3"
                                        />
                                        <span className="text-sm text-gray-700">{emp.name}</span>
                                      </label>
                                    );
                                  }) : (
                                    <div className="p-2 text-xs text-gray-500 text-center">No employees found</div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Expense Fields */}
                        {item.completed && (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-gray-600 font-medium w-20">Expense (₹):</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.expenseAmount !== undefined && item.expenseAmount !== null ? item.expenseAmount : ''}
                                onChange={(e) => handleExpenseChange(item.id, e.target.value)}
                                className="w-32 pl-2 pr-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                placeholder="0.00"
                                disabled={isTaskLocked}
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-gray-600 font-medium w-16">Details:</span>
                              <textarea
                                value={item.expenseDescription || ''}
                                onChange={(e) => handleDescriptionChange(item.id, e.target.value)}
                                rows={2}
                                className="flex-1 w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                placeholder="Description of expense..."
                                disabled={isTaskLocked}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}

                {/* Total Expense - Show only if there are expense amounts */}
                {currentUser.role !== 'Employee' && (() => {
                  const totalExpense = checklist.items.reduce((sum: number, item: any) => {
                    const amount = item.expenseAmount !== undefined && item.expenseAmount !== null
                      ? parseFloat(item.expenseAmount)
                      : 0;
                    return sum + amount;
                  }, 0);

                  // Only show if there's at least one expense entered
                  const hasExpenses = checklist.items.some((item: any) =>
                    item.expenseAmount !== undefined && item.expenseAmount !== null && item.expenseAmount > 0
                  );

                  if (!hasExpenses) return null;

                  return (
                    <div className="mt-4 pt-4 border-t border-gray-300">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-gray-700">Total Expense:</span>
                        <span className="text-lg font-bold text-blue-600">
                          ₹{totalExpense.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Attachments */}
          <div>
            <h3 className="text-gray-900 mb-3">Attachments</h3>

            {attachments.length > 0 && (
              <div className="grid grid-cols-2 gap-3 mb-4">
                {attachments.map((file) => (
                  <div
                    key={file.id}
                    className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200 group"
                  >
                    <a
                      href={`http://localhost:5000/uploads/${file.filePath}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center gap-3 min-w-0 hover:opacity-80 transition-opacity"
                    >
                      <FileText className="w-8 h-8 text-blue-500 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{file.fileName}</p>
                        <p className="text-xs text-gray-500">
                          {(file.fileSize / 1024).toFixed(1)} KB • {new Date(file.uploadedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </a>
                    {canModify && (
                      <button
                        onClick={(e) => handleDeleteAttachment(e, file.id)}
                        className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                        title="Delete attachment"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Upload photos or documents</p>
              <input
                type="file"
                id="file-upload"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isUploading}
              />
              <label
                htmlFor="file-upload"
                className={`text-sm text-blue-600 hover:text-blue-700 mt-2 cursor-pointer inline-block ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                {isUploading ? 'Uploading...' : 'Browse files'}
              </label>
            </div>
          </div>
        </div>

        {/* Actions */}
        {canModify && (
          <div className="p-6 border-t border-gray-200 flex items-center justify-between gap-3">
            <div>
              {/* Hide Delete button when task is in approval workflow or rejected */}
              {(currentUser.role === 'Admin' || (task.createdById && task.createdById === currentUser.id)) &&
                !['SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager', 'ApprovedByAdmin'].includes(currentTask.status) &&
                currentTask.status !== 'RejectedByPlantManager' &&
                currentTask.status !== 'RejectedByAdmin' && (
                  <button
                    onClick={() => onDelete(task.id)}
                    className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    Delete Task
                  </button>
                )}
            </div>
            <div className="flex items-center gap-3">

              {/* Submit button for Engineers when task is Completed or Rejected */}
              {['ProcessEngineer', 'Process Engineer', 'MechanicalEngineer', 'Mechanical Engineer', 'LabEngineer', 'Lab Engineer'].includes(currentUser.role) &&
                (localStatus === 'Completed' || currentTask.status === 'RejectedByPlantManager' || currentTask.status === 'RejectedByAdmin') && (
                  <button
                    onClick={handleSubmitForApproval}
                    disabled={isSubmitting || !allChecklistItemsCompleted}
                    className={`px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors ${isSubmitting || !allChecklistItemsCompleted ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                  >
                    {isSubmitting ? 'Submitting...' : 'Submit for Approval'}
                  </button>
                )}

              {/* Save Changes button - only show if not in approval workflow */}
              {hasChanges && !['SubmittedToPlantManager', 'SubmittedToAdmin', 'ApprovedByPlantManager', 'ApprovedByAdmin'].includes(currentTask.status) && (
                <button
                  onClick={() => handleSaveChanges()}
                  disabled={isSaving}
                  className={`px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors ${isSaving ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Plant Manager Approval Actions */}
        {['PlantManager', 'Plant Manager'].includes(currentUser.role) && currentTask.status === 'SubmittedToPlantManager' && (
          <div className="p-6 border-t border-gray-200 flex items-center justify-end gap-3">
            <button
              onClick={() => setShowRejectModal(true)}
              disabled={isSaving}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Reject
            </button>
            <button
              onClick={handleApprove}
              disabled={isSaving}
              className={`px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors ${isSaving ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isSaving ? 'Approving...' : 'Approve'}
            </button>
          </div>
        )}

        {/* Admin Approval Actions */}
        {currentUser.role === 'Admin' && currentTask.status === 'SubmittedToAdmin' && (
          <div className="p-6 border-t border-gray-200 flex items-center justify-end gap-3">
            <button
              onClick={() => setShowRejectModal(true)}
              disabled={isSaving}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Reject
            </button>
            <button
              onClick={handleApprove}
              disabled={isSaving}
              className={`px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors ${isSaving ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {isSaving ? 'Approving...' : 'Approve'}
            </button>
          </div>
        )}



        {/* Debug Info - Remove after fixing */}
        {/* <div className="p-4 bg-gray-100 text-xs text-gray-500 border-t border-gray-200">
          <p>Debug Info:</p>
          <p>Task ID: {task.id}</p>
          <p>Checklist ID: {task.checklistId || 'None'}</p>
          <p>Has Checklist State: {checklist ? 'Yes' : 'No'}</p>
          {checklist && <p>Checklist Name: {checklist.name}</p>}
        </div> */}
      </div>

      {/* Rejection Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Reject Task</h3>
            <p className="text-sm text-gray-600 mb-4">
              Please provide a reason for rejecting this task:
            </p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
              rows={4}
              placeholder="Enter rejection reason..."
            />
            <div className="flex items-center justify-end gap-3 mt-4">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectionReason('');
                }}
                className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={!rejectionReason.trim() || isSaving}
                className={`px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors ${!rejectionReason.trim() || isSaving ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
              >
                {isSaving ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
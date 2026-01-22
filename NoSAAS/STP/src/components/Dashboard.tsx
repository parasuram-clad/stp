import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User } from '../App';
import { taskService } from '../services/taskService';
import { expenseService } from '../services/expenseService';
import { CheckCircle, Clock, AlertCircle, TrendingUp, Activity, DollarSign, Wrench, Gauge, Send } from 'lucide-react';

interface DashboardProps {
  currentUser: User;
}

export default function Dashboard({ currentUser }: DashboardProps) {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalTasks: 0,
    completedTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    overdueTasks: 0,
    pendingExpenses: 0,
    totalExpenseAmount: 0,
    approvedExpenseAmount: 0,
    submittedTasks: 0,
    approvedByAdminTasks: 0,
    approvedByPlantManagerTasks: 0,
    submittedToAdminTasks: 0,
    submittedToPlantManagerTasks: 0
  });

  const [recentTasks, setRecentTasks] = useState<any[]>([]);
  const [recentExpenses, setRecentExpenses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [taskStats, expenseStats, tasks, expenses] = await Promise.all([
          taskService.getTaskStats(),
          expenseService.getExpenseStats(),
          taskService.getAllTasks(),
          expenseService.getAllExpenses()
        ]);

        setStats({
          totalTasks: taskStats.total,
          completedTasks: taskStats.completed,
          pendingTasks: taskStats.pending,
          inProgressTasks: taskStats.inProgress,
          overdueTasks: taskStats.overdue,
          pendingExpenses: expenseStats.pending,
          totalExpenseAmount: expenseStats.totalAmount,
          approvedExpenseAmount: expenseStats.approvedAmount,
          submittedTasks: taskStats.submitted,
          approvedByAdminTasks: taskStats.approvedByAdmin,
          approvedByPlantManagerTasks: taskStats.approvedByPlantManager,
          submittedToAdminTasks: taskStats.submittedToAdmin,
          submittedToPlantManagerTasks: taskStats.submittedToPlantManager
        });

        // Filter out ApprovedByAdmin and Sort: Due Date ASC, then Created Date ASC
        const processedTasks = tasks
          .filter((t: any) => t.status !== 'ApprovedByAdmin')
          .sort((a: any, b: any) => {
            const dateA = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
            const dateB = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
            if (dateA !== dateB) return dateA - dateB;
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          });

        setRecentTasks(processedTasks.slice(0, 5));
        setRecentExpenses(expenses.slice(0, 3));
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Completed':
      case 'Verified':
        return 'text-green-400 bg-green-500/10 border border-green-500/20';
      case 'In Progress':
        return 'text-blue-400 bg-blue-500/10 border border-blue-500/20';
      case 'Pending':
        return 'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20';
      default:
        return 'text-gray-400 bg-gray-500/10 border border-gray-500/20';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'High':
        return 'text-red-400 bg-red-500/10 border border-red-500/20';
      case 'Medium':
        return 'text-orange-400 bg-orange-500/10 border border-orange-500/20';
      case 'Low':
        return 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20';
      default:
        return 'text-gray-400 bg-gray-500/10 border border-gray-500/20';
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-6">
        <h2 className="text-gray-100 mb-1">Control Center</h2>
        <p className="text-gray-400">Plant Operations Dashboard • {currentUser.name}</p>
      </div>

      {/* Row 1: Financial & Urgency */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Total Expenses */}
        <div className="bg-gradient-to-br from-[#1a1f2e] to-[#252b3b] p-6 rounded-lg border border-purple-500/20">
          <div className="flex items-center justify-between mb-2">
            <p className="text-purple-400 text-sm">Total Expenses</p>
            <DollarSign className="w-5 h-5 text-purple-500" />
          </div>
          <p className="text-purple-100">₹{stats.totalExpenseAmount.toLocaleString()}</p>
          <p className="text-xs text-purple-500/70 mt-1">All requests</p>
        </div>

        {/* Approved Amount */}
        <div className="bg-gradient-to-br from-[#1a1f2e] to-[#252b3b] p-6 rounded-lg border border-green-500/20">
          <div className="flex items-center justify-between mb-2">
            <p className="text-green-400 text-sm">Approved Amount</p>
            <TrendingUp className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-green-100">₹{stats.approvedExpenseAmount.toLocaleString()}</p>
          <p className="text-xs text-green-500/70 mt-1">This period</p>
        </div>

        {/* Pending Approvals */}
        <div className="bg-gradient-to-br from-[#1a1f2e] to-[#252b3b] p-6 rounded-lg border border-yellow-500/20">
          <div className="flex items-center justify-between mb-2">
            <p className="text-yellow-400 text-sm">Pending Approvals</p>
            <Gauge className="w-5 h-5 text-yellow-500" />
          </div>
          <p className="text-yellow-100">{stats.submittedTasks}</p>
          <p className="text-xs text-yellow-500/70 mt-1">Tasks awaiting approval</p>
        </div>

        {/* Overdue */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-red-500/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">Overdue</p>
            <AlertCircle className="w-5 h-5 text-red-500" />
          </div>
          <p className="text-gray-100">{stats.overdueTasks}</p>
          <p className="text-xs text-gray-500 mt-1">Needs attention</p>
        </div>
      </div>

      {/* Row 2: Workflow Status - High Level */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Total Tasks */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-[#ff6b35]/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">Total Tasks</p>
            <Activity className="w-5 h-5 text-[#ff6b35]" />
          </div>
          <p className="text-gray-100">{stats.totalTasks}</p>
          <p className="text-xs text-gray-500 mt-1">Active in system</p>
        </div>

        {/* Approved by Admin */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-purple-500/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">Approved by Admin</p>
            <CheckCircle className="w-5 h-5 text-purple-500" />
          </div>
          <p className="text-gray-100">{stats.approvedByAdminTasks}</p>
          <p className="text-xs text-gray-500 mt-1">Admin approved</p>
        </div>

        {/* Submitted to Admin */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-indigo-500/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">Submitted to Admin</p>
            <Send className="w-5 h-5 text-indigo-500" />
          </div>
          <p className="text-gray-100">{stats.submittedToAdminTasks}</p>
          <p className="text-xs text-gray-500 mt-1">Waiting for Admin</p>
        </div>

        {/* Submitted to Plant Manager */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-pink-500/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">Submitted to PlantManager</p>
            <Send className="w-5 h-5 text-pink-500" />
          </div>
          <p className="text-gray-100">{stats.submittedToPlantManagerTasks}</p>
          <p className="text-xs text-gray-500 mt-1">Waiting for PM</p>
        </div>
      </div>

      {/* Row 3: Operational Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {/* Completed */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-green-500/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">Completed</p>
            <CheckCircle className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-gray-100">{stats.completedTasks}</p>
          <p className="text-xs text-gray-500 mt-1">{stats.totalTasks > 0 ? ((stats.completedTasks / stats.totalTasks) * 100).toFixed(0) : 0}% completion rate</p>
        </div>

        {/* In Progress */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-blue-500/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">In Progress</p>
            <Wrench className="w-5 h-5 text-blue-500" />
          </div>
          <p className="text-gray-100">{stats.inProgressTasks}</p>
          <p className="text-xs text-gray-500 mt-1">Currently active</p>
        </div>

        {/* Pending */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-yellow-500/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">Pending</p>
            <Clock className="w-5 h-5 text-yellow-500" />
          </div>
          <p className="text-gray-100">{stats.pendingTasks}</p>
          <p className="text-xs text-gray-500 mt-1">Awaiting action</p>
        </div>

        {/* Approved by Plant Manager */}
        <div className="bg-[#1a1f2e] p-6 rounded-lg border border-white/10 hover:border-teal-500/30 transition-colors">
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-400 text-sm">Approved by PlantManager</p>
            <CheckCircle className="w-5 h-5 text-teal-500" />
          </div>
          <p className="text-gray-100">{stats.approvedByPlantManagerTasks}</p>
          <p className="text-xs text-gray-500 mt-1">PM approved</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Tasks */}
        <div className="bg-[#1a1f2e] rounded-lg border border-white/10">
          <div className="p-6 border-b border-white/10">
            <h3 className="text-gray-100">Recent Tasks</h3>
          </div>
          <div className="divide-y divide-white/5">
            {recentTasks.map(task => (
              <div key={task.id} className="p-4 hover:bg-white/5 transition-colors">
                <div className="flex items-start justify-between mb-2">
                  <h4 className="text-gray-200 text-sm">{task.title}</h4>
                  <span className={`text-xs px-2 py-1 rounded ${getPriorityColor(task.priority)}`}>
                    {task.priority}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">Due: {new Date(task.dueDate).toLocaleDateString()}</span>
                  <span className={`px-2 py-1 rounded ${getStatusColor(task.status)}`}>
                    {task.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Expenses */}
        <div className="bg-[#1a1f2e] rounded-lg border border-white/10">
          <div className="p-6 border-b border-white/10">
            <h3 className="text-gray-100">Recent Expense Requests</h3>
          </div>
          <div className="divide-y divide-white/5">
            {recentExpenses.map(expense => (
              <div key={expense.id} className="p-4 hover:bg-white/5 transition-colors">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h4 className="text-gray-200 text-sm">{expense.description}</h4>
                    <p className="text-xs text-gray-500 mt-1">{expense.taskTitle}</p>
                  </div>
                  <p className="text-gray-100 ml-3">₹{Number(expense.amount).toLocaleString()}</p>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">By: {expense.requestedBy}</span>
                  <span className={`px-2 py-1 rounded ${expense.status === 'Approved' ? 'text-green-400 bg-green-500/10 border border-green-500/20' :
                    expense.status === 'Rejected' ? 'text-red-400 bg-red-500/10 border border-red-500/20' :
                      'text-yellow-400 bg-yellow-500/10 border border-yellow-500/20'
                    }`}>
                    {expense.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      {/* Quick Actions */}
      {(currentUser.role === 'Admin' ||
        currentUser.role === 'PlantManager' ||
        currentUser.role === 'Plant Manager' ||
        currentUser.role === 'ProcessEngineer' ||
        currentUser.role === 'Process Engineer' ||
        currentUser.role === 'MechanicalEngineer' ||
        currentUser.role === 'Mechanical Engineer' ||
        currentUser.role === 'LabEngineer' ||
        currentUser.role === 'Lab Engineer') && (
          <div className="mt-6 bg-[#1a1f2e] rounded-lg border border-white/10 p-6">
            <h3 className="text-gray-100 mb-4">Quick Actions</h3>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/tasks', { state: { action: 'create' } })}
                className="px-4 py-2 bg-gradient-to-r from-[#ff6b35] to-[#ff8c5a] text-white rounded-lg hover:shadow-lg hover:shadow-[#ff6b35]/20 transition-all"
              >
                Create New Task
              </button>
              {(currentUser.role === 'Admin' || currentUser.role === 'PlantManager' || currentUser.role === 'Plant Manager') && (
                <>
                  <button
                    onClick={() => navigate('/reports')}
                    className="px-4 py-2 border border-white/20 text-gray-300 rounded-lg hover:bg-white/5 transition-colors"
                  >
                    Generate Report
                  </button>
                  <button
                    onClick={() => navigate('/scada')}
                    className="px-4 py-2 border border-white/20 text-gray-300 rounded-lg hover:bg-white/5 transition-colors"
                  >
                    Sync SCADA Data
                  </button>
                </>
              )}
            </div>
          </div>
        )}
    </div>
  );
}
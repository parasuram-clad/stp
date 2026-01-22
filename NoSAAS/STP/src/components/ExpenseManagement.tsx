import { useState, useEffect } from 'react';
import { User } from '../App';
import { expenseService } from '../services/expenseService';
import { taskService } from '../services/taskService';
import { DollarSign, Filter, Search, Calendar, CheckCircle, XCircle, Clock, Upload, FileText, Trash2, Eye, User as UserIcon, ClipboardList } from 'lucide-react';

interface ExpenseManagementProps {
    currentUser: User;
}


interface Expense {
    id: string;
    description: string;
    taskId?: string;
    taskTitle?: string;
    taskStatus?: string;
    taskCreatedAt?: string;
    taskDueDate?: string;
    amount: number;
    status: 'Pending' | 'Approved' | 'Rejected';
    requestedBy?: string;
    requestedById?: string;
    requestedAt: string;
    approvedBy?: string;
    approvedAt?: string;
    rejectionReason?: string;
    documents?: any[];
}

// Helper functions
const getStatusIcon = (status: string) => {
    switch (status) {
        case 'Approved':
            return <CheckCircle className="w-4 h-4" />;
        case 'Rejected':
            return <XCircle className="w-4 h-4" />;
        case 'Pending':
            return <Clock className="w-4 h-4" />;
        default:
            return null;
    }
};

const getStatusColor = (status: string) => {
    switch (status) {
        case 'Approved':
            return 'text-green-600 bg-green-50';
        case 'Rejected':
            return 'text-red-600 bg-red-50';
        case 'Pending':
            return 'text-yellow-600 bg-yellow-50';
        default:
            return 'text-gray-600 bg-gray-50';
    }
};

// Helper functions for task status
const getTaskStatusColor = (status: string) => {
    switch (status) {
        case 'Completed':
        case 'ApprovedByAdmin':
        case 'ApprovedByPlantManager':
        case 'Verified':
            return 'bg-green-100 text-green-800 border-green-200';
        case 'InProgress':
        case 'SubmittedToPlantManager':
        case 'SubmittedToAdmin':
            return 'bg-blue-100 text-blue-800 border-blue-200';
        case 'Pending':
            return 'bg-yellow-100 text-yellow-800 border-yellow-200';
        case 'RejectedByPlantManager':
        case 'RejectedByAdmin':
            return 'bg-red-100 text-red-800 border-red-200';
        default:
            return 'bg-gray-100 text-gray-800 border-gray-200';
    }
};

const formatTaskStatus = (status: string) => {
    return status.replace(/([A-Z])/g, ' $1').trim();
};

export default function ExpenseManagement({ currentUser }: ExpenseManagementProps) {
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [filteredExpenses, setFilteredExpenses] = useState<Expense[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterStatus, setFilterStatus] = useState('all');
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
    const [showDetails, setShowDetails] = useState(false);
    const [selectedTask, setSelectedTask] = useState<any | null>(null);
    const [showTaskDetails, setShowTaskDetails] = useState(false);
    const [loadingTask, setLoadingTask] = useState(false);

    useEffect(() => {
        fetchExpenses();
    }, []);

    useEffect(() => {
        let filtered = expenses;

        if (searchTerm) {
            filtered = filtered.filter(expense =>
                expense.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                expense.taskTitle?.toLowerCase().includes(searchTerm.toLowerCase())
            );
        }

        if (filterStatus !== 'all') {
            filtered = filtered.filter(expense =>
                expense.status === filterStatus ||
                expense.taskStatus === filterStatus
            );
        }

        setFilteredExpenses(filtered);
    }, [searchTerm, filterStatus, expenses]);

    const fetchExpenses = async () => {
        try {
            setIsLoading(true);
            const data = await expenseService.getAllExpenses();
            setExpenses(data);
        } catch (error) {
            console.error('Failed to fetch expenses:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleCreateExpense = async (expenseData: any) => {
        try {
            await expenseService.createExpense(expenseData);
            fetchExpenses();
            setShowCreateForm(false);
        } catch (error) {
            console.error('Failed to create expense:', error);
            alert('Failed to create expense. Please try again.');
        }
    };

    const handleApprove = async (expenseId: string) => {
        if (!confirm('Are you sure you want to approve this expense?')) return;

        try {
            await expenseService.approveExpense(expenseId);
            fetchExpenses();
            setShowDetails(false);
            setSelectedExpense(null);
        } catch (error) {
            console.error('Failed to approve expense:', error);
            alert('Failed to approve expense. Please try again.');
        }
    };

    const handleReject = async (expenseId: string, reason: string) => {
        if (!reason.trim()) {
            alert('Please provide a rejection reason.');
            return;
        }

        try {
            await expenseService.rejectExpense(expenseId, reason);
            fetchExpenses();
            setShowDetails(false);
            setSelectedExpense(null);
        } catch (error) {
            console.error('Failed to reject expense:', error);
            alert('Failed to reject expense. Please try again.');
        }
    };

    const handleViewTask = async (taskId: string) => {
        try {
            setLoadingTask(true);
            const task = await taskService.getTask(taskId);
            setSelectedTask(task);
            setShowTaskDetails(true);
        } catch (error) {
            console.error('Failed to fetch task details:', error);
            alert('Failed to load task details. Please try again.');
        } finally {
            setLoadingTask(false);
        }
    };

    const canApprove = currentUser.role === 'Admin' || currentUser.role === 'PlantManager';

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-gray-100">Expense Management</h2>
                    <p className="text-gray-400 mt-1">Track and manage expense requests</p>
                </div>
                {currentUser.role !== 'Employee' && (
                    <button
                        onClick={() => setShowCreateForm(true)}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        <DollarSign className="w-4 h-4" />
                        Create Expense
                    </button>
                )}
            </div>

            {/* Filters */}
            <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search expenses..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                    </div>

                    <select
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                        className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                        <option value="all">All Status</option>
                        <option value="Pending">Pending</option>
                        <option value="InProgress">In Progress</option>
                        <option value="Completed">Completed</option>
                        <option value="SubmittedToPlantManager">Submitted to Plant Manager</option>
                        <option value="RejectedByPlantManager">Rejected by Plant Manager</option>
                        <option value="SubmittedToAdmin">Submitted to Admin</option>
                        <option value="RejectedByAdmin">Rejected by Admin</option>
                        <option value="ApprovedByAdmin">Approved by Admin</option>
                        <option value="Verified">Verified</option>
                    </select>

                    <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Filter className="w-4 h-4" />
                        <span>{filteredExpenses.length} expenses</span>
                    </div>
                </div >
            </div >

            {/* Expense List */}
            < div className="space-y-3" >
                {
                    isLoading ? (
                        <div className="text-center py-12 bg-white rounded-lg border border-gray-200" >
                            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600 mx-auto mb-3"></div>
                            <p className="text-gray-600">Loading expenses...</p>
                        </div>
                    ) : (
                        <>
                            {filteredExpenses.map(expense => (
                                <div
                                    key={expense.id}
                                    className="bg-white rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow"
                                >
                                    <div className="flex items-start justify-between">
                                        <div
                                            className="flex-1 cursor-pointer"
                                            onClick={() => {
                                                if (expense.taskId) {
                                                    handleViewTask(expense.taskId);
                                                } else {
                                                    alert('This expense is not linked to any task');
                                                }
                                            }}
                                        >
                                            <div className="flex items-center gap-3 mb-2">
                                                <h3 className="text-lg font-semibold text-gray-900">
                                                    {expense.taskTitle || 'No Task Linked'}
                                                </h3>
                                                {expense.taskStatus && (
                                                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getTaskStatusColor(expense.taskStatus)}`}>
                                                        {formatTaskStatus(expense.taskStatus)}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-sm text-gray-600 mb-3">{expense.description}</p>

                                            <div className="flex items-center gap-6 text-sm">
                                                {expense.taskDueDate && (
                                                    <div className="flex items-center gap-2 text-gray-500">
                                                        <Calendar className="w-4 h-4" />
                                                        <span>Due: {new Date(expense.taskDueDate).toLocaleDateString()}</span>
                                                    </div>
                                                )}
                                                <div className="text-gray-500">
                                                    Expense: <span className="text-gray-700 font-semibold">₹{Number(expense.amount).toFixed(2)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {filteredExpenses.length === 0 && (
                                <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                                    <DollarSign className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                                    <p className="text-gray-600">No expenses found</p>
                                    <p className="text-gray-500 text-sm mt-1">Try adjusting your filters or create a new expense</p>
                                </div>
                            )}
                        </>
                    )
                }
            </div >

            {/* Create Expense Form Modal */}
            {
                showCreateForm && (
                    <CreateExpenseModal
                        onClose={() => setShowCreateForm(false)}
                        onCreate={handleCreateExpense}
                        currentUser={currentUser}
                    />
                )
            }

            {/* Task Details View Modal */}
            {
                showTaskDetails && selectedTask && (
                    <TaskDetailsViewModal
                        task={selectedTask}
                        onClose={() => {
                            setShowTaskDetails(false);
                            setSelectedTask(null);
                        }}
                    />
                )
            }
        </div >
    );
}

// Expense Details Modal Component
interface ExpenseDetailsModalProps {
    expense: Expense;
    onClose: () => void;
    onApprove: (expenseId: string) => void;
    onReject: (expenseId: string, reason: string) => void;
    currentUser: User;
    canApprove: boolean;
}

function ExpenseDetailsModal({ expense, onClose, onApprove, onReject, currentUser, canApprove }: ExpenseDetailsModalProps) {
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="p-6 border-b border-gray-200 sticky top-0 bg-white z-10">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <h2 className="text-gray-900 mb-2">{expense.description}</h2>
                            <div className="flex items-center gap-2">
                                <span className={`text-xs px-2 py-1 rounded border ${getStatusColor(expense.status)}`}>
                                    {expense.status}
                                </span>
                                {expense.taskTitle && (
                                    <span className="text-xs px-2 py-1 rounded bg-blue-50 text-blue-600 border border-blue-200">
                                        {expense.taskTitle}
                                    </span>
                                )}
                            </div>
                        </div>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Amount */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <p className="text-sm text-blue-600 mb-1">Amount</p>
                        <p className="text-2xl font-bold text-blue-900">₹{Number(expense.amount).toFixed(2)}</p>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <p className="text-sm text-gray-500 mb-1">Requested By</p>
                            <p className="text-gray-900">{expense.requestedBy}</p>
                        </div>

                        <div>
                            <p className="text-sm text-gray-500 mb-1">Requested At</p>
                            <p className="text-gray-900">{new Date(expense.requestedAt).toLocaleString()}</p>
                        </div>

                        {expense.approvedBy && (
                            <>
                                <div>
                                    <p className="text-sm text-gray-500 mb-1">Approved By</p>
                                    <p className="text-gray-900">{expense.approvedBy}</p>
                                </div>

                                <div>
                                    <p className="text-sm text-gray-500 mb-1">Approved At</p>
                                    <p className="text-gray-900">{new Date(expense.approvedAt!).toLocaleString()}</p>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Rejection Reason */}
                    {expense.rejectionReason && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                            <h3 className="text-red-900 font-semibold mb-2">Rejection Reason</h3>
                            <p className="text-red-700">{expense.rejectionReason}</p>
                        </div>
                    )}

                    {/* Documents */}
                    {expense.documents && expense.documents.length > 0 && (
                        <div>
                            <h3 className="text-gray-900 mb-3">Documents</h3>
                            <div className="grid grid-cols-2 gap-3">
                                {expense.documents.map((doc: any) => (
                                    <div key={doc.id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-200">
                                        <FileText className="w-8 h-8 text-blue-500 flex-shrink-0" />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-gray-900 truncate">{doc.fileName}</p>
                                            <p className="text-xs text-gray-500">
                                                {(doc.fileSize / 1024).toFixed(1)} KB
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="p-6 border-t border-gray-200 flex items-center justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        Close
                    </button>

                    {canApprove && expense.status === 'Pending' && (
                        <>
                            <button
                                onClick={() => setShowRejectModal(true)}
                                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                            >
                                Reject
                            </button>
                            <button
                                onClick={() => onApprove(expense.id)}
                                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                            >
                                Approve
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Rejection Modal */}
            {showRejectModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                        <h3 className="text-lg font-semibold text-gray-900 mb-4">Reject Expense</h3>
                        <p className="text-sm text-gray-600 mb-4">
                            Please provide a reason for rejecting this expense:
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
                                onClick={() => {
                                    onReject(expense.id, rejectionReason);
                                    setShowRejectModal(false);
                                }}
                                disabled={!rejectionReason.trim()}
                                className={`px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors ${!rejectionReason.trim() ? 'opacity-50 cursor-not-allowed' : ''
                                    }`}
                            >
                                Confirm Rejection
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// Create Expense Modal Component
interface CreateExpenseModalProps {
    onClose: () => void;
    onCreate: (expenseData: any) => void;
    currentUser: User;
}

function CreateExpenseModal({ onClose, onCreate, currentUser }: CreateExpenseModalProps) {
    const [formData, setFormData] = useState({
        description: '',
        amount: '',
        taskId: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onCreate({
            ...formData,
            amount: parseFloat(formData.amount),
        });
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-md w-full">
                <div className="p-6 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xl font-semibold text-gray-900">Create Expense</h2>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Description <span className="text-red-500">*</span>
                        </label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            rows={3}
                            required
                            placeholder="Enter expense description..."
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                            Amount (₹) <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={formData.amount}
                            onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            required
                            placeholder="0.00"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-4">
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
                            Create Expense
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// Task Details View Modal Component
interface TaskDetailsViewModalProps {
    task: any;
    onClose: () => void;
}

function TaskDetailsViewModal({ task, onClose }: TaskDetailsViewModalProps) {
    // Calculate total expense from checklist items
    const totalExpense = task.checklist_items?.reduce((sum: number, item: any) => {
        return sum + (parseFloat(item.expenseAmount) || 0);
    }, 0) || 0;

    // Helper function to get status badge color
    const getTaskStatusColor = (status: string) => {
        switch (status) {
            case 'Completed':
            case 'ApprovedByAdmin':
            case 'ApprovedByPlantManager':
                return 'bg-green-100 text-green-800 border-green-200';
            case 'InProgress':
            case 'SubmittedToPlantManager':
            case 'SubmittedToAdmin':
                return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'Pending':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'RejectedByPlantManager':
            case 'RejectedByAdmin':
                return 'bg-red-100 text-red-800 border-red-200';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    // Format status text for display
    const formatStatus = (status: string) => {
        return status.replace(/([A-Z])/g, ' $1').trim();
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="p-6 border-b border-gray-200 sticky top-0 bg-white z-10">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                                <ClipboardList className="w-6 h-6 text-indigo-600" />
                                <h2 className="text-2xl font-semibold text-gray-900">{task.title}</h2>
                            </div>
                            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${getTaskStatusColor(task.status)}`}>
                                {formatStatus(task.status)}
                            </span>
                        </div>
                        <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="p-6 space-y-6">
                    {/* Task Description */}
                    <div>
                        <h3 className="text-sm font-semibold text-gray-700 mb-2">Description</h3>
                        <p className="text-gray-900 bg-gray-50 p-3 rounded-lg border border-gray-200">
                            {task.description || 'No description provided'}
                        </p>
                    </div>

                    {/* Task Metadata Grid */}
                    <div className="grid grid-cols-2 gap-4">
                        {/* Created By */}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <div className="flex items-center gap-2 mb-2">
                                <UserIcon className="w-4 h-4 text-blue-600" />
                                <p className="text-sm font-semibold text-blue-900">Created By</p>
                            </div>
                            <p className="text-gray-900 font-medium">{task.createdBy || 'Unknown'}</p>
                            <p className="text-sm text-gray-600">{task.createdByRole || 'N/A'}</p>
                        </div>

                        {/* Assigned To */}
                        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                            <div className="flex items-center gap-2 mb-2">
                                <UserIcon className="w-4 h-4 text-purple-600" />
                                <p className="text-sm font-semibold text-purple-900">Assigned To</p>
                            </div>
                            <p className="text-gray-900 font-medium">{task.assignedTo || 'Unassigned'}</p>
                            <p className="text-sm text-gray-600">{task.assignedToUserRole || task.assignedToRole || 'N/A'}</p>
                        </div>

                        {/* Task Type & Priority */}
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                            <p className="text-sm font-semibold text-gray-700 mb-2">Task Type</p>
                            <p className="text-gray-900">{task.type === 'OneTime' ? 'One-Time' : task.type}</p>
                        </div>

                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                            <p className="text-sm font-semibold text-gray-700 mb-2">Priority</p>
                            <span className={`inline-flex px-2 py-1 rounded text-sm font-medium ${task.priority === 'High' ? 'bg-red-100 text-red-800' :
                                task.priority === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                                    'bg-green-100 text-green-800'
                                }`}>
                                {task.priority}
                            </span>
                        </div>

                        {/* Due Date */}
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                            <p className="text-sm font-semibold text-gray-700 mb-2">Due Date</p>
                            <p className="text-gray-900">{new Date(task.dueDate).toLocaleDateString()}</p>
                        </div>

                        {/* Created At */}
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                            <p className="text-sm font-semibold text-gray-700 mb-2">Created At</p>
                            <p className="text-gray-900">{new Date(task.createdAt).toLocaleDateString()}</p>
                        </div>
                    </div>

                    {/* Checklist Items with Expenses */}
                    {task.checklist_items && task.checklist_items.length > 0 && (
                        <div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-3">Acceptance Criteria Checklist</h3>
                            <div className="space-y-2">
                                {task.checklist_items.map((item: any, index: number) => {
                                    const expenseAmount = parseFloat(item.expenseAmount) || 0;

                                    return (
                                        <div
                                            key={item.id}
                                            className="flex items-center justify-between p-3 bg-gray-50 border border-gray-200 rounded-lg"
                                        >
                                            <div className="flex items-center gap-3 flex-1">
                                                <div className={`flex-shrink-0 w-5 h-5 rounded border-2 flex items-center justify-center ${item.completed
                                                    ? 'bg-green-500 border-green-500'
                                                    : 'bg-white border-gray-300'
                                                    }`}>
                                                    {item.completed && (
                                                        <CheckCircle className="w-4 h-4 text-white" />
                                                    )}
                                                </div>
                                                <div className="flex-1">
                                                    <p className={`text-sm ${item.completed ? 'text-gray-600 line-through' : 'text-gray-900'}`}>
                                                        {item.text || 'Checklist item'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 ml-4">
                                                <span className="text-sm font-semibold text-gray-900 min-w-[80px] text-right">
                                                    ₹{expenseAmount.toFixed(4)}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Total Expense */}
                    <div className="bg-indigo-50 border-2 border-indigo-300 rounded-lg p-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-indigo-900">Total Expense</h3>
                            <p className="text-2xl font-bold text-indigo-900">₹{totalExpense.toFixed(4)}</p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-6 border-t border-gray-200 flex items-center justify-end">
                    <button
                        onClick={onClose}
                        className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}

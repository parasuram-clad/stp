import { useState, useEffect } from 'react';
import { User, UserRole, formatRole } from '../App';
import { Users, Plus, Edit2, UserX, UserCheck, Shield, Search, ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import { userService } from '../services/userService';

interface UserManagementProps {
  currentUser: User;
}

export default function UserManagement({ currentUser }: UserManagementProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [viewUser, setViewUser] = useState<User | null>(null);
  const [filterRole, setFilterRole] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const filters: any = {
        page,
        limit: itemsPerPage,
        role: filterRole !== 'all' ? filterRole : undefined,
        isActive: filterStatus !== 'all' ? filterStatus === 'active' : undefined,
        search: searchQuery || undefined
      };

      const data = await userService.getAllUsers(filters);
      setUsers(data.users);
      setTotalPages(data.pagination.pages);
      setTotalUsers(data.pagination.total);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [page, filterRole, filterStatus, searchQuery, itemsPerPage]);

  const handleCreateUser = async (newUser: any) => {
    try {
      await userService.createUser(newUser);
      fetchUsers();
      setShowCreateForm(false);
    } catch (error: any) {
      console.error('Failed to create user:', error);
      alert(error.response?.data?.message || 'Failed to create user');
    }
  };

  const handleUpdateUser = async (updatedUser: User) => {
    try {
      await userService.updateUser(updatedUser.id, updatedUser);
      fetchUsers();
      setSelectedUser(null);
    } catch (error: any) {
      console.error('Failed to update user:', error);
      alert(error.response?.data?.message || 'Failed to update user');
    }
  };

  const handleToggleStatus = async (userId: string) => {
    const user = users.find(u => u.id === userId);
    if (user) {
      try {
        await userService.updateUser(userId, { isActive: !user.isActive });
        fetchUsers();
      } catch (error) {
        console.error('Failed to toggle user status:', error);
      }
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (window.confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      try {
        await userService.deleteUser(userId);
        fetchUsers();
      } catch (error) {
        console.error('Failed to delete user:', error);
        alert('Failed to delete user');
      }
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-gray-100">User Management</h2>
          <p className="text-gray-400 mt-1">Manage users and role-based access</p>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add User
        </button>
      </div>

      {/* Filters & Search */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* Role Filter */}
          <div>
            <select
              value={filterRole}
              onChange={(e) => { setFilterRole(e.target.value); setPage(1); }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Roles</option>
              <option value="Admin">Admin</option>
              <option value="PlantManager">Plant Manager</option>
              <option value="ProcessEngineer">Process Engineer</option>
              <option value="MechanicalEngineer">Mechanical Engineer</option>
              <option value="LabEngineer">Lab Engineer</option>
              <option value="Employee">Employee</option>
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={filterStatus}
              onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          <div className="flex items-center justify-end text-sm text-gray-600 gap-4">
            <div className="flex items-center gap-2">
              <span>Rows:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setPage(1);
                }}
                className="border border-gray-300 rounded px-2 py-1 focus:ring-blue-500 focus:border-blue-500 bg-white"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
            <div>
              Total Users: {totalUsers}
            </div>
          </div>
        </div>
      </div>

      {/* User List */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-600 mx-auto mb-3"></div>
            <p className="text-gray-600">Loading users...</p>
          </div>
        ) : (
          <>
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs text-gray-600">User</th>
                  <th className="px-6 py-3 text-left text-xs text-gray-600">Email</th>
                  <th className="px-6 py-3 text-left text-xs text-gray-600">Role</th>
                  <th className="px-6 py-3 text-left text-xs text-gray-600">Status</th>
                  <th className="px-6 py-3 text-left text-xs text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {users.map(user => (
                  <tr key={user.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div
                        className="flex items-center gap-3 cursor-pointer hover:bg-blue-50/50 -m-2 p-2 rounded transition-colors"
                        onClick={() => setViewUser(user)}
                      >
                        <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                          <Users className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="text-sm text-gray-900 font-medium">{user.name}</p>
                          <p className="text-xs text-gray-500">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 px-2 py-1 bg-purple-50 text-purple-700 rounded text-xs border border-purple-200">
                        <Shield className="w-3 h-3" />
                        {formatRole(user.role)}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${user.isActive
                        ? 'bg-green-50 text-green-700 border border-green-200'
                        : 'bg-gray-50 text-gray-500 border border-gray-200'
                        }`}>
                        {user.isActive ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                        {user.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setSelectedUser(user)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="Edit user"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleToggleStatus(user.id)}
                          className={`p-2 rounded transition-colors ${user.isActive
                            ? 'text-orange-600 hover:bg-orange-50'
                            : 'text-green-600 hover:bg-green-50'
                            }`}
                          title={user.isActive ? 'Deactivate user' : 'Activate user'}
                        >
                          {user.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => handleDeleteUser(user.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Delete user"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Pagination */}
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Showing {((page - 1) * itemsPerPage) + 1} to {Math.min(page * itemsPerPage, totalUsers)} of {totalUsers} results
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-sm text-gray-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}

        {!isLoading && users.length === 0 && (
          <div className="text-center py-12">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">No users found</p>
          </div>
        )}
      </div>

      {/* Permission Matrix */}
      <div className="mt-6 bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-gray-900 mb-4">Role Permission Matrix</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left text-gray-700">Module</th>
                <th className="px-4 py-2 text-center text-gray-700">Admin</th>
                <th className="px-4 py-2 text-center text-gray-700">Plant Manager</th>
                <th className="px-4 py-2 text-center text-gray-700">Process Eng.</th>
                <th className="px-4 py-2 text-center text-gray-700">Mechanical Eng.</th>
                <th className="px-4 py-2 text-center text-gray-700">Lab Eng.</th>
                <th className="px-4 py-2 text-center text-gray-700">Employee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              <tr>
                <td className="px-4 py-2 text-gray-700">Dashboard</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">✓</td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-gray-700">Task Management</td>
                <td className="px-4 py-2 text-center">✓ Full</td>
                <td className="px-4 py-2 text-center">✓ Full</td>
                <td className="px-4 py-2 text-center">✓ Assigned</td>
                <td className="px-4 py-2 text-center">✓ Assigned</td>
                <td className="px-4 py-2 text-center">✓ Assigned</td>
                <td className="px-4 py-2 text-center">✓ Limited</td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-gray-700">Checklists</td>
                <td className="px-4 py-2 text-center">✓ Create/Edit</td>
                <td className="px-4 py-2 text-center">✓ Create/Edit</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-gray-700">Expense Management</td>
                <td className="px-4 py-2 text-center">✓ Full</td>
                <td className="px-4 py-2 text-center">✓ Approve</td>
                <td className="px-4 py-2 text-center">✓ Request</td>
                <td className="px-4 py-2 text-center">✓ Request</td>
                <td className="px-4 py-2 text-center">✓ Request</td>
                <td className="px-4 py-2 text-center">✓ Create Only</td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-gray-700">Reports</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-gray-700">User Management</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
              </tr>
              <tr>
                <td className="px-4 py-2 text-gray-700">SCADA Integration</td>
                <td className="px-4 py-2 text-center">✓</td>
                <td className="px-4 py-2 text-center">✓ View</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
                <td className="px-4 py-2 text-center">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Create/Edit User Form */}
      {(showCreateForm || selectedUser) && (
        <UserForm
          user={selectedUser || undefined}
          onClose={() => {
            setShowCreateForm(false);
            setSelectedUser(null);
          }}
          onSave={selectedUser ? handleUpdateUser : handleCreateUser}
          currentUser={currentUser}
        />
      )}

      {/* User Details Modal */}
      {viewUser && (
        <UserDetailsModal
          user={viewUser}
          onClose={() => setViewUser(null)}
          onEdit={(user) => {
            setViewUser(null);
            setSelectedUser(user);
          }}
        />
      )}
    </div>
  );
}

// User Form Component
interface UserFormProps {
  user?: User;
  onClose: () => void;
  onSave: (user: any) => void;
  currentUser: User;
}

function UserForm({ user, onClose, onSave, currentUser }: UserFormProps) {
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    contactNo: user?.contactNo || '',
    biometricId: user?.biometricId || '',
    role: user?.role || 'ProcessEngineer' as UserRole,
    isActive: user?.isActive !== undefined ? user.isActive : true,
    password: ''
  });

  const isEngineer = currentUser.role === 'MechanicalEngineer' ||
    currentUser.role === 'ProcessEngineer' ||
    currentUser.role === 'LabEngineer' ||
    currentUser.role === 'Mechanical Engineer' ||
    currentUser.role === 'Process Engineer' ||
    currentUser.role === 'Lab Engineer';

  const [errors, setErrors] = useState({
    email: '',
    password: '',
    general: ''
  });

  // Email validation function
  const validateEmail = (email: string): string => {
    if (!email) return 'Email is required';

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(email)) {
      return 'Please enter a valid email address';
    }

    return '';
  };

  // Password validation function (only for new users)
  const validatePassword = (password: string, isEditing: boolean): string => {
    if (!isEditing) {
      return ''; // Password will be generated by system
    }

    if (isEditing && !password) {
      // Password is optional when editing
      return '';
    }

    if (password && password.length < 6) {
      return 'Password must be at least 6 characters';
    }

    return '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validate form
    const emailError = validateEmail(formData.email);
    const passwordError = validatePassword(formData.password, !!user);

    if (emailError || passwordError) {
      setErrors({
        email: emailError,
        password: passwordError,
        general: ''
      });
      return;
    }

    // Clear errors
    setErrors({ email: '', password: '', general: '' });

    const userData: any = {
      ...formData
    };

    if (user) {
      userData.id = user.id;
      // Remove password if empty during update
      if (!userData.password) {
        delete userData.password;
      }
    }

    onSave(userData);
  };

  const handleEmailChange = (email: string) => {
    setFormData({ ...formData, email });
    // Clear email error when user starts typing
    if (errors.email) {
      setErrors({ ...errors, email: '' });
    }
  };

  const handlePasswordChange = (password: string) => {
    setFormData({ ...formData, password });
    // Clear password error when user starts typing
    if (errors.password) {
      setErrors({ ...errors, password: '' });
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-start justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg max-w-md w-full my-4" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
        {/* Fixed Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between" style={{ flexShrink: 0 }}>
          <h2 className="text-gray-900 text-xl font-semibold">{user ? 'Edit User' : 'Add New User'}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          {/* Scrollable Content */}
          <div className="p-6 space-y-4 overflow-y-auto" style={{ flex: 1 }}>
            {errors.general && (
              <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">
                {errors.general}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Full Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter full name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => handleEmailChange(e.target.value)}
                className={`w-full px-3 py-2 border ${errors.email ? 'border-red-300' : 'border-gray-300'} rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                placeholder="email@example.com"
              />
              {errors.email && (
                <p className="mt-1 text-sm text-red-600">{errors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Contact No.
              </label>
              <input
                type="tel"
                value={formData.contactNo}
                onChange={(e) => setFormData({ ...formData, contactNo: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="+91 1234567890"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Biometric ID
              </label>
              <input
                type="text"
                value={formData.biometricId}
                onChange={(e) => setFormData({ ...formData, biometricId: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="e.g. 1001"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password {user ? <span className="text-gray-500 text-xs ml-1">(Leave blank to keep current)</span> : <span className="text-blue-600 text-xs ml-1">(Generated by system)</span>}
              </label>
              {user ? (
                <input
                  type="password"
                  value={formData.password}
                  onChange={(e) => handlePasswordChange(e.target.value)}
                  className={`w-full px-3 py-2 border ${errors.password ? 'border-red-300' : 'border-gray-300'} rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                  placeholder="Enter new password"
                  minLength={6}
                />
              ) : (
                <div className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-gray-500 text-sm italic">
                  A random temporary password will be generated and sent via email.
                </div>
              )}
              {errors.password && (
                <p className="mt-1 text-sm text-red-600">{errors.password}</p>
              )}
              {user && !errors.password && (
                <p className="mt-1 text-xs text-gray-500">
                  Minimum 6 characters (optional)
                </p>
              )}
            </div>

            {!isEngineer && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="Admin">Admin</option>
                  <option value="PlantManager">Plant Manager</option>
                  <option value="ProcessEngineer">Process Engineer</option>
                  <option value="MechanicalEngineer">Mechanical Engineer</option>
                  <option value="LabEngineer">Lab Engineer</option>
                  <option value="Employee">Employee</option>
                </select>
              </div>
            )}

            <div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  className="rounded"
                />
                <span className="text-sm text-gray-700">Active user</span>
              </label>
            </div>
          </div>

          {/* Fixed Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-200 bg-gray-50" style={{ flexShrink: 0 }}>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {user ? 'Update User' : 'Add User'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// User Details Modal Component
interface UserDetailsModalProps {
  user: User;
  onClose: () => void;
  onEdit: (user: User) => void;
}

function UserDetailsModal({ user, onClose, onEdit }: UserDetailsModalProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
              <Users className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2 className="text-gray-900 text-xl font-semibold">{user.name}</h2>
              <p className="text-sm text-gray-500">{formatRole(user.role)}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* User Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Full Name
              </label>
              <p className="text-gray-900 font-medium">{user.name}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                User ID
              </label>
              <p className="text-gray-700 font-mono text-sm">{user.id}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Email Address
              </label>
              <p className="text-gray-900">{user.email}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Contact Number
              </label>
              <p className="text-gray-900">{user.contactNo || 'Not provided'}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Biometric ID
              </label>
              <p className="text-gray-900 font-mono">{user.biometricId || 'Not assigned'}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Role
              </label>
              <p className="text-gray-900">{formatRole(user.role)}</p>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-500 uppercase mb-1">
                Status
              </label>
              <p className="text-gray-900">{user.isActive ? 'Active' : 'Inactive'}</p>
            </div>
          </div>

          {/* Permissions Summary */}
          <div className="pt-4 border-t border-gray-200">
            <h3 className="text-sm font-medium text-gray-700 mb-3">Access Permissions</h3>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                <span className="text-gray-600">Dashboard</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                <span className="text-gray-600">Task Management</span>
              </div>
              {(user.role === 'Admin' || user.role === 'PlantManager') && (
                <>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                    <span className="text-gray-600">Checklists</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                    <span className="text-gray-600">Expense Approval</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                    <span className="text-gray-600">Reports</span>
                  </div>
                </>
              )}
              {user.role === 'Admin' && (
                <>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                    <span className="text-gray-600">User Management</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500"></div>
                    <span className="text-gray-600">SCADA Integration</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Close
          </button>
          <button
            onClick={() => onEdit(user)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Edit2 className="w-4 h-4" />
            Edit User
          </button>
        </div>
      </div>
    </div>
  );
}
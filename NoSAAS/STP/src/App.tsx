import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import TaskManagement from './components/TaskManagement';
import ChecklistManager from './components/ChecklistManager';

import Reports from './components/Reports';
import UserManagement from './components/UserManagement';
import ScadaIntegration from './components/ScadaIntegration';
import NotificationCenter from './components/NotificationCenter';
import Attendance from './components/Attendance';
import Login from './components/Login';
import Signup from './components/Signup';
import { authService } from './services/authService';
import { notificationService } from './services/notificationService';

export type UserRole = 'Admin' | 'PlantManager' | 'ProcessEngineer' | 'MechanicalEngineer' | 'LabEngineer' | 'Employee' | 'Plant Manager' | 'Process Engineer' | 'Mechanical Engineer' | 'Lab Engineer';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  contactNo?: string;
  biometricId?: string;
  isActive: boolean;
  resetRequired?: boolean;
}

export const formatRole = (role: string) => {
  return role.replace(/([A-Z])/g, ' $1').trim();
};

function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const storedUser = localStorage.getItem('user');
        const token = localStorage.getItem('token');

        if (storedUser && token) {
          // Verify token is still valid by fetching current user
          try {
            const userData = await authService.getCurrentUser();
            setCurrentUser(userData.data.user);
          } catch (error) {
            // Token invalid or expired
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            localStorage.removeItem('refreshToken');
          }
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, []);

  // Fetch unread notification count
  const fetchUnreadCount = async () => {
    if (!currentUser) return;

    try {
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch (error) {
      console.error('Failed to fetch unread count:', error);
    }
  };

  // Fetch unread count when user is logged in and refresh periodically
  useEffect(() => {
    if (currentUser) {
      fetchUnreadCount();

      // Refresh count every 30 seconds
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => clearInterval(interval);
    }
  }, [currentUser]);

  // Refresh count when notification panel is closed
  useEffect(() => {
    if (!showNotifications && currentUser) {
      fetchUnreadCount();
    }
  }, [showNotifications, currentUser]);

  const handleLogin = (user: User) => {
    setCurrentUser(user);
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch (error) {
      console.error('Logout error:', error);
    }
    setCurrentUser(null);
    setShowNotifications(false);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0f1419] flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#ff6b35]"></div>
      </div>
    );
  }

  // Show login/signup page if no user is logged in
  if (!currentUser) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLogin={handleLogin} />} />
        <Route path="/signup" element={<Signup onLogin={handleLogin} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1419] flex">
      <Sidebar
        currentUser={currentUser}
      />

      <div className="flex-1 flex flex-col">
        {/* Header */}
        <header className="bg-[#1a1f2e] border-b border-white/10 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-gray-100">STP Operations & Maintenance</h1>
              <p className="text-gray-400 text-sm mt-1">
                {currentUser.role} • {currentUser.name}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 hover:bg-white/5 rounded-lg transition-colors"
              >
                <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute top-0 right-0 min-w-[18px] h-[18px] bg-[#ff6b35] text-white text-xs font-semibold rounded-full flex items-center justify-center px-1">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              <button
                onClick={handleLogout}
                className="px-4 py-2 bg-[#252b3b] border border-white/10 text-gray-300 rounded-lg hover:bg-white/5 transition-colors text-sm"
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-auto">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard currentUser={currentUser} />} />
            <Route path="/tasks" element={<TaskManagement currentUser={currentUser} />} />
            <Route path="/attendance" element={<Attendance currentUser={currentUser} />} />
            <Route path="/checklists" element={<ChecklistManager currentUser={currentUser} />} />

            <Route path="/reports" element={<Reports currentUser={currentUser} />} />
            <Route path="/users" element={<UserManagement currentUser={currentUser} />} />
            <Route path="/scada" element={<ScadaIntegration currentUser={currentUser} />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>

      {/* Notification Panel */}
      {showNotifications && (
        <NotificationCenter
          onClose={() => setShowNotifications(false)}
          currentUser={currentUser}
        />
      )}
    </div>
  );
}

export default App;
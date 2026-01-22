import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { User } from '../App';
import { Notification } from '../utils/mockData';
import { notificationService } from '../services/notificationService';
import { X, Bell, CheckCircle, AlertCircle, DollarSign, ListChecks, Trash2, XCircle } from 'lucide-react';

interface NotificationCenterProps {
  onClose: () => void;
  currentUser: User;
}

export default function NotificationCenter({ onClose, currentUser }: NotificationCenterProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const data = await notificationService.getNotifications();
      setNotifications(data);
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [currentUser.role]);

  const handleMarkAsRead = async (taskId: string) => {
    try {
      await notificationService.markAsRead(taskId);
      fetchNotifications();
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      fetchNotifications();
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const handleDeleteNotification = async (taskId: string) => {
    try {
      await notificationService.deleteNotification(taskId);
      fetchNotifications();
    } catch (error) {
      console.error('Failed to delete notification:', error);
    }
  };

  const filteredNotifications = filter === 'unread'
    ? notifications.filter(n => !n.read)
    : notifications;

  const unreadCount = notifications.filter(n => !n.read).length;

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'task_assigned':
        return <AlertCircle className="w-5 h-5 text-blue-600" />;
      case 'task_submitted':
        return <CheckCircle className="w-5 h-5 text-purple-600" />;
      case 'task_overdue':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'expense_approved':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'expense_rejected':
        return <DollarSign className="w-5 h-5 text-red-600" />;
      case 'checklist_completed':
        return <ListChecks className="w-5 h-5 text-blue-600" />;
      case 'task_rejected':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'task_approved':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      default:
        return <Bell className="w-5 h-5 text-gray-600" />;
    }
  };

  const getNotificationColor = (type: string) => {
    switch (type) {
      case 'task_assigned':
        return 'bg-blue-50 border-blue-200';
      case 'task_submitted':
        return 'bg-purple-50 border-purple-200';
      case 'task_overdue':
        return 'bg-red-50 border-red-200';
      case 'expense_approved':
        return 'bg-green-50 border-green-200';
      case 'expense_rejected':
        return 'bg-red-50 border-red-200';
      case 'checklist_completed':
        return 'bg-blue-50 border-blue-200';
      case 'task_rejected':
        return 'bg-red-50 border-red-200';
      case 'task_approved':
        return 'bg-green-50 border-green-200';
      default:
        return 'bg-gray-50 border-gray-200';
    }
  };

  const getRelativeTime = (timestamp: string) => {
    const now = new Date();
    const notifTime = new Date(timestamp);
    const diffMs = now.getTime() - notifTime.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  return (
    <div className="fixed top-0 right-0 bottom-0 w-full md:w-96 bg-white border-l border-gray-200 shadow-xl z-50 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-gray-700" />
            <h3 className="text-gray-900">Notifications</h3>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 bg-red-500 text-white text-xs rounded-full">
                {unreadCount}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`flex-1 px-3 py-1.5 text-sm rounded transition-colors ${filter === 'all'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            All ({notifications.length})
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={`flex-1 px-3 py-1.5 text-sm rounded transition-colors ${filter === 'unread'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
          >
            Unread ({unreadCount})
          </button>
        </div>
      </div>

      {/* Actions */}
      {unreadCount > 0 && (
        <div className="px-4 py-2 bg-gray-50 border-b border-gray-200">
          <button
            onClick={handleMarkAllAsRead}
            className="text-sm text-blue-600 hover:text-blue-700"
          >
            Mark all as read
          </button>
        </div>
      )}

      {/* Notifications List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6">
            <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500 mb-3"></div>
            <p className="text-gray-600">Loading notifications...</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-6">
            <Bell className="w-12 h-12 text-gray-400 mb-3" />
            <p className="text-gray-600">No notifications</p>
            <p className="text-gray-500 text-sm mt-1">
              {filter === 'unread' ? 'All caught up!' : "You'll see updates here"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filteredNotifications.map((notification, index) => (
              <div
                key={`${notification.task_id || notification.id}-${index}`}
                className={`p-4 hover:bg-gray-50 cursor-pointer transition-colors ${!notification.read ? 'bg-blue-50' : ''
                  }`}
                onClick={() => {
                  if (notification.task_id) {
                    handleMarkAsRead((notification.task_id || notification.id)!);
                    onClose();
                    navigate('/tasks', { state: { taskId: notification.task_id } });
                  }
                }}
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg border ${getNotificationColor(notification.type)}`}>
                    {getNotificationIcon(notification.type)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4 className={`text-sm ${!notification.read ? 'text-gray-900' : 'text-gray-700'}`}>
                        {notification.title}
                      </h4>
                      {!notification.read && (
                        <div className="w-2 h-2 bg-blue-600 rounded-full flex-shrink-0 mt-1.5"></div>
                      )}
                    </div>

                    <p className="text-sm text-gray-600 mb-2">{notification.message}</p>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">
                        {getRelativeTime(notification.timestamp)}
                      </span>

                      <div className="flex items-center gap-2">
                        {!notification.read && (notification.task_id || notification.id) && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMarkAsRead((notification.task_id || notification.id)!);
                            }}
                            className="text-xs text-blue-600 hover:text-blue-700"
                          >
                            Mark read
                          </button>
                        )}
                        {notification.task_id && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteNotification(notification.task_id!);
                            }}
                            className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200 bg-gray-50">
        <p className="text-xs text-gray-500 text-center">
          Notifications are generated based on task assignments, approvals, and system events
        </p>
      </div>
    </div>
  );
}

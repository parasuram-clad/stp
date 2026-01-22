import api from './api';
import { Notification } from '../utils/mockData';

export const notificationService = {
    getNotifications: async (limit: number = 50) => {
        const response = await api.get('/notifications', { params: { limit } });
        return response.data.data.notifications;
    },

    getUnreadCount: async () => {
        const response = await api.get('/notifications/unread-count');
        return response.data.data.count;
    },

    markAsRead: async (id: string) => {
        const response = await api.put(`/notifications/${id}/read`);
        return response.data;
    },

    markAllAsRead: async () => {
        const response = await api.put('/notifications/mark-all-read');
        return response.data;
    },

    deleteNotification: async (id: string) => {
        const response = await api.delete(`/notifications/${id}`);
        return response.data;
    },
};

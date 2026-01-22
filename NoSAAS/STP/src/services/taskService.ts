import api from './api';
import { Task } from '../utils/mockData';

export const taskService = {
    getAllTasks: async (filters?: any) => {
        const response = await api.get('/tasks', { params: filters });
        return response.data.data.tasks;
    },

    getTaskStats: async () => {
        const response = await api.get('/tasks/stats');
        return response.data.data.stats;
    },

    getTask: async (id: string) => {
        const response = await api.get(`/tasks/${id}`);
        return response.data.data.task;
    },

    createTask: async (taskData: Partial<Task>) => {
        const response = await api.post('/tasks', taskData);
        return response.data.data.task;
    },

    updateTask: async (id: string, taskData: Partial<Task>) => {
        const response = await api.put(`/tasks/${id}`, taskData);
        return response.data.data.task;
    },

    deleteTask: async (id: string) => {
        const response = await api.delete(`/tasks/${id}`);
        return response.data;
    },

    updateChecklistProgress: async (taskId: string, itemId: string, completed: boolean, expenseAmount?: number, expenseDescription?: string, assignedEmployeeIds?: string[]) => {
        const response = await api.put(`/tasks/${taskId}/checklist/${itemId}`, { completed, expenseAmount, expenseDescription, assignedEmployeeIds });
        return response.data;
    },

    uploadAttachment: async (taskId: string, file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await api.post(`/tasks/${taskId}/attachments`, formData);
        return response.data.data.attachment;
    },

    deleteAttachment: async (taskId: string, attachmentId: string) => {
        const response = await api.delete(`/tasks/${taskId}/attachments/${attachmentId}`);
        return response.data;
    },

    // Approval workflow methods
    submitTaskForApproval: async (taskId: string) => {
        const response = await api.post(`/tasks/${taskId}/submit`);
        return response.data.data.task;
    },

    plantManagerApprove: async (taskId: string) => {
        const response = await api.post(`/tasks/${taskId}/plant-manager-approve`);
        return response.data.data.task;
    },

    plantManagerReject: async (taskId: string, reason: string) => {
        const response = await api.post(`/tasks/${taskId}/plant-manager-reject`, { reason });
        return response.data.data.task;
    },

    adminApprove: async (taskId: string) => {
        const response = await api.post(`/tasks/${taskId}/admin-approve`);
        return response.data.data.task;
    },

    adminReject: async (taskId: string, reason: string) => {
        const response = await api.post(`/tasks/${taskId}/admin-reject`, { reason });
        return response.data.data.task;
    },
};

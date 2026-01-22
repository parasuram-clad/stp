import api from './api';
import { User } from '../App';

export const userService = {
    getAllUsers: async (filters?: any) => {
        try {
            console.log('🌐 userService.getAllUsers called with filters:', filters);
            const response = await api.get('/users', { params: filters });
            console.log('✅ userService.getAllUsers response status:', response.status);
            console.log('📦 userService.getAllUsers response data:', response.data);

            return {
                users: response.data.data.users,
                pagination: response.data.data.pagination
            };
        } catch (error: any) {
            console.error('❌ userService.getAllUsers error:', error);
            console.error('Error response:', error.response);
            throw error; // Re-throw to let caller handle it
        }
    },

    getUser: async (id: string) => {
        const response = await api.get(`/users/${id}`);
        return response.data.data.user;
    },

    createUser: async (userData: Partial<User>) => {
        const response = await api.post('/users', userData);
        return response.data.data.user;
    },

    updateUser: async (id: string, userData: Partial<User>) => {
        const response = await api.put(`/users/${id}`, userData);
        return response.data.data.user;
    },

    deleteUser: async (id: string) => {
        const response = await api.delete(`/users/${id}`);
        return response.data;
    },
};

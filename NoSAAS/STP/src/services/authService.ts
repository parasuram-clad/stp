import api from './api';
import { User } from '../App';

interface LoginResponse {
    success: boolean;
    message: string;
    data: {
        user: User;
        token: string;
        refreshToken: string;
    };
}

export const authService = {
    login: async (email: string, password: string): Promise<LoginResponse> => {
        const response = await api.post('/auth/login', { email, password });
        return response.data;
    },

    signup: async (name: string, email: string, password: string): Promise<LoginResponse> => {
        const response = await api.post('/auth/signup', { name, email, password });
        return response.data;
    },

    logout: async () => {
        const refreshToken = localStorage.getItem('refreshToken');
        try {
            if (refreshToken) {
                await api.post('/auth/logout', { refreshToken });
            }
        } finally {
            localStorage.removeItem('token');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('user');
        }
    },

    getCurrentUser: async () => {
        const response = await api.get('/auth/me');
        return response.data;
    },

    resetPasswordFirstTime: async (email: string, currentPassword: string, newPassword: string) => {
        const response = await api.post('/auth/reset-password-first-time', {
            email,
            currentPassword,
            newPassword
        });
        return response.data;
    },

    forgotPassword: async (email: string) => {
        const response = await api.post('/auth/forgot-password', { email });
        return response.data;
    },

    verifyOTP: async (email: string, otp: string) => {
        const response = await api.post('/auth/verify-otp', { email, otp });
        return response.data;
    },

    verifyOTPReset: async (email: string, otp: string, newPassword: string) => {
        const response = await api.post('/auth/verify-otp-reset', {
            email,
            otp,
            newPassword
        });
        return response.data;
    }
};

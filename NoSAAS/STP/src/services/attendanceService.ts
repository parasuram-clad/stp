import api from './api';
import { AttendanceRecord } from '../utils/mockData';

export const attendanceService = {
    getAttendanceRecords: async (filters?: any) => {
        const response = await api.get('/attendance', { params: filters });
        return response.data.data.records.map((record: any) => ({
            id: record.id,
            userId: record.userId,
            userName: record.userName,
            userRole: record.userRole,
            date: (() => {
                if (!record.date) return '';
                if (typeof record.date === 'string') return record.date.substring(0, 10);
                return new Date(record.date).toISOString().substring(0, 10);
            })(),
            checkIn: record.checkIn,
            checkOut: record.checkOut,
            status: record.status,
            location: record.location,
            deviceId: record.deviceId,
            workHours: record.workHours ? parseFloat(record.workHours) : undefined,
            notes: record.notes
        }));
    },

    getAttendanceStats: async () => {
        const response = await api.get('/attendance/stats');
        return response.data.data.stats;
    },

    syncBiometrics: async () => {
        const response = await api.post('/attendance/sync');
        return response.data;
    },

    checkIn: async (location: string, deviceId: string) => {
        const response = await api.post('/attendance', { location, deviceId });
        return response.data.data.record;
    },

    checkOut: async (id: string, notes?: string) => {
        const response = await api.put(`/attendance/${id}`, {
            checkOut: new Date().toISOString(),
            notes
        });
        return response.data.data.record;
    },
};

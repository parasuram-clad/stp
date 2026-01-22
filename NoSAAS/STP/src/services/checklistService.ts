import api from './api';
import { ChecklistTemplate } from '../utils/mockData';

export const checklistService = {
    getAllChecklists: async (category?: string) => {
        const response = await api.get('/checklists', { params: { category } });
        // Map created_by_name to createdBy for frontend compatibility
        const checklists = response.data.data.checklists.map((checklist: any) => ({
            ...checklist,
            createdBy: checklist.created_by_name || 'Unknown'
        }));
        return checklists;
    },

    getChecklist: async (id: string) => {
        const response = await api.get(`/checklists/${id}`);
        const checklist = response.data.data.checklist;
        // Map created_by_name to createdBy for frontend compatibility
        return {
            ...checklist,
            createdBy: checklist.created_by_name || 'Unknown'
        };
    },

    createChecklist: async (checklistData: Partial<ChecklistTemplate>) => {
        const response = await api.post('/checklists', checklistData);
        return response.data.data.checklist;
    },

    updateChecklist: async (id: string, checklistData: Partial<ChecklistTemplate>) => {
        const response = await api.put(`/checklists/${id}`, checklistData);
        return response.data.data.checklist;
    },

    deleteChecklist: async (id: string) => {
        const response = await api.delete(`/checklists/${id}`);
        return response.data;
    },
};

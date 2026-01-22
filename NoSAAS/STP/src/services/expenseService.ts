import api from './api';

export const expenseService = {
    getExpenseStats: async () => {
        const response = await api.get('/expenses/stats');
        const stats = response.data.data.stats;
        return {
            pending: Number(stats.pending),
            totalAmount: Number(stats.totalAmount),
            approvedAmount: Number(stats.approvedAmount)
        };
    },
    getAllExpenses: async (filters?: any) => {
        const response = await api.get('/expenses', { params: filters });
        return response.data.data.expenses;
    },

    getExpense: async (id: string) => {
        const response = await api.get(`/expenses/${id}`);
        return response.data.data.expense;
    },

    createExpense: async (expenseData: any) => {
        const response = await api.post('/expenses', expenseData);
        return response.data.data.expense;
    },

    updateExpense: async (id: string, expenseData: any) => {
        const response = await api.put(`/expenses/${id}`, expenseData);
        return response.data.data.expense;
    },

    deleteExpense: async (id: string) => {
        const response = await api.delete(`/expenses/${id}`);
        return response.data;
    },

    approveExpense: async (id: string) => {
        const response = await api.post(`/expenses/${id}/approve`);
        return response.data.data.expense;
    },

    rejectExpense: async (id: string, reason: string) => {
        const response = await api.post(`/expenses/${id}/reject`, { reason });
        return response.data.data.expense;
    },

    uploadDocument: async (expenseId: string, file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await api.post(`/expenses/${expenseId}/documents`, formData);
        return response.data.data.document;
    },

    deleteDocument: async (expenseId: string, documentId: string) => {
        const response = await api.delete(`/expenses/${expenseId}/documents/${documentId}`);
        return response.data;
    },
};

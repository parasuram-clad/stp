import api from './api';

export const scadaService = {
    getLatestData: async () => {
        const response = await api.get('/scada/data/latest');
        return response.data.data.dataPoints;
    },

    getScadaStats: async () => {
        const response = await api.get('/scada/stats');
        return response.data.data.stats;
    },

    submitDataPoint: async (data: any) => {
        const response = await api.post('/scada/data', data);
        return response.data.data.dataPoint;
    },

    getConfig: async () => {
        const response = await api.get('/scada/config');
        return response.data.data.config;
    },

    updateConfig: async (config: any) => {
        const response = await api.put('/scada/config', config);
        return response.data.data.config;
    },
};

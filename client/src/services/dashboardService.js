import api from './api.js';

export const dashboardService = {
  async getDashboard() {
    const response = await api.get('/dashboard');
    return response.data;
  },

  async getPublicStats() {
    const response = await api.get('/public/stats');
    return response.data;
  },
};

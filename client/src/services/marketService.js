import api from './api.js';

export const marketService = {
  async getAllMarkets(params) {
    const response = await api.get('/markets', { params });
    return response.data;
  },

  async getMarketById(id) {
    const response = await api.get(`/markets/${id}`);
    return response.data;
  },

  async getMarketOptions() {
    const response = await api.get('/markets/options');
    return response.data;
  },

  async createMarket(data) {
    const response = await api.post('/markets', data);
    return response.data;
  },

  async updateMarket(id, data) {
    const response = await api.put(`/markets/${id}`, data);
    return response.data;
  },

  async updateMarketStatus(id, status) {
    const response = await api.patch(`/markets/${id}/status`, { status });
    return response.data;
  },

  async deleteMarket(id) {
    const response = await api.delete(`/markets/${id}`);
    return response.data;
  },
};

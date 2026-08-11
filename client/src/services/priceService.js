import api from './api.js';

export const priceService = {
  async getAllPrices(params) {
    const response = await api.get('/prices', { params });
    return response.data;
  },

  async getPriceById(id) {
    const response = await api.get(`/prices/${id}`);
    return response.data;
  },

  async getHistory(params) {
    const response = await api.get('/prices/history', { params });
    return response.data;
  },

  async createPrice(data) {
    const response = await api.post('/prices', data);
    return response.data;
  },

  async updatePrice(id, data) {
    const response = await api.put(`/prices/${id}`, data);
    return response.data;
  },

  async deletePrice(id) {
    const response = await api.delete(`/prices/${id}`);
    return response.data;
  },

  async importPrices(formData) {
    const response = await api.post('/prices/import', formData);
    return response.data;
  },

  async syncPrices(params = {}) {
    const response = await api.post('/prices/sync', params);
    return response.data;
  },
};

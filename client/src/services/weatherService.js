import api from './api.js';

export const weatherService = {
  async getCurrent(params) {
    const response = await api.get('/weather/current', { params });
    return response.data;
  },

  async getForecast(params) {
    const response = await api.get('/weather/forecast', { params });
    return response.data;
  },

  async getHistory(params) {
    const response = await api.get('/weather/history', { params });
    return response.data;
  },

  async getAlerts(params) {
    const response = await api.get('/weather/alerts', { params });
    return response.data;
  },

  async getImpact(data) {
    const response = await api.post('/weather/impact', data);
    return response.data;
  },

  // Admin-only
  async getAdminConfig() {
    const response = await api.get('/admin/weather/config');
    return response.data;
  },

  async updateAdminConfig(data) {
    const response = await api.put('/admin/weather/config', data);
    return response.data;
  },

  async backfillHistory(data) {
    const response = await api.post('/admin/weather/backfill', data);
    return response.data;
  },

  async getWeatherModels() {
    const response = await api.get('/admin/weather/models');
    return response.data;
  },

  async trainWeatherModels(data) {
    const response = await api.post('/admin/weather/train', data);
    return response.data;
  },
};

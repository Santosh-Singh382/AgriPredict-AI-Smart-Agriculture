import api from './api.js';

export const predictionService = {
  async predict(data) {
    const response = await api.post('/predictions/predict', data);
    return response.data;
  },

  async forecast(data) {
    const response = await api.post('/predictions/forecast', data);
    return response.data;
  },

  async getHistory(params) {
    const response = await api.get('/predictions/history', { params });
    return response.data;
  },

  async getPredictionById(id) {
    const response = await api.get(`/predictions/${id}`);
    return response.data;
  },

  async getPredictionsByCrop(cropId, params) {
    const response = await api.get(`/predictions/crop/${cropId}`, { params });
    return response.data;
  },

  async getModelInfo() {
    const response = await api.get('/admin/ml/model');
    return response.data;
  },

  async getModelStats() {
    const response = await api.get('/admin/ml/stats');
    return response.data;
  },

  async retrainModel() {
    const response = await api.post('/admin/ml/retrain');
    return response.data;
  },
};

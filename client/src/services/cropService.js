import api from './api.js';

export const cropService = {
  async getAllCrops(params) {
    const response = await api.get('/crops', { params });
    return response.data;
  },

  async getCropById(id) {
    const response = await api.get(`/crops/${id}`);
    return response.data;
  },

  async getCropOptions() {
    const response = await api.get('/crops/options');
    return response.data;
  },

  async createCrop(data) {
    const response = await api.post('/crops', data);
    return response.data;
  },

  async updateCrop(id, data) {
    const response = await api.put(`/crops/${id}`, data);
    return response.data;
  },

  async updateCropStatus(id, status) {
    const response = await api.patch(`/crops/${id}/status`, { status });
    return response.data;
  },

  async uploadCropImage(id, formData) {
    const response = await api.post(`/crops/${id}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async deleteCrop(id) {
    const response = await api.delete(`/crops/${id}`);
    return response.data;
  },
};

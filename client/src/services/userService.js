import api from './api.js';

export const userService = {
  async getProfile() {
    const response = await api.get('/users/profile');
    return response.data;
  },

  async updateProfile(data) {
    const response = await api.put('/users/profile', data);
    return response.data;
  },

  async changePassword(data) {
    const response = await api.put('/users/change-password', data);
    return response.data;
  },

  async uploadAvatar(formData) {
    const response = await api.post('/users/upload-avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  async getAllUsers(params) {
    const response = await api.get('/admin/users', { params });
    return response.data;
  },

  async getUserById(id) {
    const response = await api.get(`/admin/users/${id}`);
    return response.data;
  },

  async getUserStats() {
    const response = await api.get('/admin/users/stats');
    return response.data;
  },

  async updateUser(id, data) {
    const response = await api.patch(`/admin/users/${id}`, data);
    return response.data;
  },

  async updateUserStatus(id, data) {
    const response = await api.patch(`/admin/users/${id}/status`, data);
    return response.data;
  },

  async deleteUser(id) {
    const response = await api.delete(`/admin/users/${id}`);
    return response.data;
  },
};

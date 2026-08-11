import api from './api.js';

export const analyticsService = {
  async getSummary() {
    const response = await api.get('/prices/analytics/summary');
    return response.data;
  },

  async getTrend(params) {
    const response = await api.get('/prices/analytics/trend', { params });
    return response.data;
  },

  async getMonthlyAverage(params) {
    const response = await api.get('/prices/analytics/monthly-average', { params });
    return response.data;
  },

  async getYearly(params) {
    const response = await api.get('/prices/analytics/yearly', { params });
    return response.data;
  },

  async getMarketComparison(params) {
    const response = await api.get('/prices/analytics/market-comparison', { params });
    return response.data;
  },

  async getCropComparison(params) {
    const response = await api.get('/prices/analytics/crop-comparison', { params });
    return response.data;
  },
};

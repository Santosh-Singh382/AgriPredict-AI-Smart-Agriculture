import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { analyticsService } from '../../services/analyticsService.js';
import { getErrorMessage } from '../../utils/helpers.js';

export const fetchAnalyticsSummary = createAsyncThunk(
  'analytics/fetchSummary',
  async (_, { rejectWithValue }) => {
    try {
      const response = await analyticsService.getSummary();
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchPriceTrend = createAsyncThunk(
  'analytics/fetchTrend',
  async (params, { rejectWithValue }) => {
    try {
      const response = await analyticsService.getTrend(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchMonthlyAverage = createAsyncThunk(
  'analytics/fetchMonthlyAverage',
  async (params, { rejectWithValue }) => {
    try {
      const response = await analyticsService.getMonthlyAverage(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchYearlyTrend = createAsyncThunk(
  'analytics/fetchYearly',
  async (params, { rejectWithValue }) => {
    try {
      const response = await analyticsService.getYearly(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchMarketComparison = createAsyncThunk(
  'analytics/fetchMarketComparison',
  async (params, { rejectWithValue }) => {
    try {
      const response = await analyticsService.getMarketComparison(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchCropComparison = createAsyncThunk(
  'analytics/fetchCropComparison',
  async (params, { rejectWithValue }) => {
    try {
      const response = await analyticsService.getCropComparison(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

const initialState = {
  summary: {
    totalCrops: 0,
    totalMarkets: 0,
    todayEntries: 0,
    activeMarkets: 0,
    totalPrices: 0,
  },
  trend: { results: [] },
  monthly: { results: [] },
  yearly: { results: [] },
  marketComparison: { results: [] },
  cropComparison: { results: [] },
  status: 'idle',
  chartStatus: 'idle',
  error: null,
};

const analyticsSlice = createSlice({
  name: 'analytics',
  initialState,
  reducers: {
    clearAnalyticsError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAnalyticsSummary.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchAnalyticsSummary.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.summary = { ...state.summary, ...action.payload };
      })
      .addCase(fetchAnalyticsSummary.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchPriceTrend.pending, (state) => {
        state.chartStatus = 'loading';
        state.error = null;
      })
      .addCase(fetchPriceTrend.fulfilled, (state, action) => {
        state.chartStatus = 'succeeded';
        state.trend = action.payload;
      })
      .addCase(fetchPriceTrend.rejected, (state, action) => {
        state.chartStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchMonthlyAverage.pending, (state) => {
        state.chartStatus = 'loading';
        state.error = null;
      })
      .addCase(fetchMonthlyAverage.fulfilled, (state, action) => {
        state.chartStatus = 'succeeded';
        state.monthly = action.payload;
      })
      .addCase(fetchMonthlyAverage.rejected, (state, action) => {
        state.chartStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchYearlyTrend.pending, (state) => {
        state.chartStatus = 'loading';
        state.error = null;
      })
      .addCase(fetchYearlyTrend.fulfilled, (state, action) => {
        state.chartStatus = 'succeeded';
        state.yearly = action.payload;
      })
      .addCase(fetchYearlyTrend.rejected, (state, action) => {
        state.chartStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchMarketComparison.pending, (state) => {
        state.chartStatus = 'loading';
        state.error = null;
      })
      .addCase(fetchMarketComparison.fulfilled, (state, action) => {
        state.chartStatus = 'succeeded';
        state.marketComparison = action.payload;
      })
      .addCase(fetchMarketComparison.rejected, (state, action) => {
        state.chartStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchCropComparison.pending, (state) => {
        state.chartStatus = 'loading';
        state.error = null;
      })
      .addCase(fetchCropComparison.fulfilled, (state, action) => {
        state.chartStatus = 'succeeded';
        state.cropComparison = action.payload;
      })
      .addCase(fetchCropComparison.rejected, (state, action) => {
        state.chartStatus = 'failed';
        state.error = action.payload;
      });
  },
});

export const { clearAnalyticsError } = analyticsSlice.actions;

export const selectAnalytics = (state) => state.analytics;

export default analyticsSlice.reducer;

import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { predictionService } from '../../services/predictionService.js';
import { getErrorMessage } from '../../utils/helpers.js';

export const predictPrice = createAsyncThunk(
  'predictions/predict',
  async (data, { rejectWithValue }) => {
    try {
      const response = await predictionService.predict(data);
      return {
        prediction: response.data.prediction,
        result: response.data.result,
        message: response.data.message,
      };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const forecastPrice = createAsyncThunk(
  'predictions/forecast',
  async (data, { rejectWithValue }) => {
    try {
      const response = await predictionService.forecast(data);
      return { prediction: response.data.prediction, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchPredictionHistory = createAsyncThunk(
  'predictions/fetchHistory',
  async (params, { rejectWithValue }) => {
    try {
      const response = await predictionService.getHistory(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchModelInfo = createAsyncThunk(
  'predictions/fetchModelInfo',
  async (_, { rejectWithValue }) => {
    try {
      const response = await predictionService.getModelInfo();
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchModelStats = createAsyncThunk(
  'predictions/fetchModelStats',
  async (_, { rejectWithValue }) => {
    try {
      const response = await predictionService.getModelStats();
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const retrainModel = createAsyncThunk(
  'predictions/retrainModel',
  async (_, { rejectWithValue }) => {
    try {
      const response = await predictionService.retrainModel();
      return { metadata: response.data.metadata, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

const initialState = {
  lastPrediction: null,
  lastResult: null,
  lastMessage: null,
  history: [],
  historyPagination: null,
  modelInfo: null,
  modelStats: null,
  status: 'idle',
  actionStatus: 'idle',
  error: null,
  actionError: null,
};

const predictionSlice = createSlice({
  name: 'predictions',
  initialState,
  reducers: {
    clearPredictionResult(state) {
      state.lastPrediction = null;
      state.lastResult = null;
      state.lastMessage = null;
    },
    clearPredictionError(state) {
      state.error = null;
      state.actionError = null;
    },
    clearPredictionMessage(state) {
      state.lastMessage = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(predictPrice.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(predictPrice.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastPrediction = action.payload.prediction;
        state.lastResult = action.payload.result;
        state.lastMessage = action.payload.message;
      })
      .addCase(predictPrice.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(forecastPrice.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(forecastPrice.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastPrediction = action.payload.prediction;
        state.lastMessage = action.payload.message;
      })
      .addCase(forecastPrice.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(fetchPredictionHistory.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchPredictionHistory.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.history = action.payload.predictions || [];
        state.historyPagination = action.payload.pagination || null;
      })
      .addCase(fetchPredictionHistory.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchModelInfo.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchModelInfo.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.modelInfo = action.payload;
      })
      .addCase(fetchModelInfo.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchModelStats.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchModelStats.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.modelStats = action.payload;
      })
      .addCase(fetchModelStats.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(retrainModel.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(retrainModel.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.modelInfo = state.modelInfo
          ? { ...state.modelInfo, model: action.payload.metadata, modelError: null, mlServiceAvailable: true }
          : state.modelInfo;
      })
      .addCase(retrainModel.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      });
  },
});

export const { clearPredictionResult, clearPredictionError, clearPredictionMessage } =
  predictionSlice.actions;

export const selectPredictions = (state) => state.predictions;

export default predictionSlice.reducer;

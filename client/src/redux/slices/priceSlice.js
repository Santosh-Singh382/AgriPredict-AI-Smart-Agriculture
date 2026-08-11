import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { priceService } from '../../services/priceService.js';
import { getErrorMessage } from '../../utils/helpers.js';

export const fetchPrices = createAsyncThunk(
  'prices/fetchAll',
  async (params, { rejectWithValue }) => {
    try {
      const response = await priceService.getAllPrices(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchPriceHistory = createAsyncThunk(
  'prices/fetchHistory',
  async (params, { rejectWithValue }) => {
    try {
      const response = await priceService.getHistory(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const createPrice = createAsyncThunk(
  'prices/create',
  async (data, { rejectWithValue }) => {
    try {
      const response = await priceService.createPrice(data);
      return { price: response.data.price, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updatePrice = createAsyncThunk(
  'prices/update',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await priceService.updatePrice(id, data);
      return { price: response.data.price, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const deletePrice = createAsyncThunk(
  'prices/delete',
  async (id, { rejectWithValue }) => {
    try {
      const response = await priceService.deletePrice(id);
      return { id, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const importPrices = createAsyncThunk(
  'prices/import',
  async (formData, { rejectWithValue }) => {
    try {
      const response = await priceService.importPrices(formData);
      return { result: response.data.data, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

const initialState = {
  prices: [],
  pagination: null,
  history: { prices: [], totals: { entries: 0, min: 0, max: 0, average: 0 }, range: '7d' },
  importResult: null,
  status: 'idle',
  actionStatus: 'idle',
  importStatus: 'idle',
  error: null,
  actionError: null,
  importError: null,
  lastMessage: null,
};

const pricesSlice = createSlice({
  name: 'prices',
  initialState,
  reducers: {
    clearPricesError(state) {
      state.error = null;
      state.actionError = null;
      state.importError = null;
    },
    clearPricesMessage(state) {
      state.lastMessage = null;
    },
    clearImportResult(state) {
      state.importResult = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchPrices.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchPrices.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.prices = action.payload.prices;
        state.pagination = action.payload.pagination || null;
      })
      .addCase(fetchPrices.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchPriceHistory.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchPriceHistory.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.history = action.payload;
      })
      .addCase(fetchPriceHistory.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(createPrice.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(createPrice.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
      })
      .addCase(createPrice.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(updatePrice.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(updatePrice.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.prices = state.prices.map((price) =>
          price.id === action.payload.price.id ? action.payload.price : price
        );
      })
      .addCase(updatePrice.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(deletePrice.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(deletePrice.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.prices = state.prices.filter((price) => price.id !== action.payload.id);
      })
      .addCase(deletePrice.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(importPrices.pending, (state) => {
        state.importStatus = 'loading';
        state.importError = null;
      })
      .addCase(importPrices.fulfilled, (state, action) => {
        state.importStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.importResult = action.payload.result;
      })
      .addCase(importPrices.rejected, (state, action) => {
        state.importStatus = 'failed';
        state.importError = action.payload;
      });
  },
});

export const { clearPricesError, clearPricesMessage, clearImportResult } = pricesSlice.actions;

export const selectPrices = (state) => state.prices;

export default pricesSlice.reducer;

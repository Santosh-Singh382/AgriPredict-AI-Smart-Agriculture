import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { marketService } from '../../services/marketService.js';
import { getErrorMessage } from '../../utils/helpers.js';

export const fetchMarkets = createAsyncThunk(
  'markets/fetchAll',
  async (params, { rejectWithValue }) => {
    try {
      const response = await marketService.getAllMarkets(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchMarketById = createAsyncThunk(
  'markets/fetchById',
  async (id, { rejectWithValue }) => {
    try {
      const response = await marketService.getMarketById(id);
      return { market: response.data.market };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchMarketOptions = createAsyncThunk(
  'markets/fetchOptions',
  async (_, { rejectWithValue }) => {
    try {
      const response = await marketService.getMarketOptions();
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const createMarket = createAsyncThunk(
  'markets/create',
  async (data, { rejectWithValue }) => {
    try {
      const response = await marketService.createMarket(data);
      return { market: response.data.market, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateMarket = createAsyncThunk(
  'markets/update',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await marketService.updateMarket(id, data);
      return { market: response.data.market, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateMarketStatus = createAsyncThunk(
  'markets/updateStatus',
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const response = await marketService.updateMarketStatus(id, status);
      return { market: response.data.market, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const deleteMarket = createAsyncThunk(
  'markets/delete',
  async (id, { rejectWithValue }) => {
    try {
      const response = await marketService.deleteMarket(id);
      return { id, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

const initialState = {
  markets: [],
  current: null,
  options: [],
  pagination: null,
  status: 'idle',
  actionStatus: 'idle',
  error: null,
  actionError: null,
  lastMessage: null,
};

const marketsSlice = createSlice({
  name: 'markets',
  initialState,
  reducers: {
    clearMarketsError(state) {
      state.error = null;
      state.actionError = null;
    },
    clearMarketsMessage(state) {
      state.lastMessage = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMarkets.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchMarkets.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.markets = action.payload.markets;
        state.pagination = action.payload.pagination || null;
      })
      .addCase(fetchMarkets.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchMarketById.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchMarketById.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.current = action.payload.market;
      })
      .addCase(fetchMarketById.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchMarketOptions.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchMarketOptions.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.options = action.payload.markets || [];
      })
      .addCase(fetchMarketOptions.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(createMarket.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(createMarket.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
      })
      .addCase(createMarket.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(updateMarket.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(updateMarket.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.markets = state.markets.map((market) =>
          market.id === action.payload.market.id ? action.payload.market : market
        );
      })
      .addCase(updateMarket.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(updateMarketStatus.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(updateMarketStatus.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.markets = state.markets.map((market) =>
          market.id === action.payload.market.id ? action.payload.market : market
        );
      })
      .addCase(updateMarketStatus.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(deleteMarket.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(deleteMarket.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.markets = state.markets.filter((market) => market.id !== action.payload.id);
      })
      .addCase(deleteMarket.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      });
  },
});

export const { clearMarketsError, clearMarketsMessage } = marketsSlice.actions;

export const selectMarkets = (state) => state.markets;

export default marketsSlice.reducer;

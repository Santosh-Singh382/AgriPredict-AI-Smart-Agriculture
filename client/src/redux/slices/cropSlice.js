import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { cropService } from '../../services/cropService.js';
import { getErrorMessage } from '../../utils/helpers.js';

export const fetchCrops = createAsyncThunk(
  'crops/fetchAll',
  async (params, { rejectWithValue }) => {
    try {
      const response = await cropService.getAllCrops(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchCropById = createAsyncThunk(
  'crops/fetchById',
  async (id, { rejectWithValue }) => {
    try {
      const response = await cropService.getCropById(id);
      return { crop: response.data.crop };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchCropOptions = createAsyncThunk(
  'crops/fetchOptions',
  async (_, { rejectWithValue }) => {
    try {
      const response = await cropService.getCropOptions();
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const createCrop = createAsyncThunk(
  'crops/create',
  async (data, { rejectWithValue }) => {
    try {
      const response = await cropService.createCrop(data);
      return { crop: response.data.crop, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateCrop = createAsyncThunk(
  'crops/update',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await cropService.updateCrop(id, data);
      return { crop: response.data.crop, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateCropStatus = createAsyncThunk(
  'crops/updateStatus',
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const response = await cropService.updateCropStatus(id, status);
      return { crop: response.data.crop, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const uploadCropImage = createAsyncThunk(
  'crops/uploadImage',
  async ({ id, formData }, { rejectWithValue }) => {
    try {
      const response = await cropService.uploadCropImage(id, formData);
      return { crop: response.data.crop, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const deleteCrop = createAsyncThunk(
  'crops/delete',
  async (id, { rejectWithValue }) => {
    try {
      const response = await cropService.deleteCrop(id);
      return { id, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

const initialState = {
  crops: [],
  current: null,
  options: [],
  pagination: null,
  status: 'idle',
  actionStatus: 'idle',
  error: null,
  actionError: null,
  lastMessage: null,
};

const cropsSlice = createSlice({
  name: 'crops',
  initialState,
  reducers: {
    clearCropsError(state) {
      state.error = null;
      state.actionError = null;
    },
    clearCropsMessage(state) {
      state.lastMessage = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCrops.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCrops.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.crops = action.payload.crops;
        state.pagination = action.payload.pagination || null;
      })
      .addCase(fetchCrops.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchCropById.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCropById.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.current = action.payload.crop;
      })
      .addCase(fetchCropById.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchCropOptions.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchCropOptions.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.options = action.payload.crops || [];
      })
      .addCase(fetchCropOptions.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(createCrop.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(createCrop.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
      })
      .addCase(createCrop.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(updateCrop.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(updateCrop.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.crops = state.crops.map((crop) =>
          crop.id === action.payload.crop.id ? action.payload.crop : crop
        );
      })
      .addCase(updateCrop.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(updateCropStatus.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(updateCropStatus.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.crops = state.crops.map((crop) =>
          crop.id === action.payload.crop.id ? action.payload.crop : crop
        );
      })
      .addCase(updateCropStatus.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(uploadCropImage.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(uploadCropImage.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.crops = state.crops.map((crop) =>
          crop.id === action.payload.crop.id ? action.payload.crop : crop
        );
      })
      .addCase(uploadCropImage.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(deleteCrop.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(deleteCrop.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.crops = state.crops.filter((crop) => crop.id !== action.payload.id);
      })
      .addCase(deleteCrop.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      });
  },
});

export const { clearCropsError, clearCropsMessage } = cropsSlice.actions;

export const selectCrops = (state) => state.crops;

export default cropsSlice.reducer;

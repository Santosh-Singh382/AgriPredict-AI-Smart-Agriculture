import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { userService } from '../../services/userService.js';
import { authService } from '../../services/authService.js';
import { localStorageService } from '../../utils/localStorageService.js';
import { getErrorMessage } from '../../utils/helpers.js';

export const fetchProfile = createAsyncThunk('profile/fetch', async (_, { rejectWithValue }) => {
  try {
    const response = await userService.getProfile();
    return response.data.user;
  } catch (error) {
    return rejectWithValue(getErrorMessage(error));
  }
});

export const updateProfile = createAsyncThunk('profile/update', async (data, { rejectWithValue }) => {
  try {
    const response = await userService.updateProfile(data);
    return response.data.user;
  } catch (error) {
    return rejectWithValue(getErrorMessage(error));
  }
});

export const updateProfileWithAvatar = createAsyncThunk(
  'profile/updateWithAvatar',
  async (formData, { rejectWithValue }) => {
    try {
      const response = await authService.updateProfile(formData);
      return response.data.user;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const changePassword = createAsyncThunk(
  'profile/changePassword',
  async (data, { rejectWithValue }) => {
    try {
      const response = await userService.changePassword(data);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const uploadAvatar = createAsyncThunk(
  'profile/uploadAvatar',
  async (formData, { rejectWithValue }) => {
    try {
      const response = await userService.uploadAvatar(formData);
      return response.data.user;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

const initialState = {
  profile: null,
  status: 'idle',
  updateStatus: 'idle',
  avatarStatus: 'idle',
  passwordStatus: 'idle',
  message: null,
  error: null,
};

const profileSlice = createSlice({
  name: 'profile',
  initialState,
  reducers: {
    clearProfileError(state) {
      state.error = null;
    },
    clearProfileMessage(state) {
      state.message = null;
    },
    resetProfileStatus(state) {
      state.updateStatus = 'idle';
      state.avatarStatus = 'idle';
      state.passwordStatus = 'idle';
      state.message = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProfile.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchProfile.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.profile = action.payload;
      })
      .addCase(fetchProfile.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(updateProfile.pending, (state) => {
        state.updateStatus = 'loading';
        state.error = null;
      })
      .addCase(updateProfile.fulfilled, (state, action) => {
        state.updateStatus = 'succeeded';
        state.profile = action.payload;
        state.message = 'Profile updated successfully';
        localStorageService.setUser(action.payload);
      })
      .addCase(updateProfile.rejected, (state, action) => {
        state.updateStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(updateProfileWithAvatar.pending, (state) => {
        state.updateStatus = 'loading';
        state.error = null;
      })
      .addCase(updateProfileWithAvatar.fulfilled, (state, action) => {
        state.updateStatus = 'succeeded';
        state.profile = action.payload;
        state.message = 'Profile updated successfully';
        localStorageService.setUser(action.payload);
      })
      .addCase(updateProfileWithAvatar.rejected, (state, action) => {
        state.updateStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(changePassword.pending, (state) => {
        state.passwordStatus = 'loading';
        state.error = null;
      })
      .addCase(changePassword.fulfilled, (state, action) => {
        state.passwordStatus = 'succeeded';
        state.message = action.payload.message;
      })
      .addCase(changePassword.rejected, (state, action) => {
        state.passwordStatus = 'failed';
        state.error = action.payload;
      })
      .addCase(uploadAvatar.pending, (state) => {
        state.avatarStatus = 'loading';
        state.error = null;
      })
      .addCase(uploadAvatar.fulfilled, (state, action) => {
        state.avatarStatus = 'succeeded';
        state.profile = action.payload;
        state.message = 'Profile image updated successfully';
        localStorageService.setUser(action.payload);
      })
      .addCase(uploadAvatar.rejected, (state, action) => {
        state.avatarStatus = 'failed';
        state.error = action.payload;
      });
  },
});

export const { clearProfileError, clearProfileMessage, resetProfileStatus } = profileSlice.actions;

export const selectProfile = (state) => state.profile;

export default profileSlice.reducer;

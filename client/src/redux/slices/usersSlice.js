import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { userService } from '../../services/userService.js';
import { getErrorMessage } from '../../utils/helpers.js';

export const fetchUsers = createAsyncThunk(
  'users/fetchAll',
  async (params, { rejectWithValue }) => {
    try {
      const response = await userService.getAllUsers(params);
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const fetchUserStats = createAsyncThunk(
  'users/fetchStats',
  async (_, { rejectWithValue }) => {
    try {
      const response = await userService.getUserStats();
      return response.data;
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateUserStatus = createAsyncThunk(
  'users/updateStatus',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await userService.updateUserStatus(id, data);
      return { id, user: response.data.user, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const updateUser = createAsyncThunk(
  'users/update',
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const response = await userService.updateUser(id, data);
      return { id, user: response.data.user, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

export const deleteUser = createAsyncThunk(
  'users/delete',
  async (id, { rejectWithValue }) => {
    try {
      const response = await userService.deleteUser(id);
      return { id, message: response.data.message };
    } catch (error) {
      return rejectWithValue(getErrorMessage(error));
    }
  }
);

const initialState = {
  users: [],
  stats: { total: 0, farmers: 0, buyers: 0, admins: 0, verified: 0, newUsers: 0 },
  pagination: null,
  status: 'idle',
  actionStatus: 'idle',
  error: null,
  actionError: null,
  lastMessage: null,
};

const usersSlice = createSlice({
  name: 'users',
  initialState,
  reducers: {
    clearUsersError(state) {
      state.error = null;
      state.actionError = null;
    },
    clearUsersMessage(state) {
      state.lastMessage = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.users = action.payload.users;
        state.pagination = action.payload.pagination || null;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(fetchUserStats.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchUserStats.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.stats = action.payload;
      })
      .addCase(fetchUserStats.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload;
      })
      .addCase(updateUser.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(updateUser.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.users = state.users.map((user) =>
          user.id === action.payload.id ? action.payload.user : user
        );
      })
      .addCase(updateUser.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(updateUserStatus.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(updateUserStatus.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.users = state.users.map((user) =>
          user.id === action.payload.id ? action.payload.user : user
        );
      })
      .addCase(updateUserStatus.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      })
      .addCase(deleteUser.pending, (state) => {
        state.actionStatus = 'loading';
        state.actionError = null;
      })
      .addCase(deleteUser.fulfilled, (state, action) => {
        state.actionStatus = 'succeeded';
        state.lastMessage = action.payload.message;
        state.users = state.users.filter((user) => user.id !== action.payload.id);
      })
      .addCase(deleteUser.rejected, (state, action) => {
        state.actionStatus = 'failed';
        state.actionError = action.payload;
      });
  },
});

export const { clearUsersError, clearUsersMessage } = usersSlice.actions;

export const selectUsers = (state) => state.users;

export default usersSlice.reducer;

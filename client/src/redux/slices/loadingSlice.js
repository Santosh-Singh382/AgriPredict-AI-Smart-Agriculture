import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  pending: 0,
};

const loadingSlice = createSlice({
  name: 'loading',
  initialState,
  reducers: {
    showLoading(state) {
      state.pending += 1;
    },
    hideLoading(state) {
      state.pending = Math.max(0, state.pending - 1);
    },
    resetLoading(state) {
      state.pending = 0;
    },
  },
});

export const { showLoading, hideLoading, resetLoading } = loadingSlice.actions;

export const selectLoading = (state) => ({
  isLoading: state.loading.pending > 0,
});

export default loadingSlice.reducer;

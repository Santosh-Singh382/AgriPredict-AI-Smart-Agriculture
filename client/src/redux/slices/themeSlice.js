import { createSlice } from '@reduxjs/toolkit';
import { localStorageService } from '../../utils/localStorageService.js';

const initialState = {
  mode: localStorageService.getTheme(),
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    toggleTheme(state) {
      state.mode = state.mode === 'dark' ? 'light' : 'dark';
      localStorageService.setTheme(state.mode);
    },
    setTheme(state, action) {
      state.mode = action.payload;
      localStorageService.setTheme(state.mode);
    },
  },
});

export const { toggleTheme, setTheme } = themeSlice.actions;

export const selectTheme = (state) => state.theme;

export default themeSlice.reducer;

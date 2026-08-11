import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice.js';
import themeReducer from './slices/themeSlice.js';
import loadingReducer from './slices/loadingSlice.js';
import usersReducer from './slices/usersSlice.js';
import profileReducer from './slices/profileSlice.js';
import cropReducer from './slices/cropSlice.js';
import marketReducer from './slices/marketSlice.js';
import priceReducer from './slices/priceSlice.js';
import analyticsReducer from './slices/analyticsSlice.js';
import predictionReducer from './slices/predictionSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    theme: themeReducer,
    loading: loadingReducer,
    users: usersReducer,
    profile: profileReducer,
    crops: cropReducer,
    markets: marketReducer,
    prices: priceReducer,
    analytics: analyticsReducer,
    predictions: predictionReducer,
  },
});

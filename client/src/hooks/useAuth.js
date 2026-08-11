import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  loginUser,
  registerUser,
  logoutUser,
  fetchProfile,
  updateProfile,
  forgotPassword,
  resetPassword,
  verifyEmail,
  clearError,
} from '../redux/slices/authSlice.js';
import { selectAuth } from '../redux/slices/authSlice.js';

export function useAuth() {
  const dispatch = useDispatch();
  const auth = useSelector(selectAuth);

  return {
    ...auth,
    login: useCallback((credentials) => dispatch(loginUser(credentials)), [dispatch]),
    register: useCallback((data) => dispatch(registerUser(data)), [dispatch]),
    logout: useCallback(() => dispatch(logoutUser()), [dispatch]),
    fetchProfile: useCallback(() => dispatch(fetchProfile()), [dispatch]),
    updateProfile: useCallback((formData) => dispatch(updateProfile(formData)), [dispatch]),
    forgotPassword: useCallback((email) => dispatch(forgotPassword(email)), [dispatch]),
    resetPassword: useCallback((payload) => dispatch(resetPassword(payload)), [dispatch]),
    verifyEmail: useCallback((token) => dispatch(verifyEmail(token)), [dispatch]),
    clearError: useCallback(() => dispatch(clearError()), [dispatch]),
  };
}

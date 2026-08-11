import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchProfile,
  updateProfile,
  changePassword,
  uploadAvatar,
  clearProfileError,
  resetProfileStatus,
  selectProfile,
} from '../redux/slices/profileSlice.js';

export function useProfile() {
  const dispatch = useDispatch();
  const profile = useSelector(selectProfile);

  useEffect(() => {
    if (profile.status === 'idle') {
      dispatch(fetchProfile());
    }
  }, [profile.status, dispatch]);

  const update = useCallback((data) => dispatch(updateProfile(data)), [dispatch]);
  const changePasswordAction = useCallback(
    (data) => dispatch(changePassword(data)),
    [dispatch]
  );
  const uploadAvatarAction = useCallback(
    (formData) => dispatch(uploadAvatar(formData)),
    [dispatch]
  );
  const clearError = useCallback(() => dispatch(clearProfileError()), [dispatch]);
  const resetStatus = useCallback(() => dispatch(resetProfileStatus()), [dispatch]);

  return {
    profile: profile.profile,
    status: profile.status,
    updateStatus: profile.updateStatus,
    avatarStatus: profile.avatarStatus,
    passwordStatus: profile.passwordStatus,
    message: profile.message,
    error: profile.error,
    update,
    changePassword: changePasswordAction,
    uploadAvatar: uploadAvatarAction,
    clearError,
    resetStatus,
  };
}

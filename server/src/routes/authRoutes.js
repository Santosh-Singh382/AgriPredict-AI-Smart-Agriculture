import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import { authLimiter } from '../middlewares/rateLimiter.js';
import { uploadProfileImage } from '../middlewares/upload.js';
import {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
  verifyEmailValidator,
} from '../validators/authValidator.js';
import { updateProfileValidator } from '../validators/userValidator.js';
import {
  register,
  verifyEmail,
  login,
  refreshToken,
  logout,
  forgotPassword,
  resetPassword,
  getProfile,
  updateProfile,
} from '../controllers/authController.js';

const router = Router();

router.post('/register', authLimiter, registerValidator, validate, register);
router.get('/verify-email/:token', verifyEmailValidator, validate, verifyEmail);
router.post('/login', authLimiter, loginValidator, validate, login);
router.post('/refresh-token', refreshToken);
router.post('/logout', protect, logout);
router.post('/forgot-password', authLimiter, forgotPasswordValidator, validate, forgotPassword);
router.post('/reset-password/:token', resetPasswordValidator, validate, resetPassword);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, uploadProfileImage, updateProfileValidator, validate, updateProfile);

export default router;

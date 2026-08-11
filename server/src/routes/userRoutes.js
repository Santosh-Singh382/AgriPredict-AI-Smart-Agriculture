import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import { uploadProfileImage } from '../middlewares/upload.js';
import {
  getProfile,
  updateProfile,
  changePassword,
  uploadAvatarImage,
} from '../controllers/profileController.js';
import {
  updateProfileValidatorV2,
  changePasswordValidator,
} from '../validators/userValidator.js';

const router = Router();

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', updateProfileValidatorV2, validate, updateProfile);
router.put('/change-password', changePasswordValidator, validate, changePassword);
router.post('/upload-avatar', uploadProfileImage, uploadAvatarImage);

export default router;

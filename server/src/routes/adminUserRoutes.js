import { Router } from 'express';
import { protect } from '../middlewares/authMiddleware.js';
import { authorize } from '../middlewares/roleMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  userIdValidator,
  adminUpdateUserValidator,
  adminUpdateUserStatusValidator,
} from '../validators/userValidator.js';
import {
  getAllUsers,
  getUserById,
  getUserStats,
  updateUser,
  updateUserStatus,
  deleteUser,
} from '../controllers/userController.js';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/', getAllUsers);
router.get('/stats', getUserStats);
router.get('/:id', userIdValidator, validate, getUserById);
router.patch('/:id', userIdValidator, validate, adminUpdateUserValidator, validate, updateUser);
router.patch('/:id/status', userIdValidator, validate, adminUpdateUserStatusValidator, validate, updateUserStatus);
router.delete('/:id', userIdValidator, validate, deleteUser);

export default router;

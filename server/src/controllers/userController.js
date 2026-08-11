import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import User, { ROLES } from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { sanitizeUser } from '../utils/sanitize.js';
import { deleteAvatar } from '../utils/cloudinaryUpload.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const deleteProfileImage = async (user) => {
  if (!user?.profileImage) return;
  if (user.profileImageProvider === 'cloudinary' || user.profileImage.startsWith('http')) {
    await deleteAvatar(user.profileImage, user.profileImageProvider, user.profileImagePublicId);
    return;
  }
  const filePath = path.join(__dirname, '../../public', user.profileImage);
  fs.unlink(filePath, () => {});
};

export const getAllUsers = asyncHandler(async (req, res) => {
  const { search = '', role = '', status = '', page = 1, limit = 20 } = req.query;

  const safePage = Math.max(parseInt(page, 10) || 1, 1);
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const skip = (safePage - 1) * safeLimit;

  const query = {};

  if (search) {
    query.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
      { state: { $regex: search, $options: 'i' } },
      { district: { $regex: search, $options: 'i' } },
      { village: { $regex: search, $options: 'i' } },
    ];
  }

  if (role) {
    query.role = role;
  }

  if (status) {
    if (status === 'active') query.isActive = true;
    else if (status === 'inactive') query.isActive = false;
    else if (status === 'verified') query.isVerified = true;
    else if (status === 'unverified') query.isVerified = false;
  }

  const [users, total] = await Promise.all([
    User.find(query).sort('-createdAt').skip(skip).limit(safeLimit),
    User.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      users: users.map(sanitizeUser),
      pagination: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) },
    },
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }
  res.json({ success: true, data: { user: sanitizeUser(user) } });
});

export const getUserStats = asyncHandler(async (req, res) => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [total, farmers, buyers, admins, verified, newUsers] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'farmer' }),
    User.countDocuments({ role: 'buyer' }),
    User.countDocuments({ role: 'admin' }),
    User.countDocuments({ isVerified: true }),
    User.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
  ]);

  res.json({
    success: true,
    data: { total, farmers, buyers, admins, verified, newUsers },
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(id).select('+refreshTokenHash');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const allowedFields = ['fullName', 'phone', 'state', 'district', 'village', 'role'];
  const changes = {};

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined && req.body[field] !== '') {
      changes[field] = field === 'role' ? req.body[field] : String(req.body[field]).trim();
    }
  });

  if (req.body.isActive !== undefined) {
    if (typeof req.body.isActive !== 'boolean') {
      throw new AppError('isActive must be a boolean.', 400);
    }
    changes.isActive = req.body.isActive;
  }

  if (req.body.isVerified !== undefined) {
    if (typeof req.body.isVerified !== 'boolean') {
      throw new AppError('isVerified must be a boolean.', 400);
    }
    changes.isVerified = req.body.isVerified;
  }

  if (Object.keys(changes).length === 0) {
    throw new AppError('No valid fields provided to update.', 400);
  }

  if (changes.role && !Object.values(ROLES).includes(changes.role)) {
    throw new AppError('Role must be either farmer, buyer or admin.', 400);
  }

  if (String(user._id) === String(req.user._id)) {
    const requestedRole = changes.role;
    const deactivatingSelf = changes.isActive === false;
    const demotingSelf = requestedRole && requestedRole !== 'admin';
    if (requestedRole && requestedRole !== user.role && requestedRole !== 'admin') {
      throw new AppError('You cannot change your own role.', 400);
    }
    if (demotingSelf) {
      throw new AppError('You cannot remove your own admin privileges.', 400);
    }
    if (deactivatingSelf) {
      throw new AppError('You cannot deactivate your own account.', 400);
    }
  }

  if (changes.isActive === false) {
    user.clearRefreshToken();
  }

  Object.assign(user, changes);
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'User updated successfully.',
    data: { user: sanitizeUser(user) },
  });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (String(id) === String(req.user._id)) {
    throw new AppError('You cannot delete your own account.', 400);
  }

  const user = await User.findById(id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (user.role === ROLES.ADMIN) {
    throw new AppError('Admin accounts cannot be deleted.', 400);
  }

  await deleteProfileImage(user);
  await user.deleteOne();

  res.json({ success: true, message: 'User deleted successfully.' });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { isActive, isVerified } = req.body;

  const user = await User.findById(id).select('+refreshTokenHash');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  if (isActive === false) {
    if (String(user._id) === String(req.user._id)) {
      throw new AppError('You cannot deactivate your own account.', 400);
    }
    user.clearRefreshToken();
  }

  if (typeof isActive === 'boolean') {
    user.isActive = isActive;
  }
  if (typeof isVerified === 'boolean') {
    user.isVerified = isVerified;
  }

  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    message: 'User status updated successfully.',
    data: { user: sanitizeUser(user) },
  });
});

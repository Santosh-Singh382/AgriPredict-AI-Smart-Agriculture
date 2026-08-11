import { env } from '../config/env.js';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { sanitizeUser } from '../utils/sanitize.js';
import { uploadAvatar, deleteAvatar } from '../utils/cloudinaryUpload.js';

export const getProfile = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: sanitizeUser(req.user) } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const basicFields = [
    'fullName',
    'phone',
    'gender',
    'address',
    'state',
    'district',
    'village',
    'pincode',
    'language',
  ];

  basicFields.forEach((field) => {
    if (req.body[field] !== undefined && req.body[field] !== '') {
      if (field === 'gender' || field === 'language') {
        user[field] = req.body[field];
      } else {
        user[field] = String(req.body[field]).trim();
      }
    }
  });

  if (req.body.dob !== undefined && req.body.dob !== '') {
    const dob = new Date(req.body.dob);
    if (Number.isNaN(dob.getTime())) {
      throw new AppError('Please provide a valid date of birth.', 400);
    }
    user.dob = dob;
  }

  if (req.body.farmerProfile && user.role === 'farmer') {
    const allowedFarmerFields = [
      'landArea',
      'landUnit',
      'soilType',
      'irrigationType',
      'farmingExperience',
      'primaryCrop',
      'secondaryCrop',
      'farmLatitude',
      'farmLongitude',
    ];
    allowedFarmerFields.forEach((field) => {
      if (req.body.farmerProfile[field] !== undefined) {
        const value = req.body.farmerProfile[field];
        if (value === '' || value === null) {
          if (field === 'farmLatitude' || field === 'farmLongitude') {
            user.farmerProfile[field] = null;
          } else if (field === 'landArea' || field === 'farmingExperience') {
            user.farmerProfile[field] = 0;
          } else {
            user.farmerProfile[field] = '';
          }
          return;
        }
        if (field === 'landArea' || field === 'farmingExperience') {
          user.farmerProfile[field] = Number(value);
        } else if (field === 'farmLatitude' || field === 'farmLongitude') {
          user.farmerProfile[field] = Number(value);
        } else {
          user.farmerProfile[field] = String(value).trim();
        }
      }
    });
  }

  if (req.body.buyerProfile && user.role === 'buyer') {
    const allowedBuyerFields = ['companyName', 'gstNumber', 'businessType'];
    allowedBuyerFields.forEach((field) => {
      if (req.body.buyerProfile[field] !== undefined) {
        const value = req.body.buyerProfile[field];
        user.buyerProfile[field] =
          value === '' || value === null ? '' : String(value).trim().toUpperCase();
      }
    });
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user: sanitizeUser(user) },
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new AppError('Your current password is incorrect.', 400);
  }

  user.password = newPassword;
  user.clearRefreshToken();
  await user.save();

  res.json({ success: true, message: 'Password changed successfully. Please log in again.' });
});

export const uploadAvatarImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please provide a profile image.', 400);
  }

  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError('User not found.', 404);
  }

  const previous = user.profileImage;
  const previousProvider = user.profileImageProvider;
  const previousPublicId = user.profileImagePublicId;

  const uploaded = await uploadAvatar(req.file);

  user.profileImage = uploaded.url;
  user.profileImageProvider = uploaded.provider;
  user.profileImagePublicId = uploaded.publicId || '';
  await user.save({ validateBeforeSave: false });

  if (previous && previous !== uploaded.url) {
    await deleteAvatar(previous, previousProvider, previousPublicId);
  }

  res.json({
    success: true,
    message: 'Profile image uploaded successfully.',
    data: { user: sanitizeUser(user), provider: uploaded.provider },
  });
});

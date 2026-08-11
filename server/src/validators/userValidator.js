import { body, param } from 'express-validator';
import { GENDERS, LANGUAGES, SOIL_TYPES, IRRIGATION_TYPES, LAND_UNITS } from '../models/User.js';

export const updateProfileValidator = [
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 3, max: 80 }).withMessage('Full name must be between 3 and 80 characters'),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[1-9]\d{9,14}$/).withMessage('Please provide a valid phone number'),
  body('state').optional().trim().isLength({ max: 80 }).withMessage('State cannot exceed 80 characters'),
  body('district').optional().trim().isLength({ max: 80 }).withMessage('District cannot exceed 80 characters'),
  body('village').optional().trim().isLength({ max: 80 }).withMessage('Village cannot exceed 80 characters'),
];

export const userIdValidator = [
  param('id').isMongoId().withMessage('Invalid user id.'),
];

export const adminUpdateUserValidator = [
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 3, max: 80 }).withMessage('Full name must be between 3 and 80 characters'),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[1-9]\d{9,14}$/).withMessage('Please provide a valid phone number'),
  body('state').optional().trim().isLength({ max: 80 }).withMessage('State cannot exceed 80 characters'),
  body('district').optional().trim().isLength({ max: 80 }).withMessage('District cannot exceed 80 characters'),
  body('village').optional().trim().isLength({ max: 80 }).withMessage('Village cannot exceed 80 characters'),
  body('role').optional().isIn(['farmer', 'buyer', 'admin']).withMessage('Role must be either farmer, buyer or admin'),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('isVerified').optional().isBoolean().withMessage('isVerified must be a boolean'),
];

export const updateProfileValidatorV2 = [
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 3, max: 80 }).withMessage('Full name must be between 3 and 80 characters'),
  body('phone')
    .optional()
    .trim()
    .matches(/^\+?[1-9]\d{9,14}$/).withMessage('Please provide a valid phone number'),
  body('gender').optional().isIn(GENDERS).withMessage('Gender must be male, female or other'),
  body('dob').optional().isISO8601().withMessage('Please provide a valid date of birth'),
  body('address').optional().trim().isLength({ max: 200 }).withMessage('Address cannot exceed 200 characters'),
  body('state').optional().trim().isLength({ max: 80 }).withMessage('State cannot exceed 80 characters'),
  body('district').optional().trim().isLength({ max: 80 }).withMessage('District cannot exceed 80 characters'),
  body('village').optional().trim().isLength({ max: 80 }).withMessage('Village cannot exceed 80 characters'),
  body('pincode')
    .optional()
    .trim()
    .matches(/^\d{6}$/).withMessage('Please provide a valid 6-digit pincode'),
  body('language').optional().isIn(LANGUAGES).withMessage('Please select a valid language'),
  body('farmerProfile').optional().isObject().withMessage('farmerProfile must be an object'),
  body('farmerProfile.landArea').optional().isFloat({ min: 0, max: 100000 }).withMessage('Land area must be a valid number'),
  body('farmerProfile.landUnit').optional().isIn(LAND_UNITS).withMessage('Please select a valid land unit'),
  body('farmerProfile.soilType').optional().isIn(SOIL_TYPES).withMessage('Please select a valid soil type'),
  body('farmerProfile.irrigationType').optional().isIn(IRRIGATION_TYPES).withMessage('Please select a valid irrigation type'),
  body('farmerProfile.farmingExperience')
    .optional()
    .isInt({ min: 0, max: 100 })
    .withMessage('Farming experience must be between 0 and 100 years'),
  body('farmerProfile.primaryCrop').optional().trim().isLength({ max: 60 }).withMessage('Primary crop cannot exceed 60 characters'),
  body('farmerProfile.secondaryCrop').optional().trim().isLength({ max: 60 }).withMessage('Secondary crop cannot exceed 60 characters'),
  body('farmerProfile.farmLatitude').optional().isFloat({ min: -90, max: 90 }).withMessage('Latitude must be between -90 and 90'),
  body('farmerProfile.farmLongitude').optional().isFloat({ min: -180, max: 180 }).withMessage('Longitude must be between -180 and 180'),
  body('buyerProfile').optional().isObject().withMessage('buyerProfile must be an object'),
  body('buyerProfile.companyName').optional().trim().isLength({ max: 120 }).withMessage('Company name cannot exceed 120 characters'),
  body('buyerProfile.gstNumber')
    .optional()
    .matches(/^[0-9A-Za-z]{15}$/)
    .withMessage('Please provide a valid 15-character GST number'),
  body('buyerProfile.businessType').optional().trim().isLength({ max: 80 }).withMessage('Business type cannot exceed 80 characters'),
];

export const changePasswordValidator = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .notEmpty().withMessage('New password is required')
    .isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
    .matches(/[a-z]/).withMessage('New password must contain at least one lowercase letter')
    .matches(/[A-Z]/).withMessage('New password must contain at least one uppercase letter')
    .matches(/\d/).withMessage('New password must contain at least one number')
    .custom((value, { req }) => value !== req.body.currentPassword)
    .withMessage('New password must be different from your current password'),
];

export const uploadAvatarValidator = [];

export const adminUpdateUserStatusValidator = [
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean'),
  body('isVerified').optional().isBoolean().withMessage('isVerified must be a boolean'),
  body()
    .custom((_, { req }) => {
      const hasField = req.body.isActive !== undefined || req.body.isVerified !== undefined;
      if (!hasField) {
        throw new Error('Provide at least one of isActive or isVerified');
      }
      return true;
    })
    .withMessage('Provide at least one of isActive or isVerified'),
];

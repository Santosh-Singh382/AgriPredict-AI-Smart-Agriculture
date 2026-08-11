import { body, param } from 'express-validator';

const passwordChecks = [
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[a-z]/).withMessage('Password must contain at least one lowercase letter')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/\d/).withMessage('Password must contain at least one number'),
];

export const registerValidator = [
  body('fullName')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .isLength({ min: 3, max: 80 }).withMessage('Full name must be between 3 and 80 characters'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('phone')
    .trim()
    .notEmpty().withMessage('Phone number is required')
    .matches(/^\+?[1-9]\d{9,14}$/).withMessage('Please provide a valid phone number'),
  ...passwordChecks,
  body('role')
    .optional()
    .isIn(['farmer', 'buyer']).withMessage('Role must be either farmer or buyer'),
  body('state').optional().trim().isLength({ max: 80 }).withMessage('State cannot exceed 80 characters'),
  body('district').optional().trim().isLength({ max: 80 }).withMessage('District cannot exceed 80 characters'),
  body('village').optional().trim().isLength({ max: 80 }).withMessage('Village cannot exceed 80 characters'),
];

export const loginValidator = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
  body('rememberMe').optional().isBoolean().withMessage('rememberMe must be a boolean'),
];

export const forgotPasswordValidator = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email address')
    .normalizeEmail(),
];

export const resetPasswordValidator = [
  param('token').notEmpty().withMessage('Reset token is required'),
  ...passwordChecks,
];

export const verifyEmailValidator = [
  param('token').notEmpty().withMessage('Verification token is required'),
];

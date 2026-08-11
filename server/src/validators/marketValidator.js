import { body } from 'express-validator';
import { RESOURCE_STATUSES } from '../models/Crop.js';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const phoneRule = body('contactNumber')
  .optional({ values: 'falsy' })
  .trim()
  .matches(/^\+?[1-9]\d{9,14}$/).withMessage('Please provide a valid contact number');

export const createMarketValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Market name is required')
    .isLength({ min: 2, max: 120 }).withMessage('Market name must be between 2 and 120 characters'),
  body('state')
    .trim()
    .notEmpty().withMessage('State is required')
    .isLength({ max: 60 }).withMessage('State cannot exceed 60 characters'),
  body('district')
    .trim()
    .notEmpty().withMessage('District is required')
    .isLength({ max: 60 }).withMessage('District cannot exceed 60 characters'),
  body('city')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 60 }).withMessage('City cannot exceed 60 characters'),
  body('address')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 300 }).withMessage('Address cannot exceed 300 characters'),
  body('latitude')
    .optional({ values: 'falsy' })
    .isFloat({ min: -90, max: 90 }).withMessage('Latitude must be between -90 and 90'),
  body('longitude')
    .optional({ values: 'falsy' })
    .isFloat({ min: -180, max: 180 }).withMessage('Longitude must be between -180 and 180'),
  phoneRule,
  body('workingDays')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 100 }).withMessage('Working days cannot exceed 100 characters'),
  body('openingTime')
    .optional({ values: 'falsy' })
    .matches(TIME_PATTERN).withMessage('Opening time must be in HH:MM format (24-hour)'),
  body('closingTime')
    .optional({ values: 'falsy' })
    .matches(TIME_PATTERN).withMessage('Closing time must be in HH:MM format (24-hour)'),
  body('status')
    .optional({ values: 'falsy' })
    .isIn(RESOURCE_STATUSES).withMessage('Status must be active or inactive'),
];

export const updateMarketValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 120 }).withMessage('Market name must be between 2 and 120 characters'),
  body('state')
    .optional()
    .trim()
    .isLength({ max: 60 }).withMessage('State cannot exceed 60 characters'),
  body('district')
    .optional()
    .trim()
    .isLength({ max: 60 }).withMessage('District cannot exceed 60 characters'),
  body('city')
    .optional()
    .trim()
    .isLength({ max: 60 }).withMessage('City cannot exceed 60 characters'),
  body('address')
    .optional()
    .trim()
    .isLength({ max: 300 }).withMessage('Address cannot exceed 300 characters'),
  body('latitude')
    .optional({ values: 'falsy' })
    .isFloat({ min: -90, max: 90 }).withMessage('Latitude must be between -90 and 90'),
  body('longitude')
    .optional({ values: 'falsy' })
    .isFloat({ min: -180, max: 180 }).withMessage('Longitude must be between -180 and 180'),
  phoneRule,
  body('workingDays')
    .optional()
    .trim()
    .isLength({ max: 100 }).withMessage('Working days cannot exceed 100 characters'),
  body('openingTime')
    .optional()
    .matches(TIME_PATTERN).withMessage('Opening time must be in HH:MM format (24-hour)'),
  body('closingTime')
    .optional()
    .matches(TIME_PATTERN).withMessage('Closing time must be in HH:MM format (24-hour)'),
  body('status')
    .optional()
    .isIn(RESOURCE_STATUSES).withMessage('Status must be active or inactive'),
  body()
    .custom((_, { req }) => {
      if (Object.keys(req.body || {}).length === 0) {
        throw new Error('Provide at least one field to update');
      }
      return true;
    })
    .withMessage('Provide at least one field to update'),
];

export const updateMarketStatusValidator = [
  body('status')
    .notEmpty().withMessage('Status is required')
    .isIn(RESOURCE_STATUSES).withMessage('Status must be active or inactive'),
];

import { body, param, query } from 'express-validator';
import { UNITS } from '../models/Crop.js';

const unitRule = body('unit')
  .optional({ values: 'falsy' })
  .isIn(UNITS).withMessage('Please select a valid unit');

const cropMarketRules = [
  body('crop').isMongoId().withMessage('Please select a valid crop'),
  body('market').isMongoId().withMessage('Please select a valid market'),
];

export const predictValidator = [
  ...cropMarketRules,
  body('date')
    .notEmpty().withMessage('Prediction date is required')
    .isISO8601().withMessage('Please provide a valid prediction date'),
  unitRule,
];

export const forecastValidator = [
  ...cropMarketRules,
  body('startDate')
    .notEmpty().withMessage('Forecast start date is required')
    .isISO8601().withMessage('Please provide a valid start date'),
  body('days')
    .notEmpty().withMessage('Forecast duration is required')
    .isInt({ min: 1, max: 30 }).withMessage('Forecast duration must be between 1 and 30 days'),
  unitRule,
];

export const predictionIdValidator = [
  param('id').isMongoId().withMessage('Invalid prediction id.'),
];

export const cropIdValidator = [
  param('cropId').isMongoId().withMessage('Please provide a valid crop id.'),
];

export const historyQueryValidator = [
  query('crop').optional().isMongoId().withMessage('Please provide a valid crop id'),
  query('market').optional().isMongoId().withMessage('Please provide a valid market id'),
  query('state').optional().trim().isLength({ max: 60 }).withMessage('State is too long'),
  query('district').optional().trim().isLength({ max: 60 }).withMessage('District is too long'),
  query('from').optional().isISO8601().withMessage('Please provide a valid "from" date'),
  query('to').optional().isISO8601().withMessage('Please provide a valid "to" date'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
];

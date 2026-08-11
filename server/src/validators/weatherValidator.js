import { body, param, query } from 'express-validator';

const locationQueryRules = [
  query('state').optional().trim().isLength({ max: 60 }).withMessage('State is too long'),
  query('district').optional().trim().isLength({ max: 60 }).withMessage('District is too long'),
  query('market').optional().trim().isLength({ max: 120 }).withMessage('Market is too long'),
];

export const currentWeatherValidator = [...locationQueryRules];

export const forecastQueryValidator = [
  ...locationQueryRules,
  query('days')
    .optional()
    .isInt({ min: 1, max: 16 })
    .withMessage('Forecast days must be between 1 and 16'),
];

export const historyQueryValidator = [
  ...locationQueryRules,
  query('from')
    .optional()
    .isISO8601()
    .withMessage('Please provide a valid "from" date'),
  query('to')
    .optional()
    .isISO8601()
    .withMessage('Please provide a valid "to" date'),
];

export const weatherImpactBodyValidator = [
  body('commodity').optional().trim().isLength({ max: 100 }).withMessage('Commodity is too long'),
  body('date').optional().isISO8601().withMessage('Please provide a valid date'),
  body('state').optional().trim().isLength({ max: 60 }).withMessage('State is too long'),
  body('district').optional().trim().isLength({ max: 60 }).withMessage('District is too long'),
  body('market').optional().trim().isLength({ max: 120 }).withMessage('Market is too long'),
];

// Admin-only: weather rule / provider configuration updates.
export const weatherConfigBodyValidator = [
  body('alertRules').optional().isObject().withMessage('alertRules must be an object'),
  body('cropRules').optional().isObject().withMessage('cropRules must be an object'),
  body('provider').optional().isObject().withMessage('provider must be an object'),
];

export const weatherHistoryActionValidator = [
  body('from').isISO8601().withMessage('Please provide a valid "from" date'),
  body('to').isISO8601().withMessage('Please provide a valid "to" date'),
  body('state').optional().trim().isLength({ max: 60 }).withMessage('State is too long'),
  body('district').optional().trim().isLength({ max: 60 }).withMessage('District is too long'),
  body('market').optional().trim().isLength({ max: 120 }).withMessage('Market is too long'),
];

export const weatherTrainActionValidator = [
  body('state').optional().trim().isLength({ max: 60 }).withMessage('State is too long'),
];
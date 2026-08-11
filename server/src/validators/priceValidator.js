import { body, query } from 'express-validator';
import { UNITS } from '../models/Crop.js';

export const priceSyncValidator = [
  body('state').optional({ values: 'falsy' }).trim().isLength({ max: 60 }).withMessage('State cannot exceed 60 characters'),
  body('district').optional({ values: 'falsy' }).trim().isLength({ max: 60 }).withMessage('District cannot exceed 60 characters'),
  body('market').optional({ values: 'falsy' }).trim().isLength({ max: 120 }).withMessage('Market cannot exceed 120 characters'),
];

const priceOrderCheck = (value, { req }) => {
  const { minPrice, maxPrice, modalPrice } = req.body;
  if (minPrice !== undefined && maxPrice !== undefined && Number(maxPrice) < Number(minPrice)) {
    throw new Error('Maximum price cannot be lower than minimum price');
  }
  if (modalPrice !== undefined) {
    if (minPrice !== undefined && Number(modalPrice) < Number(minPrice)) {
      throw new Error('Modal price cannot be lower than minimum price');
    }
    if (maxPrice !== undefined && Number(modalPrice) > Number(maxPrice)) {
      throw new Error('Modal price cannot be higher than maximum price');
    }
  }
  return true;
};

const priceFields = [
  body('crop').isMongoId().withMessage('Please select a valid crop'),
  body('market').isMongoId().withMessage('Please select a valid market'),
  body('date')
    .notEmpty().withMessage('Date is required')
    .isISO8601().withMessage('Please provide a valid date'),
  body('minPrice')
    .notEmpty().withMessage('Minimum price is required')
    .isFloat({ min: 0 }).withMessage('Minimum price must be a valid non-negative number'),
  body('maxPrice')
    .notEmpty().withMessage('Maximum price is required')
    .isFloat({ min: 0 }).withMessage('Maximum price must be a valid non-negative number'),
  body('modalPrice')
    .notEmpty().withMessage('Modal price is required')
    .isFloat({ min: 0 }).withMessage('Modal price must be a valid non-negative number'),
  body('unit')
    .optional({ values: 'falsy' })
    .isIn(UNITS).withMessage('Please select a valid unit'),
  body('source')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 120 }).withMessage('Source cannot exceed 120 characters'),
  body('remarks')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 500 }).withMessage('Remarks cannot exceed 500 characters'),
];

export const createPriceValidator = [...priceFields, body('date').custom(priceOrderCheck)];

export const updatePriceValidator = [
  body('crop').optional().isMongoId().withMessage('Please select a valid crop'),
  body('market').optional().isMongoId().withMessage('Please select a valid market'),
  body('date').optional().isISO8601().withMessage('Please provide a valid date'),
  body('minPrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('Minimum price must be a valid non-negative number'),
  body('maxPrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('Maximum price must be a valid non-negative number'),
  body('modalPrice')
    .optional()
    .isFloat({ min: 0 }).withMessage('Modal price must be a valid non-negative number'),
  body('unit').optional().isIn(UNITS).withMessage('Please select a valid unit'),
  body('source').optional().trim().isLength({ max: 120 }).withMessage('Source cannot exceed 120 characters'),
  body('remarks').optional().trim().isLength({ max: 500 }).withMessage('Remarks cannot exceed 500 characters'),
  body().custom((_, { req }) => {
    const keys = Object.keys(req.body || {});
    if (keys.length === 0) {
      throw new Error('Provide at least one field to update');
    }
    return true;
  }).withMessage('Provide at least one field to update'),
  body('date').custom(priceOrderCheck),
];

export const priceQueryValidator = [
  query('from').optional().isISO8601().withMessage('Please provide a valid "from" date'),
  query('to').optional().isISO8601().withMessage('Please provide a valid "to" date'),
  query('fromDate').optional().isISO8601().withMessage('Please provide a valid "fromDate" date'),
  query('toDate').optional().isISO8601().withMessage('Please provide a valid "toDate" date'),
  query('crop').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Please provide a valid crop'),
  query('market').optional({ values: 'falsy' }).trim().isLength({ max: 120 }).withMessage('Please provide a valid market'),
  query('state').optional({ values: 'falsy' }).trim().isLength({ max: 60 }).withMessage('State cannot exceed 60 characters'),
  query('district').optional({ values: 'falsy' }).trim().isLength({ max: 60 }).withMessage('District cannot exceed 60 characters'),
  query('variety').optional({ values: 'falsy' }).trim().isLength({ max: 100 }).withMessage('Variety cannot exceed 100 characters'),
];

export const historyQueryValidator = [
  ...priceQueryValidator,
  query('range')
    .optional()
    .isIn(['7d', '30d', '6m', '1y', 'custom']).withMessage('Range must be one of: 7d, 30d, 6m, 1y, custom'),
];

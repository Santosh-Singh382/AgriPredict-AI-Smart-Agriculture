import { body, param } from 'express-validator';
import { SEASONS, UNITS, RESOURCE_STATUSES } from '../models/Crop.js';
import { CATEGORY_SOURCES } from '../models/CropCategory.js';

export const resourceIdValidator = [
  param('id').isMongoId().withMessage('Invalid resource id.'),
];

const nameRule = body('name')
  .optional()
  .trim()
  .isLength({ min: 2, max: 100 }).withMessage('Crop name must be between 2 and 100 characters');

const categoryRule = body('category')
  .optional()
  .trim()
  .isLength({ max: 60 }).withMessage('Category cannot exceed 60 characters');

const seasonRule = body('season')
  .optional()
  .isIn(SEASONS).withMessage('Please select a valid season');

const seasonSourceRule = body('seasonSource')
  .optional()
  .isIn(['government', 'admin', 'reference', 'unknown']).withMessage('Please select a valid season source');

const categorySourceRule = body('categorySource')
  .optional()
  .isIn(CATEGORY_SOURCES).withMessage('Please select a valid category source');

const varietiesRule = body('varieties')
  .optional()
  .isArray({ max: 50 }).withMessage('Varieties must be an array of up to 50 names')
  .custom((value) => value.every((v) => typeof v === 'string' && v.trim().length <= 100))
  .withMessage('Each variety must be a string of at most 100 characters');

const createFields = [
  body('name')
    .trim()
    .notEmpty().withMessage('Crop name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Crop name must be between 2 and 100 characters'),
  body('scientificName')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 150 }).withMessage('Scientific name cannot exceed 150 characters'),
  categoryRule,
  categorySourceRule,
  body('variety')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 100 }).withMessage('Variety cannot exceed 100 characters'),
  varietiesRule,
  seasonRule,
  seasonSourceRule,
  body('description')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('expectedHarvestDuration')
    .optional({ values: 'falsy' })
    .isInt({ min: 0, max: 3650 }).withMessage('Expected harvest duration must be a valid number of days'),
  body('averageYield')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0, max: 100000 }).withMessage('Average yield must be a valid number'),
  body('unit')
    .optional({ values: 'falsy' })
    .isIn(UNITS).withMessage('Please select a valid unit'),
  body('status')
    .optional({ values: 'falsy' })
    .isIn(RESOURCE_STATUSES).withMessage('Status must be active or inactive'),
];

export const createCropValidator = createFields;

export const updateCropValidator = [
  nameRule,
  body('scientificName')
    .optional()
    .trim()
    .isLength({ max: 150 }).withMessage('Scientific name cannot exceed 150 characters'),
  categoryRule,
  categorySourceRule,
  body('variety')
    .optional()
    .trim()
    .isLength({ max: 100 }).withMessage('Variety cannot exceed 100 characters'),
  varietiesRule,
  seasonRule,
  seasonSourceRule,
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('expectedHarvestDuration')
    .optional({ values: 'falsy' })
    .isInt({ min: 0, max: 3650 }).withMessage('Expected harvest duration must be a valid number of days'),
  body('averageYield')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0, max: 100000 }).withMessage('Average yield must be a valid number'),
  body('unit')
    .optional()
    .isIn(UNITS).withMessage('Please select a valid unit'),
  body('status')
    .optional()
    .isIn(RESOURCE_STATUSES).withMessage('Status must be active or inactive'),
  body()
    .custom((_, { req }) => {
      const keys = Object.keys(req.body || {}).filter((key) => key !== 'image');
      if (keys.length === 0) {
        throw new Error('Provide at least one field to update');
      }
      return true;
    })
    .withMessage('Provide at least one field to update'),
];

export const updateCropStatusValidator = [
  body('status')
    .notEmpty().withMessage('Status is required')
    .isIn(RESOURCE_STATUSES).withMessage('Status must be active or inactive'),
];

export const createCropCategoryValidator = [
  body('name')
    .trim()
    .notEmpty().withMessage('Category name is required')
    .isLength({ max: 60 }).withMessage('Category name cannot exceed 60 characters'),
  body('categorySource')
    .optional({ values: 'falsy' })
    .isIn(CATEGORY_SOURCES).withMessage('Please select a valid category source'),
];

export const updateCropCategoryValidator = [
  body('name')
    .optional()
    .trim()
    .notEmpty().withMessage('Category name cannot be empty')
    .isLength({ max: 60 }).withMessage('Category name cannot exceed 60 characters'),
  body('categorySource')
    .optional({ values: 'falsy' })
    .isIn(CATEGORY_SOURCES).withMessage('Please select a valid category source'),
];

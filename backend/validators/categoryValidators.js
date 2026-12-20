import { body, param } from 'express-validator';

export const createCategoryValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Category name is required')
    .isLength({ max: 80 }),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 300 }),
  body('color').optional().trim(),
  body('sortOrder').optional().isInt({ min: 0 }),
];

export const updateCategoryValidator = [
  param('id').isMongoId().withMessage('Invalid category ID'),
  body('name').optional().trim().notEmpty().isLength({ max: 80 }),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 300 }),
  body('color').optional().trim(),
  body('sortOrder').optional().isInt({ min: 0 }),
  body('isActive').optional().isBoolean(),
];

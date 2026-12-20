import { body, param } from 'express-validator';

export const createBranchValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Branch name is required')
    .isLength({ max: 100 })
    .withMessage('Branch name cannot exceed 100 characters'),
  body('code')
    .trim()
    .notEmpty()
    .withMessage('Branch code is required')
    .isLength({ max: 20 })
    .withMessage('Branch code cannot exceed 20 characters'),
  body('phone').optional({ checkFalsy: true }).trim(),
  body('email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid email'),
  body('address').optional().isObject(),
];

export const updateBranchValidator = [
  param('id').isMongoId().withMessage('Invalid branch ID'),
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('code').optional().trim().notEmpty().isLength({ max: 20 }),
  body('phone').optional({ checkFalsy: true }).trim(),
  body('email').optional({ checkFalsy: true }).isEmail(),
  body('isActive').optional().isBoolean(),
  body('managerId').optional({ checkFalsy: true }).isMongoId(),
];

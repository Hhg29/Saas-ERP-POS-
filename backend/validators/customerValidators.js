import { body, param } from 'express-validator';

export const createCustomerValidator = [
  body('name').trim().notEmpty().withMessage('Customer name is required').isLength({ max: 150 }),
  body('email').optional({ checkFalsy: true }).isEmail(),
  body('phone').optional({ checkFalsy: true }).trim(),
  body('address').optional().isObject(),
  body('creditLimit').optional().isFloat({ min: 0 }),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  body('tags').optional().isArray(),
];

export const updateCustomerValidator = [
  param('id').isMongoId().withMessage('Invalid customer ID'),
  body('name').optional().trim().notEmpty().isLength({ max: 150 }),
  body('email').optional({ checkFalsy: true }).isEmail(),
  body('phone').optional({ checkFalsy: true }).trim(),
  body('creditLimit').optional().isFloat({ min: 0 }),
  body('isActive').optional().isBoolean(),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

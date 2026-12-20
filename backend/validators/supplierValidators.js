import { body, param } from 'express-validator';

export const createSupplierValidator = [
  body('name').trim().notEmpty().withMessage('Supplier name is required').isLength({ max: 150 }),
  body('contactPerson').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('email').optional({ checkFalsy: true }).isEmail().withMessage('Invalid email'),
  body('phone').optional({ checkFalsy: true }).trim(),
  body('address').optional().isObject(),
  body('paymentTerms').optional().trim(),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

export const updateSupplierValidator = [
  param('id').isMongoId().withMessage('Invalid supplier ID'),
  body('name').optional().trim().notEmpty().isLength({ max: 150 }),
  body('contactPerson').optional({ checkFalsy: true }).trim().isLength({ max: 100 }),
  body('email').optional({ checkFalsy: true }).isEmail(),
  body('phone').optional({ checkFalsy: true }).trim(),
  body('isActive').optional().isBoolean(),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

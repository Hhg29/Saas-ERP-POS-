import { body, param, query } from 'express-validator';

export const createProductValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ max: 200 }),
  body('sku')
    .trim()
    .notEmpty()
    .withMessage('SKU is required')
    .isLength({ max: 50 }),
  body('barcode').optional({ checkFalsy: true }).trim(),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
  body('categoryId').optional({ checkFalsy: true }).isMongoId(),
  body('costPrice').isFloat({ min: 0 }).withMessage('Cost price must be >= 0'),
  body('sellingPrice').isFloat({ min: 0 }).withMessage('Selling price must be >= 0'),
  body('taxPercent').optional().isFloat({ min: 0, max: 100 }),
  body('unit').optional().trim(),
  body('trackInventory').optional().isBoolean(),
  body('initialStock').optional().isFloat({ min: 0 }),
  body('branchId').optional({ checkFalsy: true }).isMongoId(),
];

export const updateProductValidator = [
  param('id').isMongoId().withMessage('Invalid product ID'),
  body('name').optional().trim().notEmpty().isLength({ max: 200 }),
  body('sku').optional().trim().notEmpty().isLength({ max: 50 }),
  body('barcode').optional({ checkFalsy: true }).trim(),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 1000 }),
  body('categoryId').optional({ checkFalsy: true }).isMongoId(),
  body('costPrice').optional().isFloat({ min: 0 }),
  body('sellingPrice').optional().isFloat({ min: 0 }),
  body('taxPercent').optional().isFloat({ min: 0, max: 100 }),
  body('unit').optional().trim(),
  body('isActive').optional().isBoolean(),
  body('trackInventory').optional().isBoolean(),
];

export const stockAdjustValidator = [
  param('id').isMongoId().withMessage('Invalid product ID'),
  body('branchId').isMongoId().withMessage('Branch ID is required'),
  body('quantity').isFloat({ min: 0.001 }).withMessage('Quantity must be > 0'),
  body('type')
    .isIn(['adjustment_in', 'adjustment_out', 'damage'])
    .withMessage('Invalid adjustment type'),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
];

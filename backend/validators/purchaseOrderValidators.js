import { body, param } from 'express-validator';

export const createPOValidator = [
  body('branchId').isMongoId().withMessage('Branch ID is required'),
  body('supplierId').isMongoId().withMessage('Supplier ID is required'),
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one item is required'),
  body('items.*.productId').isMongoId().withMessage('Invalid product ID'),
  body('items.*.quantityOrdered').isFloat({ min: 1 }).withMessage('Quantity must be >= 1'),
  body('items.*.unitCost').isFloat({ min: 0 }).withMessage('Unit cost must be >= 0'),
  body('shippingCost').optional().isFloat({ min: 0 }),
  body('discountAmount').optional().isFloat({ min: 0 }),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  body('expectedDate').optional({ checkFalsy: true }).isISO8601(),
];

export const receivePOValidator = [
  param('id').isMongoId().withMessage('Invalid PO ID'),
  body('items').optional().isArray(),
  body('items.*.itemId').optional().isMongoId(),
  body('items.*.quantityReceived').optional().isFloat({ min: 0 }),
];

import { body, param } from 'express-validator';

export const createSaleValidator = [
  body('branchId').isMongoId().withMessage('Branch ID is required'),
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one item is required'),
  body('items.*.productId').isMongoId().withMessage('Invalid product ID'),
  body('items.*.quantity').isFloat({ min: 0.001 }).withMessage('Quantity must be > 0'),
  body('items.*.unitPrice').optional().isFloat({ min: 0 }),
  body('items.*.discountAmount').optional().isFloat({ min: 0 }),
  body('customerId').optional({ checkFalsy: true }).isMongoId(),
  body('discountAmount').optional().isFloat({ min: 0 }),
  body('discountPercent').optional().isFloat({ min: 0, max: 100 }),
  body('payments')
    .isArray({ min: 1 })
    .withMessage('At least one payment is required'),
  body('payments.*.method')
    .isIn(['cash', 'card', 'bank_transfer', 'mobile_wallet', 'credit', 'other'])
    .withMessage('Invalid payment method'),
  body('payments.*.amount').isFloat({ min: 0 }).withMessage('Payment amount must be >= 0'),
  body('notes').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  body('status').optional().isIn(['completed', 'held']),
];

export const holdSaleValidator = [
  body('branchId').isMongoId().withMessage('Branch ID is required'),
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one item is required'),
  body('items.*.productId').isMongoId(),
  body('items.*.quantity').isFloat({ min: 0.001 }),
];

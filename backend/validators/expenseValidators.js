import { body, param } from 'express-validator';

export const createExpenseValidator = [
  body('branchId').isMongoId().withMessage('Branch ID is required'),
  body('category')
    .isIn([
      'rent', 'utilities', 'salaries', 'supplies', 'marketing',
      'maintenance', 'transport', 'insurance', 'taxes', 'miscellaneous', 'other',
    ])
    .withMessage('Invalid expense category'),
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 200 }),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be > 0'),
  body('paymentMethod')
    .optional()
    .isIn(['cash', 'card', 'bank_transfer', 'mobile_wallet', 'cheque', 'other']),
  body('expenseDate').optional().isISO8601(),
  body('description').optional({ checkFalsy: true }).trim().isLength({ max: 500 }),
  body('reference').optional({ checkFalsy: true }).trim(),
];

export const updateExpenseValidator = [
  param('id').isMongoId().withMessage('Invalid expense ID'),
  body('title').optional().trim().notEmpty().isLength({ max: 200 }),
  body('amount').optional().isFloat({ min: 0.01 }),
  body('category').optional().isIn([
    'rent', 'utilities', 'salaries', 'supplies', 'marketing',
    'maintenance', 'transport', 'insurance', 'taxes', 'miscellaneous', 'other',
  ]),
  body('expenseDate').optional().isISO8601(),
];

import { Router } from 'express';
import {
  getExpenses,
  getExpense,
  createExpense,
  updateExpense,
  deleteExpense,
} from '../controllers/expenseController.js';
import {
  createExpenseValidator,
  updateExpenseValidator,
} from '../validators/expenseValidators.js';
import validate from '../middleware/validate.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

router
  .route('/')
  .get(restrictTo('owner', 'admin', 'manager'), getExpenses)
  .post(
    restrictTo('owner', 'admin', 'manager'),
    createExpenseValidator,
    validate,
    createExpense
  );

router
  .route('/:id')
  .get(restrictTo('owner', 'admin', 'manager'), getExpense)
  .put(
    restrictTo('owner', 'admin', 'manager'),
    updateExpenseValidator,
    validate,
    updateExpense
  )
  .delete(restrictTo('owner', 'admin'), deleteExpense);

export default router;

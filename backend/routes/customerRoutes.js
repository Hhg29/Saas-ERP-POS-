import { Router } from 'express';
import {
  getCustomers,
  getCustomer,
  createCustomer,
  updateCustomer,
  deleteCustomer,
  getCustomerSales,
} from '../controllers/customerController.js';
import {
  createCustomerValidator,
  updateCustomerValidator,
} from '../validators/customerValidators.js';
import validate from '../middleware/validate.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

router
  .route('/')
  .get(getCustomers)
  .post(
    restrictTo('owner', 'admin', 'manager', 'cashier'),
    createCustomerValidator,
    validate,
    createCustomer
  );

router
  .route('/:id')
  .get(getCustomer)
  .put(
    restrictTo('owner', 'admin', 'manager'),
    updateCustomerValidator,
    validate,
    updateCustomer
  )
  .delete(restrictTo('owner', 'admin'), deleteCustomer);

router.get('/:id/sales', getCustomerSales);

export default router;

import { Router } from 'express';
import {
  createSale,
  getSales,
  getSale,
  getHeldSales,
  completeHeldSale,
  voidSale,
} from '../controllers/saleController.js';
import { createSaleValidator } from '../validators/saleValidators.js';
import validate from '../middleware/validate.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

// Specific routes before :id
router.get('/held', getHeldSales);

router
  .route('/')
  .get(getSales)
  .post(
    restrictTo('owner', 'admin', 'manager', 'cashier'),
    createSaleValidator,
    validate,
    createSale
  );

router.get('/:id', getSale);

router.post(
  '/:id/complete',
  restrictTo('owner', 'admin', 'manager', 'cashier'),
  completeHeldSale
);

router.post(
  '/:id/void',
  restrictTo('owner', 'admin'),
  voidSale
);

export default router;

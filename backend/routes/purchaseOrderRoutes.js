import { Router } from 'express';
import {
  getPurchaseOrders,
  getPurchaseOrder,
  createPurchaseOrder,
  receivePurchaseOrder,
  cancelPurchaseOrder,
} from '../controllers/purchaseOrderController.js';
import {
  createPOValidator,
  receivePOValidator,
} from '../validators/purchaseOrderValidators.js';
import validate from '../middleware/validate.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

router
  .route('/')
  .get(getPurchaseOrders)
  .post(
    restrictTo('owner', 'admin', 'manager'),
    createPOValidator,
    validate,
    createPurchaseOrder
  );

router.get('/:id', getPurchaseOrder);

router.post(
  '/:id/receive',
  restrictTo('owner', 'admin', 'manager'),
  receivePOValidator,
  validate,
  receivePurchaseOrder
);

router.patch(
  '/:id/cancel',
  restrictTo('owner', 'admin', 'manager'),
  cancelPurchaseOrder
);

export default router;

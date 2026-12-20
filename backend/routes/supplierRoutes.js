import { Router } from 'express';
import {
  getSuppliers,
  getSupplier,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} from '../controllers/supplierController.js';
import {
  createSupplierValidator,
  updateSupplierValidator,
} from '../validators/supplierValidators.js';
import validate from '../middleware/validate.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

router
  .route('/')
  .get(getSuppliers)
  .post(restrictTo('owner', 'admin', 'manager'), createSupplierValidator, validate, createSupplier);

router
  .route('/:id')
  .get(getSupplier)
  .put(restrictTo('owner', 'admin', 'manager'), updateSupplierValidator, validate, updateSupplier)
  .delete(restrictTo('owner', 'admin'), deleteSupplier);

export default router;

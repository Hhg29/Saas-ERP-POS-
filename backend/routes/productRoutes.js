import { Router } from 'express';
import {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  getStockMovements,
} from '../controllers/productController.js';
import {
  createProductValidator,
  updateProductValidator,
  stockAdjustValidator,
} from '../validators/productValidators.js';
import validate from '../middleware/validate.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

router
  .route('/')
  .get(getProducts)
  .post(
    restrictTo('owner', 'admin', 'manager'),
    createProductValidator,
    validate,
    createProduct
  );

router
  .route('/:id')
  .get(getProduct)
  .put(
    restrictTo('owner', 'admin', 'manager'),
    updateProductValidator,
    validate,
    updateProduct
  )
  .delete(restrictTo('owner', 'admin'), deleteProduct);

router.post(
  '/:id/adjust-stock',
  restrictTo('owner', 'admin', 'manager'),
  stockAdjustValidator,
  validate,
  adjustStock
);

router.get('/:id/stock-movements', getStockMovements);

export default router;

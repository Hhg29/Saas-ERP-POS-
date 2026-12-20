import { Router } from 'express';
import {
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/categoryController.js';
import {
  createCategoryValidator,
  updateCategoryValidator,
} from '../validators/categoryValidators.js';
import validate from '../middleware/validate.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

router
  .route('/')
  .get(getCategories)
  .post(restrictTo('owner', 'admin', 'manager'), createCategoryValidator, validate, createCategory);

router
  .route('/:id')
  .get(getCategory)
  .put(restrictTo('owner', 'admin', 'manager'), updateCategoryValidator, validate, updateCategory)
  .delete(restrictTo('owner', 'admin'), deleteCategory);

export default router;

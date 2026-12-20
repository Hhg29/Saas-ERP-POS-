import { Router } from 'express';
import {
  getBranches,
  getBranch,
  createBranch,
  updateBranch,
  deleteBranch,
} from '../controllers/branchController.js';
import {
  createBranchValidator,
  updateBranchValidator,
} from '../validators/branchValidators.js';
import validate from '../middleware/validate.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

router
  .route('/')
  .get(getBranches)
  .post(restrictTo('owner', 'admin'), createBranchValidator, validate, createBranch);

router
  .route('/:id')
  .get(getBranch)
  .put(restrictTo('owner', 'admin'), updateBranchValidator, validate, updateBranch)
  .delete(restrictTo('owner', 'admin'), deleteBranch);

export default router;

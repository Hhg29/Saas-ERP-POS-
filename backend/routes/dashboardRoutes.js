import { Router } from 'express';
import {
  getDashboard,
  getProfitLoss,
} from '../controllers/dashboardController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import tenantScope from '../middleware/tenantScope.js';

const router = Router();

router.use(protect, tenantScope);

router.get(
  '/',
  restrictTo('owner', 'admin', 'manager'),
  getDashboard
);

router.get(
  '/profit-loss',
  restrictTo('owner', 'admin', 'manager'),
  getProfitLoss
);

export default router;

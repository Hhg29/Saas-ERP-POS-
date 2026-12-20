import { Router } from 'express';
import {
  registerTenant,
  login,
  refreshAccessToken,
  logout,
  getMe,
  switchBranch,
} from '../controllers/authController.js';
import {
  registerTenantValidator,
  loginValidator,
  refreshTokenValidator,
  switchBranchValidator,
} from '../validators/authValidators.js';
import validate from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Public
router.post(
  '/register',
  authLimiter,
  registerTenantValidator,
  validate,
  registerTenant
);

router.post(
  '/login',
  authLimiter,
  loginValidator,
  validate,
  login
);

router.post(
  '/refresh',
  refreshTokenValidator,
  validate,
  refreshAccessToken
);

// Protected
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.patch(
  '/switch-branch',
  protect,
  switchBranchValidator,
  validate,
  switchBranch
);

export default router;

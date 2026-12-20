import { verifyAccessToken } from '../utils/generateTokens.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';
import User from '../models/User.js';

/**
 * Protect routes – require valid JWT access token.
 * Attaches req.user (full document) and req.auth (payload).
 */
export const protect = asyncHandler(async (req, res, next) => {
  let token;

  // Bearer token from Authorization header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next(new AppError('Not authenticated. Please log in.', 401));
  }

  // Verify token
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    return next(new AppError('Invalid or expired token. Please log in again.', 401));
  }

  // Load current user
  const user = await User.findById(decoded.userId).select('+refreshToken');

  if (!user || !user.isActive) {
    return next(new AppError('User no longer exists or is deactivated.', 401));
  }

  // Attach to request
  req.user = user;
  req.auth = {
    userId: user._id,
    tenantId: user.tenantId,
    role: user.role,
    activeBranchId: user.activeBranchId,
  };

  next();
});

/**
 * Restrict to specific roles.
 * Usage: restrictTo('owner', 'admin')
 */
export const restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new AppError('You do not have permission to perform this action.', 403)
      );
    }
    next();
  };
};

import AppError from '../utils/AppError.js';

/**
 * Strict tenant isolation middleware.
 *
 * - Reads tenantId ONLY from the authenticated JWT payload (req.auth.tenantId).
 * - NEVER trusts client-supplied tenantId in body/query/params.
 * - Attaches req.tenantId for use in all subsequent queries.
 * - Super Admin bypasses tenant scoping (optional platform-level access).
 */
const tenantScope = (req, res, next) => {
  // Super Admin can operate across tenants (if needed later)
  if (req.user && req.user.role === 'super_admin') {
    req.tenantId = null; // explicit: no forced scope
    req.isSuperAdmin = true;
    return next();
  }

  const tenantId = req.auth?.tenantId || req.user?.tenantId;

  if (!tenantId) {
    return next(
      new AppError('Tenant context missing. Access denied.', 403)
    );
  }

  // Harden: reject any attempt to spoof tenantId from client
  if (req.body && req.body.tenantId && req.body.tenantId.toString() !== tenantId.toString()) {
    return next(new AppError('Invalid tenant context.', 403));
  }
  if (req.query && req.query.tenantId && req.query.tenantId.toString() !== tenantId.toString()) {
    return next(new AppError('Invalid tenant context.', 403));
  }
  if (req.params && req.params.tenantId && req.params.tenantId.toString() !== tenantId.toString()) {
    return next(new AppError('Invalid tenant context.', 403));
  }

  req.tenantId = tenantId;
  req.isSuperAdmin = false;

  next();
};

/**
 * Helper to build a tenant-scoped query filter.
 * Always use this instead of trusting client input.
 */
export const scopedFilter = (req, extra = {}) => {
  if (req.isSuperAdmin) {
    return { ...extra };
  }
  return { tenantId: req.tenantId, ...extra };
};

export default tenantScope;

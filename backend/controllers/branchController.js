import Branch from '../models/Branch.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import { scopedFilter } from '../middleware/tenantScope.js';

/**
 * @desc    Get all branches for current tenant
 * @route   GET /api/branches
 */
export const getBranches = asyncHandler(async (req, res) => {
  const filter = scopedFilter(req, { isActive: { $ne: false } });
  // Allow including inactive with query
  if (req.query.includeInactive === 'true') {
    delete filter.isActive;
  }

  const branches = await Branch.find(filter)
    .populate('managerId', 'name email')
    .sort({ isMain: -1, name: 1 });

  res.status(200).json({
    success: true,
    count: branches.length,
    data: branches,
  });
});

/**
 * @desc    Get single branch
 * @route   GET /api/branches/:id
 */
export const getBranch = asyncHandler(async (req, res, next) => {
  const branch = await Branch.findOne(scopedFilter(req, { _id: req.params.id }))
    .populate('managerId', 'name email');

  if (!branch) {
    return next(new AppError('Branch not found.', 404));
  }

  res.status(200).json({ success: true, data: branch });
});

/**
 * @desc    Create branch
 * @route   POST /api/branches
 */
export const createBranch = asyncHandler(async (req, res, next) => {
  const { name, code, phone, email, address, managerId } = req.body;

  // Check unique code per tenant
  const existing = await Branch.findOne(
    scopedFilter(req, { code: code.toUpperCase() })
  );
  if (existing) {
    return next(new AppError('Branch code already exists for this business.', 400));
  }

  const branch = await Branch.create({
    tenantId: req.tenantId,
    name,
    code: code.toUpperCase(),
    phone,
    email,
    address,
    managerId: managerId || null,
    isMain: false,
  });

  res.status(201).json({
    success: true,
    message: 'Branch created successfully',
    data: branch,
  });
});

/**
 * @desc    Update branch
 * @route   PUT /api/branches/:id
 */
export const updateBranch = asyncHandler(async (req, res, next) => {
  const branch = await Branch.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!branch) {
    return next(new AppError('Branch not found.', 404));
  }

  const { name, code, phone, email, address, isActive, managerId } = req.body;

  if (code && code.toUpperCase() !== branch.code) {
    const existing = await Branch.findOne(
      scopedFilter(req, { code: code.toUpperCase(), _id: { $ne: branch._id } })
    );
    if (existing) {
      return next(new AppError('Branch code already exists.', 400));
    }
    branch.code = code.toUpperCase();
  }

  if (name !== undefined) branch.name = name;
  if (phone !== undefined) branch.phone = phone;
  if (email !== undefined) branch.email = email;
  if (address !== undefined) branch.address = address;
  if (isActive !== undefined) branch.isActive = isActive;
  if (managerId !== undefined) branch.managerId = managerId || null;

  await branch.save();

  res.status(200).json({
    success: true,
    message: 'Branch updated successfully',
    data: branch,
  });
});

/**
 * @desc    Soft-delete / deactivate branch
 * @route   DELETE /api/branches/:id
 */
export const deleteBranch = asyncHandler(async (req, res, next) => {
  const branch = await Branch.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!branch) {
    return next(new AppError('Branch not found.', 404));
  }

  if (branch.isMain) {
    return next(new AppError('Cannot delete the main branch.', 400));
  }

  branch.isActive = false;
  await branch.save();

  res.status(200).json({
    success: true,
    message: 'Branch deactivated successfully',
  });
});

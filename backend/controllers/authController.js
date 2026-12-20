import mongoose from 'mongoose';
import Tenant from '../models/Tenant.js';
import Branch from '../models/Branch.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../utils/generateTokens.js';
import { generateUniqueSlug } from '../utils/slugify.js';

/**
 * @desc    Register a new business (Tenant + Main Branch + Owner)
 * @route   POST /api/auth/register
 * @access  Public
 */
export const registerTenant = asyncHandler(async (req, res, next) => {
  const {
    businessName,
    ownerName,
    email,
    password,
    phone,
    currency = 'PKR',
  } = req.body;

  // Check if email already used by any user
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    return next(new AppError('Email is already registered.', 400));
  }

  // Use a transaction so Tenant + Branch + User are created atomically
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 1. Create Tenant
    const slug = await generateUniqueSlug(Tenant, businessName);

    const [tenant] = await Tenant.create(
      [
        {
          name: businessName,
          slug,
          email: email.toLowerCase(),
          phone,
          currency: currency.toUpperCase(),
          subscriptionStatus: 'trial',
          subscriptionPlan: 'free',
        },
      ],
      { session }
    );

    // 2. Create Main Branch
    const [mainBranch] = await Branch.create(
      [
        {
          tenantId: tenant._id,
          name: 'Main Branch',
          code: 'MAIN',
          isMain: true,
          phone,
          email: email.toLowerCase(),
        },
      ],
      { session }
    );

    // 3. Create Owner user
    const [owner] = await User.create(
      [
        {
          tenantId: tenant._id,
          name: ownerName,
          email: email.toLowerCase(),
          password,
          phone,
          role: 'owner',
          branchIds: [mainBranch._id],
          activeBranchId: mainBranch._id,
        },
      ],
      { session }
    );

    // Update branch manager
    mainBranch.managerId = owner._id;
    await mainBranch.save({ session });

    await session.commitTransaction();

    // Generate tokens
    const accessToken = generateAccessToken(owner);
    const refreshToken = generateRefreshToken(owner);

    // Persist refresh token
    owner.refreshToken = refreshToken;
    await owner.save({ validateBeforeSave: false });

    res.status(201).json({
      success: true,
      message: 'Business registered successfully',
      data: {
        user: {
          id: owner._id,
          name: owner.name,
          email: owner.email,
          role: owner.role,
          tenantId: owner.tenantId,
          activeBranchId: owner.activeBranchId,
        },
        tenant: {
          id: tenant._id,
          name: tenant.name,
          slug: tenant.slug,
          currency: tenant.currency,
          subscriptionStatus: tenant.subscriptionStatus,
        },
        branch: {
          id: mainBranch._id,
          name: mainBranch.name,
          code: mainBranch.code,
        },
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
});

/**
 * @desc    Login user
 * @route   POST /api/auth/login
 * @access  Public
 */
export const login = asyncHandler(async (req, res, next) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+password +refreshToken'
  );

  if (!user || !(await user.comparePassword(password))) {
    return next(new AppError('Invalid email or password.', 401));
  }

  if (!user.isActive) {
    return next(new AppError('Your account has been deactivated.', 403));
  }

  // Check tenant is active (skip for super_admin)
  if (user.role !== 'super_admin' && user.tenantId) {
    const tenant = await Tenant.findById(user.tenantId);
    if (!tenant || !tenant.isActive) {
      return next(new AppError('This business account is suspended.', 403));
    }
  }

  // Update last login
  user.lastLoginAt = new Date();

  // Generate tokens
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  user.refreshToken = refreshToken;
  await user.save({ validateBeforeSave: false });

  // Load tenant + active branch info for response
  let tenantInfo = null;
  let branchInfo = null;

  if (user.tenantId) {
    const tenant = await Tenant.findById(user.tenantId).select(
      'name slug currency subscriptionStatus subscriptionPlan'
    );
    tenantInfo = tenant
      ? {
          id: tenant._id,
          name: tenant.name,
          slug: tenant.slug,
          currency: tenant.currency,
          subscriptionStatus: tenant.subscriptionStatus,
          subscriptionPlan: tenant.subscriptionPlan,
        }
      : null;
  }

  if (user.activeBranchId) {
    const branch = await Branch.findById(user.activeBranchId).select(
      'name code isMain'
    );
    branchInfo = branch
      ? {
          id: branch._id,
          name: branch.name,
          code: branch.code,
          isMain: branch.isMain,
        }
      : null;
  }

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        activeBranchId: user.activeBranchId,
        branchIds: user.branchIds,
      },
      tenant: tenantInfo,
      branch: branchInfo,
      accessToken,
      refreshToken,
    },
  });
});

/**
 * @desc    Refresh access token
 * @route   POST /api/auth/refresh
 * @access  Public
 */
export const refreshAccessToken = asyncHandler(async (req, res, next) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return next(new AppError('Refresh token is required.', 400));
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (err) {
    return next(new AppError('Invalid or expired refresh token.', 401));
  }

  const user = await User.findById(decoded.userId).select('+refreshToken');

  if (!user || !user.isActive) {
    return next(new AppError('User no longer exists or is deactivated.', 401));
  }

  // Ensure the presented refresh token matches the one we stored
  if (user.refreshToken !== refreshToken) {
    return next(new AppError('Invalid refresh token.', 401));
  }

  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);

  user.refreshToken = newRefreshToken;
  await user.save({ validateBeforeSave: false });

  res.status(200).json({
    success: true,
    data: {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    },
  });
});

/**
 * @desc    Logout (invalidate refresh token)
 * @route   POST /api/auth/logout
 * @access  Private
 */
export const logout = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+refreshToken');
  if (user) {
    user.refreshToken = null;
    await user.save({ validateBeforeSave: false });
  }

  res.status(200).json({
    success: true,
    message: 'Logged out successfully',
  });
});

/**
 * @desc    Get current authenticated user profile
 * @route   GET /api/auth/me
 * @access  Private
 */
export const getMe = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.user._id)
    .populate('activeBranchId', 'name code isMain')
    .populate('branchIds', 'name code isMain');

  if (!user) {
    return next(new AppError('User not found.', 404));
  }

  let tenant = null;
  if (user.tenantId) {
    tenant = await Tenant.findById(user.tenantId).select(
      'name slug currency subscriptionStatus subscriptionPlan settings'
    );
  }

  res.status(200).json({
    success: true,
    data: {
      user,
      tenant,
    },
  });
});

/**
 * @desc    Switch active branch
 * @route   PATCH /api/auth/switch-branch
 * @access  Private
 */
export const switchBranch = asyncHandler(async (req, res, next) => {
  const { branchId } = req.body;
  const user = req.user;

  // Owner / Admin can switch to any branch of their tenant
  // Manager / Cashier can only switch to branches in their branchIds
  const branch = await Branch.findOne({
    _id: branchId,
    tenantId: user.tenantId,
    isActive: true,
  });

  if (!branch) {
    return next(new AppError('Branch not found or inactive.', 404));
  }

  const isPrivileged = ['owner', 'admin'].includes(user.role);
  const hasAccess =
    isPrivileged ||
    user.branchIds.some((id) => id.toString() === branchId.toString());

  if (!hasAccess) {
    return next(
      new AppError('You do not have access to this branch.', 403)
    );
  }

  user.activeBranchId = branch._id;
  await user.save({ validateBeforeSave: false });

  // Issue new access token with updated activeBranchId
  const accessToken = generateAccessToken(user);

  res.status(200).json({
    success: true,
    message: 'Branch switched successfully',
    data: {
      activeBranch: {
        id: branch._id,
        name: branch.name,
        code: branch.code,
        isMain: branch.isMain,
      },
      accessToken,
    },
  });
});

import Category from '../models/Category.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import { scopedFilter } from '../middleware/tenantScope.js';

export const getCategories = asyncHandler(async (req, res) => {
  const filter = scopedFilter(req);
  if (req.query.active !== 'false') {
    filter.isActive = true;
  }

  const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 });

  res.status(200).json({
    success: true,
    count: categories.length,
    data: categories,
  });
});

export const getCategory = asyncHandler(async (req, res, next) => {
  const category = await Category.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!category) return next(new AppError('Category not found.', 404));

  res.status(200).json({ success: true, data: category });
});

export const createCategory = asyncHandler(async (req, res, next) => {
  const { name, description, color, sortOrder } = req.body;

  const existing = await Category.findOne(scopedFilter(req, { name }));
  if (existing) {
    return next(new AppError('Category with this name already exists.', 400));
  }

  const category = await Category.create({
    tenantId: req.tenantId,
    name,
    description,
    color,
    sortOrder: sortOrder || 0,
  });

  res.status(201).json({
    success: true,
    message: 'Category created successfully',
    data: category,
  });
});

export const updateCategory = asyncHandler(async (req, res, next) => {
  const category = await Category.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!category) return next(new AppError('Category not found.', 404));

  const { name, description, color, sortOrder, isActive } = req.body;

  if (name && name !== category.name) {
    const existing = await Category.findOne(
      scopedFilter(req, { name, _id: { $ne: category._id } })
    );
    if (existing) {
      return next(new AppError('Category with this name already exists.', 400));
    }
    category.name = name;
  }

  if (description !== undefined) category.description = description;
  if (color !== undefined) category.color = color;
  if (sortOrder !== undefined) category.sortOrder = sortOrder;
  if (isActive !== undefined) category.isActive = isActive;

  await category.save();

  res.status(200).json({
    success: true,
    message: 'Category updated successfully',
    data: category,
  });
});

export const deleteCategory = asyncHandler(async (req, res, next) => {
  const category = await Category.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!category) return next(new AppError('Category not found.', 404));

  category.isActive = false;
  await category.save();

  res.status(200).json({
    success: true,
    message: 'Category deactivated successfully',
  });
});

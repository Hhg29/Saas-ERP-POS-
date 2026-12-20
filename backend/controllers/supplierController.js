import Supplier from '../models/Supplier.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import { scopedFilter } from '../middleware/tenantScope.js';

export const getSuppliers = asyncHandler(async (req, res) => {
  const filter = scopedFilter(req);
  if (req.query.active !== 'false') filter.isActive = true;
  if (req.query.search) {
    filter.name = { $regex: req.query.search, $options: 'i' };
  }

  const suppliers = await Supplier.find(filter).sort({ name: 1 });

  res.status(200).json({
    success: true,
    count: suppliers.length,
    data: suppliers,
  });
});

export const getSupplier = asyncHandler(async (req, res, next) => {
  const supplier = await Supplier.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!supplier) return next(new AppError('Supplier not found.', 404));

  res.status(200).json({ success: true, data: supplier });
});

export const createSupplier = asyncHandler(async (req, res) => {
  const supplier = await Supplier.create({
    tenantId: req.tenantId,
    ...req.body,
  });

  res.status(201).json({
    success: true,
    message: 'Supplier created successfully',
    data: supplier,
  });
});

export const updateSupplier = asyncHandler(async (req, res, next) => {
  const supplier = await Supplier.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!supplier) return next(new AppError('Supplier not found.', 404));

  const fields = [
    'name', 'contactPerson', 'email', 'phone', 'address',
    'taxId', 'paymentTerms', 'notes', 'isActive',
  ];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) supplier[f] = req.body[f];
  });

  await supplier.save();

  res.status(200).json({
    success: true,
    message: 'Supplier updated successfully',
    data: supplier,
  });
});

export const deleteSupplier = asyncHandler(async (req, res, next) => {
  const supplier = await Supplier.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!supplier) return next(new AppError('Supplier not found.', 404));

  supplier.isActive = false;
  await supplier.save();

  res.status(200).json({
    success: true,
    message: 'Supplier deactivated successfully',
  });
});

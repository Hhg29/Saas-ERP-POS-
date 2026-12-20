import Customer from '../models/Customer.js';
import Sale from '../models/Sale.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import { scopedFilter } from '../middleware/tenantScope.js';

export const getCustomers = asyncHandler(async (req, res) => {
  const filter = scopedFilter(req);
  if (req.query.active !== 'false') filter.isActive = true;
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { phone: { $regex: req.query.search, $options: 'i' } },
      { email: { $regex: req.query.search, $options: 'i' } },
    ];
  }
  if (req.query.hasBalance === 'true') {
    filter.currentBalance = { $gt: 0 };
  }

  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 50;
  const skip = (page - 1) * limit;

  const [customers, total] = await Promise.all([
    Customer.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    Customer.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: customers.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: customers,
  });
});

export const getCustomer = asyncHandler(async (req, res, next) => {
  const customer = await Customer.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!customer) return next(new AppError('Customer not found.', 404));

  res.status(200).json({ success: true, data: customer });
});

export const createCustomer = asyncHandler(async (req, res) => {
  const customer = await Customer.create({
    tenantId: req.tenantId,
    ...req.body,
  });

  res.status(201).json({
    success: true,
    message: 'Customer created successfully',
    data: customer,
  });
});

export const updateCustomer = asyncHandler(async (req, res, next) => {
  const customer = await Customer.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!customer) return next(new AppError('Customer not found.', 404));

  const fields = [
    'name', 'email', 'phone', 'address', 'creditLimit',
    'notes', 'isActive', 'tags',
  ];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) customer[f] = req.body[f];
  });

  await customer.save();

  res.status(200).json({
    success: true,
    message: 'Customer updated successfully',
    data: customer,
  });
});

export const deleteCustomer = asyncHandler(async (req, res, next) => {
  const customer = await Customer.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!customer) return next(new AppError('Customer not found.', 404));

  customer.isActive = false;
  await customer.save();

  res.status(200).json({
    success: true,
    message: 'Customer deactivated successfully',
  });
});

/**
 * @desc    Get customer purchase history
 * @route   GET /api/customers/:id/sales
 */
export const getCustomerSales = asyncHandler(async (req, res, next) => {
  const customer = await Customer.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!customer) return next(new AppError('Customer not found.', 404));

  const sales = await Sale.find(
    scopedFilter(req, { customerId: customer._id, status: 'completed' })
  )
    .select('invoiceNumber grandTotal createdAt items status')
    .sort({ createdAt: -1 })
    .limit(parseInt(req.query.limit, 10) || 50);

  res.status(200).json({
    success: true,
    count: sales.length,
    data: sales,
  });
});

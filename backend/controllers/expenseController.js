import Expense from '../models/Expense.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import { scopedFilter } from '../middleware/tenantScope.js';

export const getExpenses = asyncHandler(async (req, res) => {
  const filter = scopedFilter(req);

  if (req.query.branchId) filter.branchId = req.query.branchId;
  if (req.query.category) filter.category = req.query.category;

  if (req.query.from || req.query.to) {
    filter.expenseDate = {};
    if (req.query.from) filter.expenseDate.$gte = new Date(req.query.from);
    if (req.query.to) filter.expenseDate.$lte = new Date(req.query.to);
  }

  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 50;
  const skip = (page - 1) * limit;

  const [expenses, total] = await Promise.all([
    Expense.find(filter)
      .populate('branchId', 'name code')
      .populate('createdBy', 'name')
      .sort({ expenseDate: -1 })
      .skip(skip)
      .limit(limit),
    Expense.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: expenses.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: expenses,
  });
});

export const getExpense = asyncHandler(async (req, res, next) => {
  const expense = await Expense.findOne(scopedFilter(req, { _id: req.params.id }))
    .populate('branchId', 'name code')
    .populate('createdBy', 'name');

  if (!expense) return next(new AppError('Expense not found.', 404));

  res.status(200).json({ success: true, data: expense });
});

export const createExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.create({
    tenantId: req.tenantId,
    createdBy: req.user._id,
    ...req.body,
  });

  res.status(201).json({
    success: true,
    message: 'Expense recorded successfully',
    data: expense,
  });
});

export const updateExpense = asyncHandler(async (req, res, next) => {
  const expense = await Expense.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!expense) return next(new AppError('Expense not found.', 404));

  const fields = [
    'category', 'title', 'description', 'amount', 'paymentMethod',
    'reference', 'expenseDate', 'attachment', 'isRecurring',
  ];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) expense[f] = req.body[f];
  });

  await expense.save();

  res.status(200).json({
    success: true,
    message: 'Expense updated successfully',
    data: expense,
  });
});

export const deleteExpense = asyncHandler(async (req, res, next) => {
  const expense = await Expense.findOneAndDelete(
    scopedFilter(req, { _id: req.params.id })
  );
  if (!expense) return next(new AppError('Expense not found.', 404));

  res.status(200).json({
    success: true,
    message: 'Expense deleted successfully',
  });
});

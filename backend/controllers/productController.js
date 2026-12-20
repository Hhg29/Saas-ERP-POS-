import mongoose from 'mongoose';
import Product from '../models/Product.js';
import StockMovement from '../models/StockMovement.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import { scopedFilter } from '../middleware/tenantScope.js';

/**
 * @desc    List products with search, category filter, pagination
 * @route   GET /api/products
 */
export const getProducts = asyncHandler(async (req, res) => {
  const {
    search,
    categoryId,
    branchId,
    lowStock,
    page = 1,
    limit = 50,
    active = 'true',
  } = req.query;

  const filter = scopedFilter(req);

  if (active === 'true') filter.isActive = true;
  if (active === 'false') filter.isActive = false;

  if (categoryId) filter.categoryId = categoryId;

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { sku: { $regex: search, $options: 'i' } },
      { barcode: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  let query = Product.find(filter)
    .populate('categoryId', 'name color')
    .sort({ name: 1 })
    .skip(skip)
    .limit(parseInt(limit, 10));

  const [products, total] = await Promise.all([
    query,
    Product.countDocuments(filter),
  ]);

  // Optionally annotate low-stock for a branch
  let data = products;
  if (branchId) {
    data = products.map((p) => {
      const obj = p.toObject();
      obj.branchStock = p.getBranchStock(branchId);
      obj.isLowStock = p.isLowStock(branchId);
      return obj;
    });

    if (lowStock === 'true') {
      data = data.filter((p) => p.isLowStock);
    }
  }

  res.status(200).json({
    success: true,
    count: data.length,
    total,
    page: parseInt(page, 10),
    pages: Math.ceil(total / parseInt(limit, 10)),
    data,
  });
});

/**
 * @desc    Get single product
 * @route   GET /api/products/:id
 */
export const getProduct = asyncHandler(async (req, res, next) => {
  const product = await Product.findOne(scopedFilter(req, { _id: req.params.id }))
    .populate('categoryId', 'name color')
    .populate('stock.branchId', 'name code');

  if (!product) return next(new AppError('Product not found.', 404));

  res.status(200).json({ success: true, data: product });
});

/**
 * @desc    Create product (optionally with initial stock for a branch)
 * @route   POST /api/products
 */
export const createProduct = asyncHandler(async (req, res, next) => {
  const {
    name,
    sku,
    barcode,
    description,
    categoryId,
    costPrice,
    sellingPrice,
    taxPercent,
    unit,
    trackInventory,
    initialStock,
    branchId,
  } = req.body;

  const existingSku = await Product.findOne(
    scopedFilter(req, { sku: sku.toUpperCase() })
  );
  if (existingSku) {
    return next(new AppError('SKU already exists.', 400));
  }

  if (barcode) {
    const existingBarcode = await Product.findOne(
      scopedFilter(req, { barcode })
    );
    if (existingBarcode) {
      return next(new AppError('Barcode already exists.', 400));
    }
  }

  const stock = [];
  if (trackInventory !== false && initialStock > 0 && branchId) {
    stock.push({
      branchId,
      quantity: initialStock,
    });
  }

  const product = await Product.create({
    tenantId: req.tenantId,
    name,
    sku: sku.toUpperCase(),
    barcode: barcode || null,
    description,
    categoryId: categoryId || null,
    costPrice,
    sellingPrice,
    taxPercent: taxPercent || 0,
    unit: unit || 'pcs',
    trackInventory: trackInventory !== false,
    stock,
  });

  // Record initial stock movement if any
  if (stock.length > 0 && initialStock > 0) {
    await StockMovement.create({
      tenantId: req.tenantId,
      branchId,
      productId: product._id,
      type: 'adjustment_in',
      quantity: initialStock,
      quantityChange: initialStock,
      previousQuantity: 0,
      newQuantity: initialStock,
      referenceType: 'adjustment',
      unitCost: costPrice,
      notes: 'Initial stock on product creation',
      performedBy: req.user._id,
    });
  }

  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    data: product,
  });
});

/**
 * @desc    Update product
 * @route   PUT /api/products/:id
 */
export const updateProduct = asyncHandler(async (req, res, next) => {
  const product = await Product.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!product) return next(new AppError('Product not found.', 404));

  const {
    name,
    sku,
    barcode,
    description,
    categoryId,
    costPrice,
    sellingPrice,
    taxPercent,
    unit,
    isActive,
    trackInventory,
  } = req.body;

  if (sku && sku.toUpperCase() !== product.sku) {
    const existing = await Product.findOne(
      scopedFilter(req, { sku: sku.toUpperCase(), _id: { $ne: product._id } })
    );
    if (existing) return next(new AppError('SKU already exists.', 400));
    product.sku = sku.toUpperCase();
  }

  if (barcode !== undefined && barcode !== product.barcode) {
    if (barcode) {
      const existing = await Product.findOne(
        scopedFilter(req, { barcode, _id: { $ne: product._id } })
      );
      if (existing) return next(new AppError('Barcode already exists.', 400));
    }
    product.barcode = barcode || null;
  }

  if (name !== undefined) product.name = name;
  if (description !== undefined) product.description = description;
  if (categoryId !== undefined) product.categoryId = categoryId || null;
  if (costPrice !== undefined) product.costPrice = costPrice;
  if (sellingPrice !== undefined) product.sellingPrice = sellingPrice;
  if (taxPercent !== undefined) product.taxPercent = taxPercent;
  if (unit !== undefined) product.unit = unit;
  if (isActive !== undefined) product.isActive = isActive;
  if (trackInventory !== undefined) product.trackInventory = trackInventory;

  await product.save();

  res.status(200).json({
    success: true,
    message: 'Product updated successfully',
    data: product,
  });
});

/**
 * @desc    Soft-delete product
 * @route   DELETE /api/products/:id
 */
export const deleteProduct = asyncHandler(async (req, res, next) => {
  const product = await Product.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!product) return next(new AppError('Product not found.', 404));

  product.isActive = false;
  await product.save();

  res.status(200).json({
    success: true,
    message: 'Product deactivated successfully',
  });
});

/**
 * @desc    Adjust stock for a product at a branch (manual adjustment)
 * @route   POST /api/products/:id/adjust-stock
 */
export const adjustStock = asyncHandler(async (req, res, next) => {
  const { branchId, quantity, type, notes } = req.body;
  const productId = req.params.id;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const product = await Product.findOne(
      scopedFilter(req, { _id: productId })
    ).session(session);

    if (!product) {
      throw new AppError('Product not found.', 404);
    }

    if (!product.trackInventory) {
      throw new AppError('Inventory tracking is disabled for this product.', 400);
    }

    let stockEntry = product.stock.find(
      (s) => s.branchId.toString() === branchId.toString()
    );

    const previousQuantity = stockEntry ? stockEntry.quantity : 0;
    let newQuantity;

    if (type === 'adjustment_in') {
      newQuantity = previousQuantity + quantity;
    } else {
      // adjustment_out or damage
      if (previousQuantity < quantity) {
        throw new AppError('Insufficient stock for this adjustment.', 400);
      }
      newQuantity = previousQuantity - quantity;
    }

    if (stockEntry) {
      stockEntry.quantity = newQuantity;
    } else {
      product.stock.push({ branchId, quantity: newQuantity });
    }

    await product.save({ session });

    await StockMovement.create(
      [
        {
          tenantId: req.tenantId,
          branchId,
          productId: product._id,
          type,
          quantity,
          quantityChange: type === 'adjustment_in' ? quantity : -quantity,
          previousQuantity,
          newQuantity,
          referenceType: 'adjustment',
          unitCost: product.costPrice,
          notes: notes || null,
          performedBy: req.user._id,
        },
      ],
      { session }
    );

    await session.commitTransaction();

    res.status(200).json({
      success: true,
      message: 'Stock adjusted successfully',
      data: {
        productId: product._id,
        branchId,
        previousQuantity,
        newQuantity,
        type,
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
 * @desc    Get stock movement history for a product
 * @route   GET /api/products/:id/stock-movements
 */
export const getStockMovements = asyncHandler(async (req, res, next) => {
  const product = await Product.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!product) return next(new AppError('Product not found.', 404));

  const filter = scopedFilter(req, { productId: product._id });
  if (req.query.branchId) filter.branchId = req.query.branchId;

  const movements = await StockMovement.find(filter)
    .populate('branchId', 'name code')
    .populate('performedBy', 'name')
    .sort({ createdAt: -1 })
    .limit(parseInt(req.query.limit, 10) || 50);

  res.status(200).json({
    success: true,
    count: movements.length,
    data: movements,
  });
});

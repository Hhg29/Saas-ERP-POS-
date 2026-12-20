import mongoose from 'mongoose';
import PurchaseOrder from '../models/PurchaseOrder.js';
import Product from '../models/Product.js';
import Supplier from '../models/Supplier.js';
import StockMovement from '../models/StockMovement.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import { scopedFilter } from '../middleware/tenantScope.js';

/**
 * Generate next PO number for tenant
 */
const generatePONumber = async (tenantId, session) => {
  const count = await PurchaseOrder.countDocuments({ tenantId }).session(session);
  const num = (count + 1).toString().padStart(5, '0');
  return `PO-${num}`;
};

/**
 * @desc    List purchase orders
 * @route   GET /api/purchase-orders
 */
export const getPurchaseOrders = asyncHandler(async (req, res) => {
  const filter = scopedFilter(req);
  if (req.query.status) filter.status = req.query.status;
  if (req.query.branchId) filter.branchId = req.query.branchId;
  if (req.query.supplierId) filter.supplierId = req.query.supplierId;

  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const skip = (page - 1) * limit;

  const [orders, total] = await Promise.all([
    PurchaseOrder.find(filter)
      .populate('supplierId', 'name contactPerson')
      .populate('branchId', 'name code')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    PurchaseOrder.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: orders.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: orders,
  });
});

/**
 * @desc    Get single PO
 * @route   GET /api/purchase-orders/:id
 */
export const getPurchaseOrder = asyncHandler(async (req, res, next) => {
  const po = await PurchaseOrder.findOne(scopedFilter(req, { _id: req.params.id }))
    .populate('supplierId', 'name contactPerson email phone')
    .populate('branchId', 'name code')
    .populate('createdBy', 'name')
    .populate('receivedBy', 'name')
    .populate('items.productId', 'name sku');

  if (!po) return next(new AppError('Purchase order not found.', 404));

  res.status(200).json({ success: true, data: po });
});

/**
 * @desc    Create purchase order
 * @route   POST /api/purchase-orders
 */
export const createPurchaseOrder = asyncHandler(async (req, res, next) => {
  const {
    branchId,
    supplierId,
    items,
    shippingCost = 0,
    discountAmount = 0,
    notes,
    expectedDate,
    status = 'ordered',
  } = req.body;

  // Validate supplier belongs to tenant
  const supplier = await Supplier.findOne(scopedFilter(req, { _id: supplierId }));
  if (!supplier) return next(new AppError('Supplier not found.', 404));

  // Build items with product snapshots and totals
  let subtotal = 0;
  let taxAmount = 0;
  const poItems = [];

  for (const item of items) {
    const product = await Product.findOne(
      scopedFilter(req, { _id: item.productId, isActive: true })
    );
    if (!product) {
      return next(new AppError(`Product ${item.productId} not found.`, 404));
    }

    const lineSubtotal = item.quantityOrdered * item.unitCost;
    const lineTax = lineSubtotal * ((item.taxPercent || product.taxPercent || 0) / 100);
    const lineTotal = lineSubtotal + lineTax;

    subtotal += lineSubtotal;
    taxAmount += lineTax;

    poItems.push({
      productId: product._id,
      productName: product.name,
      sku: product.sku,
      quantityOrdered: item.quantityOrdered,
      quantityReceived: 0,
      unitCost: item.unitCost,
      taxPercent: item.taxPercent ?? product.taxPercent ?? 0,
      lineTotal,
    });
  }

  const grandTotal = subtotal + taxAmount + shippingCost - discountAmount;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const poNumber = await generatePONumber(req.tenantId, session);

    const [po] = await PurchaseOrder.create(
      [
        {
          tenantId: req.tenantId,
          branchId,
          supplierId,
          poNumber,
          status,
          items: poItems,
          subtotal,
          taxAmount,
          shippingCost,
          discountAmount,
          grandTotal,
          expectedDate: expectedDate || null,
          notes,
          createdBy: req.user._id,
        },
      ],
      { session }
    );

    await session.commitTransaction();

    res.status(201).json({
      success: true,
      message: 'Purchase order created successfully',
      data: po,
    });
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
});

/**
 * @desc    Receive stock against a PO (full or partial)
 * @route   POST /api/purchase-orders/:id/receive
 */
export const receivePurchaseOrder = asyncHandler(async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const po = await PurchaseOrder.findOne(
      scopedFilter(req, { _id: req.params.id })
    ).session(session);

    if (!po) throw new AppError('Purchase order not found.', 404);
    if (['received', 'cancelled'].includes(po.status)) {
      throw new AppError(`Cannot receive a PO with status "${po.status}".`, 400);
    }

    // If items provided, use them for partial receive; else receive all remaining
    const receiveMap = new Map();
    if (req.body.items && Array.isArray(req.body.items)) {
      for (const item of req.body.items) {
        receiveMap.set(item.itemId?.toString() || item.productId?.toString(), item.quantityReceived);
      }
    }

    for (const item of po.items) {
      let qtyToReceive;

      if (receiveMap.size > 0) {
        qtyToReceive = receiveMap.get(item._id.toString()) ??
          receiveMap.get(item.productId.toString()) ?? 0;
      } else {
        qtyToReceive = item.quantityOrdered - item.quantityReceived;
      }

      if (qtyToReceive <= 0) continue;

      const remaining = item.quantityOrdered - item.quantityReceived;
      if (qtyToReceive > remaining) {
        throw new AppError(
          `Cannot receive more than remaining qty for ${item.productName}.`,
          400
        );
      }

      // Update product stock
      const product = await Product.findById(item.productId).session(session);
      if (!product) continue;

      let stockEntry = product.stock.find(
        (s) => s.branchId.toString() === po.branchId.toString()
      );
      const previousQuantity = stockEntry ? stockEntry.quantity : 0;
      const newQuantity = previousQuantity + qtyToReceive;

      if (stockEntry) {
        stockEntry.quantity = newQuantity;
      } else {
        product.stock.push({ branchId: po.branchId, quantity: newQuantity });
      }

      // Optionally update cost price to latest purchase cost
      if (item.unitCost > 0) {
        product.costPrice = item.unitCost;
      }

      await product.save({ session });

      // Stock movement
      await StockMovement.create(
        [
          {
            tenantId: req.tenantId,
            branchId: po.branchId,
            productId: product._id,
            type: 'purchase',
            quantity: qtyToReceive,
            quantityChange: qtyToReceive,
            previousQuantity,
            newQuantity,
            referenceType: 'purchase_order',
            referenceId: po._id,
            unitCost: item.unitCost,
            notes: `PO ${po.poNumber}`,
            performedBy: req.user._id,
          },
        ],
        { session }
      );

      item.quantityReceived += qtyToReceive;
    }

    // Update PO status
    const allReceived = po.items.every(
      (i) => i.quantityReceived >= i.quantityOrdered
    );
    const anyReceived = po.items.some((i) => i.quantityReceived > 0);

    po.status = allReceived ? 'received' : anyReceived ? 'partial' : po.status;
    if (allReceived) {
      po.receivedDate = new Date();
      po.receivedBy = req.user._id;
    }

    await po.save({ session });

    // Update supplier stats
    const supplier = await Supplier.findById(po.supplierId).session(session);
    if (supplier) {
      supplier.totalPurchases = (supplier.totalPurchases || 0) + po.grandTotal;
      await supplier.save({ session });
    }

    await session.commitTransaction();

    res.status(200).json({
      success: true,
      message: 'Stock received successfully',
      data: po,
    });
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
});

/**
 * @desc    Cancel a PO
 * @route   PATCH /api/purchase-orders/:id/cancel
 */
export const cancelPurchaseOrder = asyncHandler(async (req, res, next) => {
  const po = await PurchaseOrder.findOne(scopedFilter(req, { _id: req.params.id }));
  if (!po) return next(new AppError('Purchase order not found.', 404));

  if (po.status === 'received') {
    return next(new AppError('Cannot cancel a fully received PO.', 400));
  }

  po.status = 'cancelled';
  await po.save();

  res.status(200).json({
    success: true,
    message: 'Purchase order cancelled',
    data: po,
  });
});

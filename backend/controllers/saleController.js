import mongoose from 'mongoose';
import Sale from '../models/Sale.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';
import StockMovement from '../models/StockMovement.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';
import { scopedFilter } from '../middleware/tenantScope.js';

/**
 * Generate invoice number
 */
const generateInvoiceNumber = async (tenantId, session) => {
  const count = await Sale.countDocuments({ tenantId }).session(session);
  const num = (count + 1).toString().padStart(6, '0');
  const date = new Date();
  const ymd = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  return `INV-${ymd}-${num}`;
};

/**
 * @desc    Create sale / POS checkout (with atomic stock deduction)
 * @route   POST /api/sales
 */
export const createSale = asyncHandler(async (req, res, next) => {
  const {
    branchId,
    items,
    customerId,
    discountAmount = 0,
    discountPercent = 0,
    payments,
    notes,
    status = 'completed',
  } = req.body;

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    let subtotal = 0;
    let taxAmount = 0;
    let totalCost = 0;
    const saleItems = [];

    for (const item of items) {
      const product = await Product.findOne(
        scopedFilter(req, { _id: item.productId, isActive: true })
      ).session(session);

      if (!product) {
        throw new AppError(`Product ${item.productId} not found.`, 404);
      }

      const unitPrice = item.unitPrice ?? product.sellingPrice;
      const itemDiscount = item.discountAmount || 0;
      const lineSubtotal = unitPrice * item.quantity - itemDiscount;
      const lineTaxPercent = item.taxPercent ?? product.taxPercent ?? 0;
      const lineTax = lineSubtotal * (lineTaxPercent / 100);
      const lineTotal = lineSubtotal + lineTax;
      const lineCost = product.costPrice * item.quantity;

      subtotal += unitPrice * item.quantity;
      taxAmount += lineTax;
      totalCost += lineCost;

      saleItems.push({
        productId: product._id,
        productName: product.name,
        sku: product.sku,
        quantity: item.quantity,
        unitPrice,
        costPrice: product.costPrice,
        discountAmount: itemDiscount,
        taxPercent: lineTaxPercent,
        taxAmount: lineTax,
        lineTotal,
      });

      // Deduct stock if completed and tracking inventory
      if (status === 'completed' && product.trackInventory) {
        let stockEntry = product.stock.find(
          (s) => s.branchId.toString() === branchId.toString()
        );
        const previousQuantity = stockEntry ? stockEntry.quantity : 0;

        if (previousQuantity < item.quantity) {
          throw new AppError(
            `Insufficient stock for "${product.name}". Available: ${previousQuantity}`,
            400
          );
        }

        const newQuantity = previousQuantity - item.quantity;
        if (stockEntry) {
          stockEntry.quantity = newQuantity;
        } else {
          throw new AppError(`No stock record for "${product.name}" at this branch.`, 400);
        }

        await product.save({ session });

        await StockMovement.create(
          [
            {
              tenantId: req.tenantId,
              branchId,
              productId: product._id,
              type: 'sale',
              quantity: item.quantity,
              quantityChange: -item.quantity,
              previousQuantity,
              newQuantity,
              referenceType: 'sale',
              unitCost: product.costPrice,
              performedBy: req.user._id,
            },
          ],
          { session }
        );
      }
    }

    // Cart-level discount
    const cartDiscount =
      discountAmount || (discountPercent > 0 ? (subtotal * discountPercent) / 100 : 0);
    const grandTotal = Math.max(0, subtotal - cartDiscount + taxAmount);

    // Validate payments
    const amountPaid = payments.reduce((sum, p) => sum + p.amount, 0);
    const changeGiven = Math.max(0, amountPaid - grandTotal);

    // Credit payment handling
    const creditPayment = payments.find((p) => p.method === 'credit');
    if (creditPayment && creditPayment.amount > 0) {
      if (!customerId) {
        throw new AppError('Customer is required for credit sales.', 400);
      }
      const customer = await Customer.findOne(
        scopedFilter(req, { _id: customerId })
      ).session(session);
      if (!customer) throw new AppError('Customer not found.', 404);

      const newBalance = (customer.currentBalance || 0) + creditPayment.amount;
      if (customer.creditLimit > 0 && newBalance > customer.creditLimit) {
        throw new AppError(
          `Credit limit exceeded. Limit: ${customer.creditLimit}, Current: ${customer.currentBalance}`,
          400
        );
      }
      customer.currentBalance = newBalance;
      customer.totalPurchases = (customer.totalPurchases || 0) + grandTotal;
      customer.totalOrders = (customer.totalOrders || 0) + 1;
      customer.lastPurchaseAt = new Date();
      await customer.save({ session });
    } else if (customerId && status === 'completed') {
      const customer = await Customer.findOne(
        scopedFilter(req, { _id: customerId })
      ).session(session);
      if (customer) {
        customer.totalPurchases = (customer.totalPurchases || 0) + grandTotal;
        customer.totalOrders = (customer.totalOrders || 0) + 1;
        customer.lastPurchaseAt = new Date();
        await customer.save({ session });
      }
    }

    let customerName = 'Walk-in Customer';
    if (customerId) {
      const cust = await Customer.findById(customerId).session(session);
      if (cust) customerName = cust.name;
    }

    const invoiceNumber = await generateInvoiceNumber(req.tenantId, session);

    const [sale] = await Sale.create(
      [
        {
          tenantId: req.tenantId,
          branchId,
          invoiceNumber,
          customerId: customerId || null,
          customerName,
          items: saleItems,
          subtotal,
          discountAmount: cartDiscount,
          discountPercent: discountPercent || 0,
          taxAmount,
          grandTotal,
          totalCost,
          payments,
          amountPaid,
          changeGiven,
          status,
          heldAt: status === 'held' ? new Date() : null,
          cashierId: req.user._id,
          notes,
        },
      ],
      { session }
    );

    // Link stock movements to sale
    if (status === 'completed') {
      await StockMovement.updateMany(
        {
          tenantId: req.tenantId,
          branchId,
          type: 'sale',
          referenceType: 'sale',
          referenceId: null,
          performedBy: req.user._id,
          createdAt: { $gte: new Date(Date.now() - 10000) },
        },
        { referenceId: sale._id },
        { session }
      );
    }

    await session.commitTransaction();

    res.status(201).json({
      success: true,
      message: status === 'held' ? 'Cart held successfully' : 'Sale completed successfully',
      data: sale,
    });
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
});

/**
 * @desc    List sales
 * @route   GET /api/sales
 */
export const getSales = asyncHandler(async (req, res) => {
  const filter = scopedFilter(req);

  if (req.query.status) filter.status = req.query.status;
  if (req.query.branchId) filter.branchId = req.query.branchId;
  if (req.query.cashierId) filter.cashierId = req.query.cashierId;
  if (req.query.customerId) filter.customerId = req.query.customerId;

  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }

  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 20;
  const skip = (page - 1) * limit;

  const [sales, total] = await Promise.all([
    Sale.find(filter)
      .populate('cashierId', 'name')
      .populate('branchId', 'name code')
      .populate('customerId', 'name phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Sale.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    count: sales.length,
    total,
    page,
    pages: Math.ceil(total / limit),
    data: sales,
  });
});

/**
 * @desc    Get single sale (for receipt)
 * @route   GET /api/sales/:id
 */
export const getSale = asyncHandler(async (req, res, next) => {
  const sale = await Sale.findOne(scopedFilter(req, { _id: req.params.id }))
    .populate('cashierId', 'name')
    .populate('branchId', 'name code address phone')
    .populate('customerId', 'name phone email address');

  if (!sale) return next(new AppError('Sale not found.', 404));

  res.status(200).json({ success: true, data: sale });
});

/**
 * @desc    Get held carts
 * @route   GET /api/sales/held
 */
export const getHeldSales = asyncHandler(async (req, res) => {
  const filter = scopedFilter(req, { status: 'held' });
  if (req.query.branchId) filter.branchId = req.query.branchId;

  const held = await Sale.find(filter)
    .populate('cashierId', 'name')
    .sort({ heldAt: -1 });

  res.status(200).json({
    success: true,
    count: held.length,
    data: held,
  });
});

/**
 * @desc    Resume / complete a held cart
 * @route   POST /api/sales/:id/complete
 */
export const completeHeldSale = asyncHandler(async (req, res, next) => {
  // For simplicity: client should re-submit via createSale with the held items.
  // Alternatively we can implement full resume here. For now return the held sale.
  const sale = await Sale.findOne(scopedFilter(req, { _id: req.params.id, status: 'held' }));
  if (!sale) return next(new AppError('Held sale not found.', 404));

  res.status(200).json({
    success: true,
    message: 'Use the held cart data to re-submit as a completed sale via POST /api/sales',
    data: sale,
  });
});

/**
 * @desc    Void a sale (admin only) – restores stock
 * @route   POST /api/sales/:id/void
 */
export const voidSale = asyncHandler(async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const sale = await Sale.findOne(
      scopedFilter(req, { _id: req.params.id, status: 'completed' })
    ).session(session);

    if (!sale) throw new AppError('Completed sale not found.', 404);

    // Restore stock
    for (const item of sale.items) {
      const product = await Product.findById(item.productId).session(session);
      if (!product || !product.trackInventory) continue;

      let stockEntry = product.stock.find(
        (s) => s.branchId.toString() === sale.branchId.toString()
      );
      const previousQuantity = stockEntry ? stockEntry.quantity : 0;
      const newQuantity = previousQuantity + item.quantity;

      if (stockEntry) {
        stockEntry.quantity = newQuantity;
      } else {
        product.stock.push({ branchId: sale.branchId, quantity: newQuantity });
      }
      await product.save({ session });

      await StockMovement.create(
        [
          {
            tenantId: req.tenantId,
            branchId: sale.branchId,
            productId: product._id,
            type: 'return',
            quantity: item.quantity,
            quantityChange: item.quantity,
            previousQuantity,
            newQuantity,
            referenceType: 'sale',
            referenceId: sale._id,
            unitCost: item.costPrice,
            notes: `Void of ${sale.invoiceNumber}`,
            performedBy: req.user._id,
          },
        ],
        { session }
      );
    }

    // Reverse credit if any
    const creditPayment = sale.payments.find((p) => p.method === 'credit');
    if (creditPayment && sale.customerId) {
      const customer = await Customer.findById(sale.customerId).session(session);
      if (customer) {
        customer.currentBalance = Math.max(
          0,
          (customer.currentBalance || 0) - creditPayment.amount
        );
        customer.totalPurchases = Math.max(
          0,
          (customer.totalPurchases || 0) - sale.grandTotal
        );
        customer.totalOrders = Math.max(0, (customer.totalOrders || 0) - 1);
        await customer.save({ session });
      }
    }

    sale.status = 'voided';
    await sale.save({ session });

    await session.commitTransaction();

    res.status(200).json({
      success: true,
      message: 'Sale voided and stock restored',
      data: sale,
    });
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
});

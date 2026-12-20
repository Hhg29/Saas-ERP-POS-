import Sale from '../models/Sale.js';
import Expense from '../models/Expense.js';
import Product from '../models/Product.js';
import asyncHandler from '../utils/asyncHandler.js';
import { scopedFilter } from '../middleware/tenantScope.js';

/**
 * @desc    Executive dashboard KPIs + charts data
 * @route   GET /api/dashboard
 */
export const getDashboard = asyncHandler(async (req, res) => {
  const tenantFilter = scopedFilter(req);
  const branchId = req.query.branchId;

  // Date ranges
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLast30 = new Date(now);
  startOfLast30.setDate(startOfLast30.getDate() - 30);

  const saleMatch = {
    ...tenantFilter,
    status: 'completed',
  };
  if (branchId) saleMatch.branchId = branchId;

  const expenseMatch = { ...tenantFilter };
  if (branchId) expenseMatch.branchId = branchId;

  // ── Today's Sales ──────────────────────────────────────────────────────────
  const todaySalesAgg = await Sale.aggregate([
    {
      $match: {
        ...saleMatch,
        createdAt: { $gte: startOfToday },
      },
    },
    {
      $group: {
        _id: null,
        totalSales: { $sum: '$grandTotal' },
        totalCost: { $sum: '$totalCost' },
        orderCount: { $sum: 1 },
        totalTax: { $sum: '$taxAmount' },
      },
    },
  ]);

  const today = todaySalesAgg[0] || {
    totalSales: 0,
    totalCost: 0,
    orderCount: 0,
    totalTax: 0,
  };
  today.grossProfit = today.totalSales - today.totalTax - today.totalCost;

  // ── Month-to-date ──────────────────────────────────────────────────────────
  const mtdSalesAgg = await Sale.aggregate([
    {
      $match: {
        ...saleMatch,
        createdAt: { $gte: startOfMonth },
      },
    },
    {
      $group: {
        _id: null,
        totalSales: { $sum: '$grandTotal' },
        totalCost: { $sum: '$totalCost' },
        orderCount: { $sum: 1 },
        totalTax: { $sum: '$taxAmount' },
      },
    },
  ]);

  const mtd = mtdSalesAgg[0] || {
    totalSales: 0,
    totalCost: 0,
    orderCount: 0,
    totalTax: 0,
  };
  mtd.grossProfit = mtd.totalSales - mtd.totalTax - mtd.totalCost;

  // ── Expenses MTD ───────────────────────────────────────────────────────────
  const mtdExpensesAgg = await Expense.aggregate([
    {
      $match: {
        ...expenseMatch,
        expenseDate: { $gte: startOfMonth },
      },
    },
    {
      $group: {
        _id: null,
        total: { $sum: '$amount' },
      },
    },
  ]);
  const mtdExpenses = mtdExpensesAgg[0]?.total || 0;
  const netProfitMTD = mtd.grossProfit - mtdExpenses;

  // ── Low stock alerts ───────────────────────────────────────────────────────
  const products = await Product.find({
    ...tenantFilter,
    isActive: true,
    trackInventory: true,
  }).select('name sku stock costPrice sellingPrice');

  const lowStockItems = [];
  for (const p of products) {
    for (const s of p.stock) {
      if (branchId && s.branchId.toString() !== branchId.toString()) continue;
      if (p.isLowStock(s.branchId)) {
        lowStockItems.push({
          productId: p._id,
          name: p.name,
          sku: p.sku,
          branchId: s.branchId,
          quantity: s.quantity,
        });
      }
    }
  }

  // ── Top selling products (last 30 days) ────────────────────────────────────
  const topProducts = await Sale.aggregate([
    {
      $match: {
        ...saleMatch,
        createdAt: { $gte: startOfLast30 },
      },
    },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.productId',
        productName: { $first: '$items.productName' },
        sku: { $first: '$items.sku' },
        totalQty: { $sum: '$items.quantity' },
        totalRevenue: { $sum: '$items.lineTotal' },
      },
    },
    { $sort: { totalQty: -1 } },
    { $limit: 10 },
  ]);

  // ── Revenue vs Expense (last 30 days, daily) ───────────────────────────────
  const dailySales = await Sale.aggregate([
    {
      $match: {
        ...saleMatch,
        createdAt: { $gte: startOfLast30 },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
        },
        revenue: { $sum: '$grandTotal' },
        cost: { $sum: '$totalCost' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const dailyExpenses = await Expense.aggregate([
    {
      $match: {
        ...expenseMatch,
        expenseDate: { $gte: startOfLast30 },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$expenseDate' },
        },
        expenses: { $sum: '$amount' },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Merge into chart-friendly array
  const expenseMap = Object.fromEntries(
    dailyExpenses.map((d) => [d._id, d.expenses])
  );
  const revenueVsExpense = dailySales.map((d) => ({
    date: d._id,
    revenue: d.revenue,
    cost: d.cost,
    expenses: expenseMap[d._id] || 0,
    grossProfit: d.revenue - d.cost,
  }));

  // ── Recent transactions ────────────────────────────────────────────────────
  const recentSales = await Sale.find(saleMatch)
    .populate('cashierId', 'name')
    .populate('customerId', 'name')
    .select('invoiceNumber grandTotal customerName status createdAt cashierId')
    .sort({ createdAt: -1 })
    .limit(10);

  res.status(200).json({
    success: true,
    data: {
      kpis: {
        todaySales: today.totalSales,
        todayOrders: today.orderCount,
        todayGrossProfit: today.grossProfit,
        mtdSales: mtd.totalSales,
        mtdOrders: mtd.orderCount,
        mtdGrossProfit: mtd.grossProfit,
        mtdExpenses,
        mtdNetProfit: netProfitMTD,
        lowStockCount: lowStockItems.length,
      },
      lowStockItems: lowStockItems.slice(0, 20),
      topProducts,
      revenueVsExpense,
      recentSales,
    },
  });
});

/**
 * @desc    Profit & Loss report for a date range
 * @route   GET /api/dashboard/profit-loss
 */
export const getProfitLoss = asyncHandler(async (req, res) => {
  const tenantFilter = scopedFilter(req);
  const branchId = req.query.branchId;

  const from = req.query.from
    ? new Date(req.query.from)
    : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const to = req.query.to ? new Date(req.query.to) : new Date();

  const saleMatch = {
    ...tenantFilter,
    status: 'completed',
    createdAt: { $gte: from, $lte: to },
  };
  if (branchId) saleMatch.branchId = branchId;

  const expenseMatch = {
    ...tenantFilter,
    expenseDate: { $gte: from, $lte: to },
  };
  if (branchId) expenseMatch.branchId = branchId;

  const salesAgg = await Sale.aggregate([
    { $match: saleMatch },
    {
      $group: {
        _id: null,
        revenue: { $sum: '$grandTotal' },
        tax: { $sum: '$taxAmount' },
        cogs: { $sum: '$totalCost' },
        discounts: { $sum: '$discountAmount' },
        orderCount: { $sum: 1 },
      },
    },
  ]);

  const expensesByCategory = await Expense.aggregate([
    { $match: expenseMatch },
    {
      $group: {
        _id: '$category',
        total: { $sum: '$amount' },
      },
    },
    { $sort: { total: -1 } },
  ]);

  const totalExpenses = expensesByCategory.reduce((s, e) => s + e.total, 0);

  const s = salesAgg[0] || {
    revenue: 0,
    tax: 0,
    cogs: 0,
    discounts: 0,
    orderCount: 0,
  };

  const grossProfit = s.revenue - s.tax - s.cogs;
  const netProfit = grossProfit - totalExpenses;

  res.status(200).json({
    success: true,
    data: {
      period: { from, to },
      revenue: s.revenue,
      tax: s.tax,
      cogs: s.cogs,
      discounts: s.discounts,
      orderCount: s.orderCount,
      grossProfit,
      expensesByCategory,
      totalExpenses,
      netProfit,
    },
  });
});

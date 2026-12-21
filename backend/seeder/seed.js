/**
 * Seed script — creates a realistic demo tenant with branches, users,
 * categories, products, suppliers, customers, sales, and expenses.
 *
 * Usage:
 *   cd backend
 *   node seeder/seed.js
 *
 * Demo logins (password for all: password123):
 *   owner@demostore.com   → Owner
 *   manager@demostore.com → Branch Manager
 *   cashier@demostore.com → Cashier
 */

import dns from 'node:dns';

dns.setServers(['1.1.1.1', '8.8.8.8']);

import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import Tenant from '../models/Tenant.js';
import Branch from '../models/Branch.js';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import Supplier from '../models/Supplier.js';
import Customer from '../models/Customer.js';
import Sale from '../models/Sale.js';
import Expense from '../models/Expense.js';
import StockMovement from '../models/StockMovement.js';
import PurchaseOrder from '../models/PurchaseOrder.js';

const DEMO_PASSWORD = 'password123';

async function seed() {
  await connectDB();

  console.log('🧹  Clearing existing demo data...');

  // Remove previous demo tenant and all related docs
  const existing = await Tenant.findOne({ slug: 'demo-store' });
  if (existing) {
    const tid = existing._id;
    await Promise.all([
      Sale.deleteMany({ tenantId: tid }),
      Expense.deleteMany({ tenantId: tid }),
      StockMovement.deleteMany({ tenantId: tid }),
      PurchaseOrder.deleteMany({ tenantId: tid }),
      Product.deleteMany({ tenantId: tid }),
      Category.deleteMany({ tenantId: tid }),
      Customer.deleteMany({ tenantId: tid }),
      Supplier.deleteMany({ tenantId: tid }),
      User.deleteMany({ tenantId: tid }),
      Branch.deleteMany({ tenantId: tid }),
      Tenant.deleteOne({ _id: tid }),
    ]);
    console.log('   Removed previous demo tenant.');
  }

  // ─── Tenant ────────────────────────────────────────────────────────────────
  console.log('🏢  Creating tenant...');
  const tenant = await Tenant.create({
    name: 'Demo Store',
    slug: 'demo-store',
    email: 'owner@demostore.com',
    phone: '+92-300-1234567',
    currency: 'PKR',
    timezone: 'Asia/Karachi',
    taxRate: 0,
    subscriptionStatus: 'trial',
    subscriptionPlan: 'professional',
    address: {
      street: 'Shop 12, Tariq Road',
      city: 'Karachi',
      state: 'Sindh',
      country: 'Pakistan',
      zip: '75350',
    },
    settings: {
      receiptHeader: 'Demo Store — Quality Products',
      receiptFooter: 'Thank you for shopping with us! Visit again.',
      lowStockThreshold: 10,
      enableBarcode: true,
      enableCustomerCredit: true,
    },
  });

  // ─── Branches ──────────────────────────────────────────────────────────────
  console.log('🏪  Creating branches...');
  const mainBranch = await Branch.create({
    tenantId: tenant._id,
    name: 'Main Branch — Tariq Road',
    code: 'MAIN',
    isMain: true,
    phone: '+92-300-1234567',
    email: 'main@demostore.com',
    address: {
      street: 'Shop 12, Tariq Road',
      city: 'Karachi',
      state: 'Sindh',
      country: 'Pakistan',
    },
  });

  const gulshanBranch = await Branch.create({
    tenantId: tenant._id,
    name: 'Gulshan Branch',
    code: 'GUL',
    isMain: false,
    phone: '+92-300-7654321',
    email: 'gulshan@demostore.com',
    address: {
      street: 'Plot 45, Block 7, Gulshan-e-Iqbal',
      city: 'Karachi',
      state: 'Sindh',
      country: 'Pakistan',
    },
  });

  // ─── Users ─────────────────────────────────────────────────────────────────
  console.log('👤  Creating users...');
  const owner = await User.create({
    tenantId: tenant._id,
    name: 'Ahmed Khan',
    email: 'owner@demostore.com',
    password: DEMO_PASSWORD,
    phone: '+92-300-1111111',
    role: 'owner',
    branchIds: [mainBranch._id, gulshanBranch._id],
    activeBranchId: mainBranch._id,
  });

  const manager = await User.create({
    tenantId: tenant._id,
    name: 'Sara Ali',
    email: 'manager@demostore.com',
    password: DEMO_PASSWORD,
    phone: '+92-300-2222222',
    role: 'manager',
    branchIds: [mainBranch._id],
    activeBranchId: mainBranch._id,
  });

  const cashier = await User.create({
    tenantId: tenant._id,
    name: 'Hassan Raza',
    email: 'cashier@demostore.com',
    password: DEMO_PASSWORD,
    phone: '+92-300-3333333',
    role: 'cashier',
    branchIds: [mainBranch._id],
    activeBranchId: mainBranch._id,
  });

  // Set managers on branches
  mainBranch.managerId = manager._id;
  await mainBranch.save();
  gulshanBranch.managerId = owner._id;
  await gulshanBranch.save();

  // ─── Categories ────────────────────────────────────────────────────────────
  console.log('🏷️   Creating categories...');
  const catGrocery = await Category.create({
    tenantId: tenant._id,
    name: 'Grocery',
    color: '#22C55E',
    sortOrder: 1,
  });
  const catBeverages = await Category.create({
    tenantId: tenant._id,
    name: 'Beverages',
    color: '#3B82F6',
    sortOrder: 2,
  });
  const catSnacks = await Category.create({
    tenantId: tenant._id,
    name: 'Snacks',
    color: '#F59E0B',
    sortOrder: 3,
  });
  const catDairy = await Category.create({
    tenantId: tenant._id,
    name: 'Dairy',
    color: '#8B5CF6',
    sortOrder: 4,
  });
  const catPersonal = await Category.create({
    tenantId: tenant._id,
    name: 'Personal Care',
    color: '#EC4899',
    sortOrder: 5,
  });

  // ─── Products ──────────────────────────────────────────────────────────────
  console.log('📦  Creating products...');
  const productDefs = [
    { name: 'Tapal Danedar Tea 950g', sku: 'TEA-950', barcode: '8901030865479', cat: catGrocery, cost: 850, sell: 1050, stock: [45, 20] },
    { name: 'National Salt 800g', sku: 'SALT-800', barcode: '8901030123456', cat: catGrocery, cost: 40, sell: 55, stock: [120, 80] },
    { name: 'Dalda Cooking Oil 1L', sku: 'OIL-1L', barcode: '8901030654321', cat: catGrocery, cost: 420, sell: 510, stock: [30, 15] },
    { name: 'Shan Biryani Masala 50g', sku: 'MAS-BIR', barcode: '8901030789012', cat: catGrocery, cost: 55, sell: 75, stock: [60, 40] },
    { name: 'Coca-Cola 1.5L', sku: 'COKE-15', barcode: '5449000000996', cat: catBeverages, cost: 120, sell: 160, stock: [48, 36] },
    { name: 'Nestle Pure Life Water 1.5L', sku: 'WATER-15', barcode: '8000500167250', cat: catBeverages, cost: 50, sell: 70, stock: [100, 60] },
    { name: 'Red Bull Energy Drink 250ml', sku: 'RB-250', barcode: '9002490100070', cat: catBeverages, cost: 180, sell: 250, stock: [24, 12] },
    { name: 'Lays Classic Chips 50g', sku: 'LAYS-50', barcode: '8901491101839', cat: catSnacks, cost: 35, sell: 50, stock: [80, 50] },
    { name: 'Kurkure Chilli Chatka 30g', sku: 'KUR-30', barcode: '8901491502010', cat: catSnacks, cost: 20, sell: 30, stock: [90, 55] },
    { name: 'Oreo Original 133g', sku: 'OREO-133', barcode: '7622210992743', cat: catSnacks, cost: 110, sell: 150, stock: [40, 25] },
    { name: 'Nestle Milk Pack 1L', sku: 'MILK-1L', barcode: '8000500023780', cat: catDairy, cost: 220, sell: 280, stock: [35, 20] },
    { name: 'Olpers Full Cream Milk 1L', sku: 'OLP-1L', barcode: '6281007012345', cat: catDairy, cost: 230, sell: 290, stock: [8, 5] }, // low stock
    { name: 'Nurpur Butter 200g', sku: 'BUT-200', barcode: '6281007098765', cat: catDairy, cost: 280, sell: 350, stock: [15, 10] },
    { name: 'Colgate MaxFresh 100g', sku: 'COL-100', barcode: '8901314501234', cat: catPersonal, cost: 140, sell: 190, stock: [25, 18] },
    { name: 'Lifebuoy Soap 3-Pack', sku: 'LIFE-3', barcode: '8901030865123', cat: catPersonal, cost: 160, sell: 210, stock: [6, 3] }, // low stock
    { name: 'Head & Shoulders Shampoo 180ml', sku: 'HS-180', barcode: '8700216123456', cat: catPersonal, cost: 320, sell: 420, stock: [18, 12] },
    { name: 'Lux Soft Touch Soap 115g', sku: 'LUX-115', barcode: '8901030123789', cat: catPersonal, cost: 55, sell: 80, stock: [40, 30] },
    { name: 'Safeguard Handwash 200ml', sku: 'SG-200', barcode: '8700216987654', cat: catPersonal, cost: 180, sell: 250, stock: [22, 14] },
    { name: 'Peek Freans Sooper Biscuits', sku: 'PF-SOP', barcode: '8901491101999', cat: catSnacks, cost: 45, sell: 65, stock: [55, 35] },
    { name: 'Tang Orange Drink Mix 375g', sku: 'TANG-375', barcode: '7622300123456', cat: catBeverages, cost: 280, sell: 360, stock: [20, 10] },
  ];

  const products = [];
  for (const def of productDefs) {
    const p = await Product.create({
      tenantId: tenant._id,
      name: def.name,
      sku: def.sku,
      barcode: def.barcode,
      categoryId: def.cat._id,
      costPrice: def.cost,
      sellingPrice: def.sell,
      taxPercent: 0,
      unit: 'pcs',
      trackInventory: true,
      stock: [
        { branchId: mainBranch._id, quantity: def.stock[0] },
        { branchId: gulshanBranch._id, quantity: def.stock[1] },
      ],
    });
    products.push(p);
  }

  // ─── Suppliers ─────────────────────────────────────────────────────────────
  console.log('🚚  Creating suppliers...');
  const supplier1 = await Supplier.create({
    tenantId: tenant._id,
    name: 'Karachi Wholesale Mart',
    contactPerson: 'Imran Sheikh',
    email: 'imran@kwm.pk',
    phone: '+92-321-5551234',
    paymentTerms: 'Net 15',
    totalPurchases: 125000,
  });

  const supplier2 = await Supplier.create({
    tenantId: tenant._id,
    name: 'National Distributors Ltd',
    contactPerson: 'Fatima Noor',
    email: 'fatima@ndl.com.pk',
    phone: '+92-322-6667890',
    paymentTerms: 'Net 30',
    totalPurchases: 89000,
  });

  // ─── Customers ─────────────────────────────────────────────────────────────
  console.log('👥  Creating customers...');
  const customers = await Customer.insertMany([
    {
      tenantId: tenant._id,
      name: 'Bilal Ahmed',
      phone: '+92-300-9876543',
      email: 'bilal@email.com',
      creditLimit: 5000,
      currentBalance: 1200,
      totalPurchases: 15400,
      totalOrders: 12,
      lastPurchaseAt: new Date(Date.now() - 2 * 86400000),
    },
    {
      tenantId: tenant._id,
      name: 'Ayesha Malik',
      phone: '+92-301-8765432',
      email: 'ayesha@email.com',
      creditLimit: 10000,
      currentBalance: 0,
      totalPurchases: 32000,
      totalOrders: 28,
      lastPurchaseAt: new Date(Date.now() - 1 * 86400000),
    },
    {
      tenantId: tenant._id,
      name: 'Usman Farooq',
      phone: '+92-333-1122334',
      creditLimit: 3000,
      currentBalance: 800,
      totalPurchases: 6700,
      totalOrders: 5,
      lastPurchaseAt: new Date(Date.now() - 5 * 86400000),
    },
    {
      tenantId: tenant._id,
      name: 'Zainab Hussain',
      phone: '+92-345-5566778',
      email: 'zainab@email.com',
      creditLimit: 0,
      currentBalance: 0,
      totalPurchases: 9800,
      totalOrders: 9,
      lastPurchaseAt: new Date(Date.now() - 3 * 86400000),
    },
  ]);

  // ─── Sample Sales (last 14 days) ───────────────────────────────────────────
  console.log('🧾  Creating sample sales...');
  const now = new Date();

  for (let day = 13; day >= 0; day--) {
    const date = new Date(now);
    date.setDate(date.getDate() - day);
    date.setHours(10 + Math.floor(Math.random() * 8), Math.floor(Math.random() * 60));

    const numSales = 2 + Math.floor(Math.random() * 4); // 2-5 sales per day

    for (let s = 0; s < numSales; s++) {
      const numItems = 1 + Math.floor(Math.random() * 4);
      const saleItems = [];
      let subtotal = 0;
      let totalCost = 0;

      const shuffled = [...products].sort(() => Math.random() - 0.5);
      for (let i = 0; i < numItems; i++) {
        const p = shuffled[i];
        const qty = 1 + Math.floor(Math.random() * 3);
        const lineTotal = p.sellingPrice * qty;
        subtotal += lineTotal;
        totalCost += p.costPrice * qty;
        saleItems.push({
          productId: p._id,
          productName: p.name,
          sku: p.sku,
          quantity: qty,
          unitPrice: p.sellingPrice,
          costPrice: p.costPrice,
          discountAmount: 0,
          taxPercent: 0,
          taxAmount: 0,
          lineTotal,
        });
      }

      const customer =
        Math.random() > 0.5
          ? customers[Math.floor(Math.random() * customers.length)]
          : null;

      const invNum = `INV-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}-${String(day * 10 + s + 1).padStart(4, '0')}`;

      await Sale.create({
        tenantId: tenant._id,
        branchId: Math.random() > 0.3 ? mainBranch._id : gulshanBranch._id,
        invoiceNumber: invNum,
        customerId: customer?._id || null,
        customerName: customer?.name || 'Walk-in Customer',
        items: saleItems,
        subtotal,
        discountAmount: 0,
        discountPercent: 0,
        taxAmount: 0,
        grandTotal: subtotal,
        totalCost,
        payments: [{ method: Math.random() > 0.3 ? 'cash' : 'card', amount: subtotal }],
        amountPaid: subtotal,
        changeGiven: 0,
        status: 'completed',
        cashierId: Math.random() > 0.5 ? cashier._id : manager._id,
        createdAt: date,
        updatedAt: date,
      });
    }
  }

  // ─── Expenses ──────────────────────────────────────────────────────────────
  console.log('💰  Creating expenses...');
  const expenseDefs = [
    { category: 'rent', title: 'Shop Rent — Tariq Road', amount: 45000 },
    { category: 'utilities', title: 'Electricity Bill', amount: 12500 },
    { category: 'utilities', title: 'Internet & Phone', amount: 3500 },
    { category: 'salaries', title: 'Staff Salaries — March', amount: 85000 },
    { category: 'supplies', title: 'Packaging Materials', amount: 4200 },
    { category: 'transport', title: 'Delivery Van Fuel', amount: 8000 },
    { category: 'maintenance', title: 'AC Repair', amount: 5500 },
    { category: 'marketing', title: 'Facebook Ads', amount: 3000 },
  ];

  for (let i = 0; i < expenseDefs.length; i++) {
    const def = expenseDefs[i];
    const date = new Date(now);
    date.setDate(date.getDate() - Math.floor(Math.random() * 20));

    await Expense.create({
      tenantId: tenant._id,
      branchId: i % 3 === 0 ? gulshanBranch._id : mainBranch._id,
      category: def.category,
      title: def.title,
      amount: def.amount,
      paymentMethod: i % 2 === 0 ? 'bank_transfer' : 'cash',
      expenseDate: date,
      createdBy: owner._id,
    });
  }

  // ─── Done ──────────────────────────────────────────────────────────────────
  console.log('\n✅  Seed completed successfully!\n');
  console.log('═══════════════════════════════════════════════════');
  console.log('  DEMO LOGINS  (password: password123)');
  console.log('═══════════════════════════════════════════════════');
  console.log('  Owner:   owner@demostore.com');
  console.log('  Manager: manager@demostore.com');
  console.log('  Cashier: cashier@demostore.com');
  console.log('═══════════════════════════════════════════════════');
  console.log(`  Tenant:  ${tenant.name} (${tenant.slug})`);
  console.log(`  Branches: ${mainBranch.name}, ${gulshanBranch.name}`);
  console.log(`  Products: ${products.length}`);
  console.log(`  Customers: ${customers.length}`);
  console.log('═══════════════════════════════════════════════════\n');

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

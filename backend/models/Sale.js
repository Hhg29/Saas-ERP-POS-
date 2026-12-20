import mongoose from 'mongoose';

const saleItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    productName: {
      type: String,
      required: true, // Snapshot
    },
    sku: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0.001,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    costPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0, // Snapshot for profit calc
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lineTotal: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: true }
);

const paymentSchema = new mongoose.Schema(
  {
    method: {
      type: String,
      enum: ['cash', 'card', 'bank_transfer', 'mobile_wallet', 'credit', 'other'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    reference: {
      type: String,
      trim: true,
      default: null, // e.g. card last4, transaction id
    },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
      index: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
    },
    // Customer (optional for walk-in)
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    customerName: {
      type: String,
      default: 'Walk-in Customer',
    },
    items: {
      type: [saleItemSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'Sale must have at least one item',
      },
    },
    // Totals
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    grandTotal: {
      type: Number,
      required: true,
      min: 0,
    },
    // Cost of goods sold (for profit)
    totalCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Payments (supports split)
    payments: {
      type: [paymentSchema],
      validate: {
        validator: (v) => Array.isArray(v) && v.length > 0,
        message: 'At least one payment is required',
      },
    },
    amountPaid: {
      type: Number,
      required: true,
      min: 0,
    },
    changeGiven: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Status
    status: {
      type: String,
      enum: ['completed', 'held', 'voided', 'refunded'],
      default: 'completed',
    },
    // For held carts
    heldAt: {
      type: Date,
      default: null,
    },
    // Staff
    cashierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
  }
);

// Unique invoice number per tenant
saleSchema.index({ tenantId: 1, invoiceNumber: 1 }, { unique: true });
saleSchema.index({ tenantId: 1, branchId: 1, createdAt: -1 });
saleSchema.index({ tenantId: 1, cashierId: 1, createdAt: -1 });
saleSchema.index({ tenantId: 1, customerId: 1 });
saleSchema.index({ tenantId: 1, status: 1 });
saleSchema.index({ tenantId: 1, createdAt: -1 });

// Virtual profit
saleSchema.virtual('grossProfit').get(function () {
  return (this.grandTotal || 0) - (this.taxAmount || 0) - (this.totalCost || 0);
});

saleSchema.set('toJSON', { virtuals: true });
saleSchema.set('toObject', { virtuals: true });

const Sale = mongoose.model('Sale', saleSchema);
export default Sale;

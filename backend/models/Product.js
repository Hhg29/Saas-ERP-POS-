import mongoose from 'mongoose';

const branchStockSchema = new mongoose.Schema(
  {
    branchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Branch',
      required: true,
    },
    quantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    lowStockThreshold: {
      type: Number,
      default: null, // null = use tenant default
      min: 0,
    },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [200, 'Product name cannot exceed 200 characters'],
    },
    sku: {
      type: String,
      required: [true, 'SKU is required'],
      trim: true,
      uppercase: true,
    },
    barcode: {
      type: String,
      trim: true,
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    // Pricing
    costPrice: {
      type: Number,
      required: [true, 'Cost price is required'],
      min: 0,
      default: 0,
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: 0,
    },
    taxPercent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    // Unit of measure
    unit: {
      type: String,
      default: 'pcs',
      trim: true,
    },
    // Branch-wise stock
    stock: [branchStockSchema],
    // Images
    image: {
      type: String,
      default: null,
    },
    // Flags
    isActive: {
      type: Boolean,
      default: true,
    },
    trackInventory: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
productSchema.index({ tenantId: 1, sku: 1 }, { unique: true });
productSchema.index({ tenantId: 1, barcode: 1 }, { sparse: true });
productSchema.index({ tenantId: 1, categoryId: 1 });
productSchema.index({ tenantId: 1, isActive: 1 });
productSchema.index({ tenantId: 1, name: 'text', sku: 'text', barcode: 'text' });

// Virtual: total stock across all branches
productSchema.virtual('totalStock').get(function () {
  if (!this.stock || this.stock.length === 0) return 0;
  return this.stock.reduce((sum, s) => sum + (s.quantity || 0), 0);
});

// Ensure virtuals are included
productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

// Helper: get stock for a specific branch
productSchema.methods.getBranchStock = function (branchId) {
  const entry = this.stock.find(
    (s) => s.branchId.toString() === branchId.toString()
  );
  return entry ? entry.quantity : 0;
};

// Helper: check if low stock for a branch
productSchema.methods.isLowStock = function (branchId, tenantThreshold = 10) {
  const entry = this.stock.find(
    (s) => s.branchId.toString() === branchId.toString()
  );
  if (!entry) return true;
  const threshold =
    entry.lowStockThreshold !== null && entry.lowStockThreshold !== undefined
      ? entry.lowStockThreshold
      : tenantThreshold;
  return entry.quantity <= threshold;
};

const Product = mongoose.model('Product', productSchema);
export default Product;

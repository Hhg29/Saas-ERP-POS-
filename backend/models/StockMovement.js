import mongoose from 'mongoose';

const stockMovementSchema = new mongoose.Schema(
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
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'sale',           // Stock out from POS sale
        'purchase',       // Stock in from PO receive
        'adjustment_in',  // Manual increase
        'adjustment_out', // Manual decrease
        'transfer_in',    // Branch transfer in
        'transfer_out',   // Branch transfer out
        'return',         // Customer return
        'damage',         // Damaged goods
      ],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      // Positive for in, negative for out — or always store absolute + direction via type
    },
    // Absolute quantity change (always positive). Direction determined by type.
    quantityChange: {
      type: Number,
      required: true,
    },
    previousQuantity: {
      type: Number,
      required: true,
    },
    newQuantity: {
      type: Number,
      required: true,
    },
    // Reference documents
    referenceType: {
      type: String,
      enum: ['sale', 'purchase_order', 'adjustment', 'transfer', null],
      default: null,
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    // Cost at the time of movement (for COGS / valuation)
    unitCost: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for reporting and audit
stockMovementSchema.index({ tenantId: 1, branchId: 1, createdAt: -1 });
stockMovementSchema.index({ tenantId: 1, productId: 1, createdAt: -1 });
stockMovementSchema.index({ tenantId: 1, type: 1, createdAt: -1 });
stockMovementSchema.index({ tenantId: 1, referenceType: 1, referenceId: 1 });

const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
export default StockMovement;

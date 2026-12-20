import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema(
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
    category: {
      type: String,
      required: [true, 'Expense category is required'],
      enum: [
        'rent',
        'utilities',
        'salaries',
        'supplies',
        'marketing',
        'maintenance',
        'transport',
        'insurance',
        'taxes',
        'miscellaneous',
        'other',
      ],
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: 0.01,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'card', 'bank_transfer', 'mobile_wallet', 'cheque', 'other'],
      default: 'cash',
    },
    reference: {
      type: String,
      trim: true,
      default: null,
    },
    expenseDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    // Optional attachment / receipt image URL
    attachment: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isRecurring: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

expenseSchema.index({ tenantId: 1, branchId: 1, expenseDate: -1 });
expenseSchema.index({ tenantId: 1, category: 1 });
expenseSchema.index({ tenantId: 1, expenseDate: -1 });
expenseSchema.index({ tenantId: 1, createdBy: 1 });

const Expense = mongoose.model('Expense', expenseSchema);
export default Expense;

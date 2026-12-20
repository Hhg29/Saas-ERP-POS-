import mongoose from 'mongoose';

const tenantSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
      maxlength: [100, 'Business name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    email: {
      type: String,
      required: [true, 'Business email is required'],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    address: {
      street: String,
      city: String,
      state: String,
      country: String,
      zip: String,
    },
    logo: {
      type: String,
      default: null,
    },
    currency: {
      type: String,
      default: 'PKR',
      uppercase: true,
    },
    timezone: {
      type: String,
      default: 'Asia/Karachi',
    },
    taxRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    subscriptionStatus: {
      type: String,
      enum: ['trial', 'active', 'past_due', 'cancelled', 'suspended'],
      default: 'trial',
    },
    subscriptionPlan: {
      type: String,
      enum: ['free', 'starter', 'professional', 'enterprise'],
      default: 'free',
    },
    trialEndsAt: {
      type: Date,
      default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
    },
    settings: {
      receiptHeader: { type: String, default: '' },
      receiptFooter: { type: String, default: 'Thank you for your purchase!' },
      lowStockThreshold: { type: Number, default: 10 },
      enableBarcode: { type: Boolean, default: true },
      enableCustomerCredit: { type: Boolean, default: true },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster lookups
tenantSchema.index({ email: 1 });
tenantSchema.index({ isActive: 1 });

const Tenant = mongoose.model('Tenant', tenantSchema);
export default Tenant;

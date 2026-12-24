import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    street: { type: String, trim: true, default: '' },
    road: { type: String, trim: true, default: '' },
    area: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const logoSchema = new mongoose.Schema(
  {
    url: { type: String, trim: true, default: '' },
    key: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const bankDetailsSchema = new mongoose.Schema(
  {
    bankName: { type: String, trim: true, default: '' },
    branch: { type: String, trim: true, default: '' },
    accountHolderName: { type: String, trim: true, default: '' },
    accountNumber: { type: String, trim: true, default: '' },
    ifscCode: { type: String, trim: true, uppercase: true, default: '' },
  },
  { _id: false }
);

const invoiceSettingsSchema = new mongoose.Schema(
  {
    prefix: { type: String, trim: true, uppercase: true, default: '' },
    defaultTemplate: {
      type: String,
      enum: ['simple', 'gst'],
      default: 'gst',
    },
    currency: { type: String, trim: true, uppercase: true, default: 'INR' },
    showLogo: { type: Boolean, default: false },
  },
  { _id: false }
);

const businessSettingSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'NAYARA_PRIMARY',
      immutable: true,
    },
    businessName: {
      type: String,
      required: [true, 'Business name is required'],
      trim: true,
      default: 'NAYARA Enterprises',
    },
    address: { type: addressSchema, default: () => ({}) },
    mobile: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    pan: { type: String, trim: true, uppercase: true, default: '' },
    gstin: { type: String, trim: true, uppercase: true, default: '' },
    logo: { type: logoSchema, default: () => ({}) },
    bankDetails: { type: bankDetailsSchema, default: () => ({}) },
    invoiceSettings: { type: invoiceSettingsSchema, default: () => ({}) },
    defaultDeclaration: { type: String, trim: true, default: '' },
    defaultTerms: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
    collection: 'businesssettings',
  }
);

businessSettingSchema.index({ singletonKey: 1 }, { unique: true });

export const BusinessSetting = mongoose.model('BusinessSetting', businessSettingSchema);

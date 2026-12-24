import mongoose from 'mongoose';

const intPaiseField = (defaultVal = 0) => ({
  type: Number,
  default: defaultVal,
  validate: {
    validator: (value) => Number.isInteger(value),
    message: 'Amount must be an integer in paise',
  },
});

const nonNegIntPaiseField = (defaultVal = 0) => ({
  type: Number,
  default: defaultVal,
  validate: {
    validator: (value) => Number.isInteger(value) && value >= 0,
    message: 'Amount must be a non-negative integer in paise',
  },
});

const partySnapshotSchema = new mongoose.Schema(
  {
    customerName: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '' },
    pan: { type: String, trim: true, uppercase: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    mobile: { type: String, trim: true, default: '' },
    gstinUin: { type: String, trim: true, uppercase: true, default: '' },
  },
  { _id: false }
);

const businessSnapshotSchema = new mongoose.Schema(
  {
    businessName: { type: String, trim: true, default: '' },
    address: {
      street: { type: String, trim: true, default: '' },
      road: { type: String, trim: true, default: '' },
      area: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      pincode: { type: String, trim: true, default: '' },
    },
    mobile: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    pan: { type: String, trim: true, uppercase: true, default: '' },
    gstin: { type: String, trim: true, uppercase: true, default: '' },
    logo: {
      url: { type: String, trim: true, default: '' },
      key: { type: String, trim: true, default: '' },
    },
    showLogo: { type: Boolean, default: false },
    currency: { type: String, trim: true, uppercase: true, default: 'INR' },
  },
  { _id: false }
);

const bankSnapshotSchema = new mongoose.Schema(
  {
    bankName: { type: String, trim: true, default: '' },
    branch: { type: String, trim: true, default: '' },
    accountHolderName: { type: String, trim: true, default: '' },
    accountNumber: { type: String, trim: true, default: '' },
    ifscCode: { type: String, trim: true, uppercase: true, default: '' },
  },
  { _id: false }
);

const invoiceItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      default: null,
    },
    description: {
      type: String,
      required: [true, 'Item description is required'],
      trim: true,
    },
    hsnSacCode: { type: String, trim: true, default: '' },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0.0001, 'Quantity must be greater than 0'],
    },
    unit: { type: String, trim: true, default: '' },
    unitPricePaise: nonNegIntPaiseField(0),
    discountPaise: nonNegIntPaiseField(0),
    taxableAmountPaise: nonNegIntPaiseField(0),
    gstRate: { type: Number, default: 0, min: 0, max: 100 },
    cgstRate: { type: Number, default: 0, min: 0, max: 100 },
    cgstAmountPaise: nonNegIntPaiseField(0),
    sgstRate: { type: Number, default: 0, min: 0, max: 100 },
    sgstAmountPaise: nonNegIntPaiseField(0),
    igstRate: { type: Number, default: 0, min: 0, max: 100 },
    igstAmountPaise: nonNegIntPaiseField(0),
    lineTotalPaise: nonNegIntPaiseField(0),
  },
  { _id: false }
);

const taxSummarySchema = new mongoose.Schema(
  {
    taxableAmountPaise: nonNegIntPaiseField(0),
    cgstPaise: nonNegIntPaiseField(0),
    sgstPaise: nonNegIntPaiseField(0),
    igstPaise: nonNegIntPaiseField(0),
    totalTaxPaise: nonNegIntPaiseField(0),
  },
  { _id: false }
);

const taxBreakupRowSchema = new mongoose.Schema(
  {
    gstRate: { type: Number, required: true, min: 0, max: 100 },
    taxableAmountPaise: nonNegIntPaiseField(0),
    cgstPaise: nonNegIntPaiseField(0),
    sgstPaise: nonNegIntPaiseField(0),
    igstPaise: nonNegIntPaiseField(0),
    totalTaxPaise: nonNegIntPaiseField(0),
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    // Leave undefined on drafts so the sparse unique index allows multiple drafts
    invoiceNumber: {
      type: String,
      trim: true,
      uppercase: true,
    },
    financialYear: {
      type: String,
      trim: true,
      default: '',
    },
    referenceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    invoiceDate: {
      type: Date,
      required: [true, 'Invoice date is required'],
    },
    dueDate: {
      type: Date,
      default: null,
    },
    invoiceType: {
      type: String,
      enum: ['simple', 'gst'],
      required: [true, 'Invoice type is required'],
    },
    pricingMode: {
      type: String,
      enum: ['exclusive', 'inclusive'],
      default: 'exclusive',
    },
    supplyType: {
      type: String,
      enum: ['intra_state', 'inter_state', null],
      default: null,
    },
    placeOfSupply: {
      type: String,
      trim: true,
      default: '',
    },
    reverseCharge: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['draft', 'issued', 'partially_paid', 'paid', 'cancelled'],
      default: 'draft',
    },
    billTo: { type: partySnapshotSchema, default: () => ({}) },
    shippedTo: { type: partySnapshotSchema, default: () => ({}) },
    sameAsBillTo: { type: Boolean, default: true },
    businessSnapshot: { type: businessSnapshotSchema, default: () => ({}) },
    bankDetailsSnapshot: { type: bankSnapshotSchema, default: () => ({}) },
    declarationSnapshot: { type: String, trim: true, default: '' },
    termsSnapshot: { type: String, trim: true, default: '' },
    items: {
      type: [invoiceItemSchema],
      default: [],
    },
    subtotalPaise: nonNegIntPaiseField(0),
    invoiceDiscountPaise: nonNegIntPaiseField(0),
    taxSummary: { type: taxSummarySchema, default: () => ({}) },
    taxBreakup: { type: [taxBreakupRowSchema], default: [] },
    roundOffPaise: intPaiseField(0),
    grandTotalPaise: nonNegIntPaiseField(0),
    amountPaidPaise: nonNegIntPaiseField(0),
    balanceAmountPaise: nonNegIntPaiseField(0),
    issuedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancellationReason: { type: String, trim: true, default: '' },
  },
  {
    timestamps: true,
    collection: 'invoices',
  }
);

invoiceSchema.index({ invoiceNumber: 1 }, { unique: true, sparse: true });
invoiceSchema.index({ invoiceDate: -1 });
invoiceSchema.index({ status: 1 });
invoiceSchema.index({ invoiceType: 1 });
invoiceSchema.index({ 'billTo.customerName': 1 });

export const Invoice = mongoose.model('Invoice', invoiceSchema);

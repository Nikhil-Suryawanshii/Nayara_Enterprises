import mongoose from 'mongoose';

const nonNegInt = {
  validator: (value) => Number.isInteger(value) && value >= 0,
  message: 'Value must be a non-negative integer',
};

const invoiceCreditBalanceSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessSetting',
      required: [true, 'businessId is required'],
    },
    totalGrantedCredits: {
      type: Number,
      default: 0,
      validate: nonNegInt,
    },
    totalPurchasedCredits: {
      type: Number,
      default: 0,
      validate: nonNegInt,
    },
    totalUsedCredits: {
      type: Number,
      default: 0,
      validate: nonNegInt,
    },
    availableCredits: {
      type: Number,
      default: 0,
      validate: nonNegInt,
    },
    lowCreditThreshold: {
      type: Number,
      default: 2,
      validate: nonNegInt,
    },
    lastPurchaseAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'invoicecreditbalances',
  }
);

invoiceCreditBalanceSchema.index({ businessId: 1 }, { unique: true });

export const InvoiceCreditBalance = mongoose.model(
  'InvoiceCreditBalance',
  invoiceCreditBalanceSchema
);

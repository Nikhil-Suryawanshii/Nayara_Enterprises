import mongoose from 'mongoose';

const nonNegInt = {
  validator: (value) => Number.isInteger(value) && value >= 0,
  message: 'Balance must be a non-negative integer',
};

const creditLedgerSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessSetting',
      required: [true, 'businessId is required'],
    },
    entryType: {
      type: String,
      enum: ['INITIAL_GRANT', 'INVOICE_CONSUMED', 'CREDIT_PURCHASE_APPROVED', 'ADMIN_ADJUSTMENT'],
      required: [true, 'entryType is required'],
    },
    direction: {
      type: String,
      enum: ['credit', 'debit'],
      required: [true, 'direction is required'],
    },
    credits: {
      type: Number,
      required: [true, 'credits is required'],
      validate: {
        validator: (value) => Number.isInteger(value) && value > 0,
        message: 'Credits must be a positive integer',
      },
    },
    balanceBefore: {
      type: Number,
      required: [true, 'balanceBefore is required'],
      validate: nonNegInt,
    },
    balanceAfter: {
      type: Number,
      required: [true, 'balanceAfter is required'],
      validate: nonNegInt,
    },
    referenceType: {
      type: String,
      enum: ['grant', 'invoice', 'payment_request', 'manual'],
      required: [true, 'referenceType is required'],
    },
    referenceId: {
      type: String,
      required: [true, 'referenceId is required'],
      trim: true,
    },
    invoiceNumber: {
      type: String,
      trim: true,
      default: '',
    },
    idempotencyKey: {
      type: String,
      required: [true, 'idempotencyKey is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500],
      default: '',
    },
  },
  {
    timestamps: true,
    collection: 'creditledgers',
  }
);

creditLedgerSchema.index({ idempotencyKey: 1 }, { unique: true });
creditLedgerSchema.index({ businessId: 1, createdAt: -1 });
creditLedgerSchema.index({ businessId: 1, entryType: 1, createdAt: -1 });

export const CreditLedger = mongoose.model('CreditLedger', creditLedgerSchema);

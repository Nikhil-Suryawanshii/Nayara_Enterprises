import mongoose from 'mongoose';

const creditPaymentRequestSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BusinessSetting',
      required: [true, 'businessId is required'],
    },
    requestId: {
      type: String,
      required: [true, 'requestId is required'],
      trim: true,
      uppercase: true,
    },
    packageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CreditPackage',
      required: [true, 'packageId is required'],
    },
    // Frozen package snapshot (credit points only — no price/amount stored on client requests)
    packageName: {
      type: String,
      required: [true, 'packageName is required'],
      trim: true,
    },
    credits: {
      type: Number,
      required: [true, 'credits is required'],
      validate: {
        validator: (value) => Number.isInteger(value) && value > 0,
        message: 'Credits must be a positive integer',
      },
    },
    paymentMethod: {
      type: String,
      enum: ['upi'],
      default: 'upi',
    },
    utrNumber: {
      type: String,
      required: [true, 'UTR / transaction reference number is required'],
      trim: true,
      uppercase: true,
      maxlength: [80, 'UTR number cannot exceed 80 characters'],
    },
    payerUpiId: {
      type: String,
      trim: true,
      maxlength: [120, 'Payer UPI ID cannot exceed 120 characters'],
      default: '',
    },
    paymentDate: {
      type: Date,
      required: [true, 'Payment date is required'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    screenshotUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Screenshot URL cannot exceed 500 characters'],
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
      default: '',
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: String,
      trim: true,
      maxlength: [100],
      default: '',
    },
    // Idempotency lock — prevents double-crediting even under concurrent approve requests
    creditsActivated: {
      type: Boolean,
      default: false,
    },
    activatedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    collection: 'creditpaymentrequests',
  }
);

creditPaymentRequestSchema.index({ requestId: 1 }, { unique: true });
creditPaymentRequestSchema.index({ utrNumber: 1 }, { unique: true });
creditPaymentRequestSchema.index({ businessId: 1, createdAt: -1 });
creditPaymentRequestSchema.index({ status: 1, createdAt: -1 });

export const CreditPaymentRequest = mongoose.model(
  'CreditPaymentRequest',
  creditPaymentRequestSchema
);

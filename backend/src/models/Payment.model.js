import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      required: [true, 'Invoice ID is required'],
    },
    amountPaise: {
      type: Number,
      required: [true, 'Payment amount (in paise) is required'],
      validate: {
        validator: (value) => Number.isInteger(value) && value > 0,
        message: 'Payment amount must be a positive integer in paise',
      },
    },
    paymentMode: {
      type: String,
      enum: ['cash', 'upi', 'bank_transfer', 'cheque', 'card', 'other'],
      required: [true, 'Payment mode is required'],
    },
    transactionRef: {
      type: String,
      trim: true,
      maxlength: [100, 'Transaction reference cannot exceed 100 characters'],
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
    status: {
      type: String,
      enum: ['completed', 'reversed'],
      default: 'completed',
    },
  },
  {
    timestamps: true,
    collection: 'payments',
  }
);

paymentSchema.index({ invoiceId: 1 });
paymentSchema.index({ paymentDate: -1 });
paymentSchema.index({ paymentMode: 1 });

export const Payment = mongoose.model('Payment', paymentSchema);

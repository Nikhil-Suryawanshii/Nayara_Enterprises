import mongoose from 'mongoose';

const invoiceSequenceSchema = new mongoose.Schema(
  {
    financialYear: {
      type: String,
      required: [true, 'Financial year is required'],
      trim: true,
      match: [/^\d{4}-\d{2}$/, 'Financial year must follow YYYY-YY format (e.g., 2026-27)'],
    },
    prefix: {
      type: String,
      required: [true, 'Invoice prefix is required'],
      trim: true,
      uppercase: true,
      maxlength: [20, 'Prefix cannot exceed 20 characters'],
    },
    currentNumber: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: (value) => Number.isInteger(value) && value >= 0,
        message: 'currentNumber must be a non-negative integer',
      },
    },
  },
  {
    timestamps: true,
    collection: 'invoicesequences',
  }
);

invoiceSequenceSchema.index({ financialYear: 1, prefix: 1 }, { unique: true });

export const InvoiceSequence = mongoose.model('InvoiceSequence', invoiceSequenceSchema);

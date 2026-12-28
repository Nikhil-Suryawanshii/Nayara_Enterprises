import mongoose from 'mongoose';

const creditPackageSchema = new mongoose.Schema(
  {
    packageCode: {
      type: String,
      required: [true, 'Package code is required'],
      trim: true,
      uppercase: true,
      maxlength: [40, 'Package code cannot exceed 40 characters'],
    },
    packageName: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
      maxlength: [120, 'Package name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    credits: {
      type: Number,
      required: [true, 'Credits count is required'],
      validate: {
        validator: (value) => Number.isInteger(value) && value > 0,
        message: 'Credits must be a positive integer',
      },
    },
    displayOrder: {
      type: Number,
      default: 1,
      validate: {
        validator: (value) => Number.isInteger(value) && value >= 0,
        message: 'displayOrder must be a non-negative integer',
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'creditpackages',
  }
);

creditPackageSchema.index({ packageCode: 1 }, { unique: true });
creditPackageSchema.index({ isActive: 1, displayOrder: 1 });

export const CreditPackage = mongoose.model('CreditPackage', creditPackageSchema);

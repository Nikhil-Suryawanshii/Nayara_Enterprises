import mongoose from 'mongoose';

const nonNegativeInteger = {
  validator: (value) => value === undefined || value === null || (Number.isInteger(value) && value >= 0),
  message: 'Amount must be a non-negative integer in paise',
};

const productSchema = new mongoose.Schema(
  {
    productName: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true,
      maxlength: [200, 'Product name cannot exceed 200 characters'],
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    hsnSacCode: {
      type: String,
      trim: true,
      maxlength: [20, 'HSN/SAC code cannot exceed 20 characters'],
      default: '',
    },
    unit: {
      type: String,
      trim: true,
      maxlength: [30, 'Unit cannot exceed 30 characters'],
      default: '',
    },
    purchasePricePaise: {
      type: Number,
      default: null,
      validate: nonNegativeInteger,
    },
    sellingPricePaise: {
      type: Number,
      required: [true, 'Selling price (in paise) is required'],
      validate: {
        validator: (value) => Number.isInteger(value) && value >= 0,
        message: 'Selling price must be a non-negative integer in paise',
      },
    },
    gstRate: {
      type: Number,
      default: null,
      min: [0, 'GST rate cannot be negative'],
      max: [100, 'GST rate cannot exceed 100%'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'products',
  }
);

productSchema.index({ productName: 1 });
productSchema.index({ categoryId: 1 });
productSchema.index({ hsnSacCode: 1 });
productSchema.index({ isActive: 1 });

export const Product = mongoose.model('Product', productSchema);

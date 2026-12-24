import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    categoryName: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: [100, 'Category name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'categories',
  }
);

// Case-insensitive unique category name
categorySchema.index(
  { categoryName: 1 },
  { unique: true, collation: { locale: 'en', strength: 2 } }
);
categorySchema.index({ isActive: 1 });

export const Category = mongoose.model('Category', categorySchema);

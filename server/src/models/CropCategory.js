import mongoose from 'mongoose';

export const CATEGORY_SOURCES = ['admin', 'reference', 'unknown'];

const cropCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      unique: true,
      maxlength: [60, 'Category name cannot exceed 60 characters'],
    },
    categorySource: {
      type: String,
      enum: { values: CATEGORY_SOURCES, message: 'Please select a valid category source' },
      default: 'admin',
    },
  },
  {
    timestamps: true,
  }
);

cropCategorySchema.index({ name: 1 });

const CropCategory = mongoose.model('CropCategory', cropCategorySchema, 'crop_categories');

export default CropCategory;

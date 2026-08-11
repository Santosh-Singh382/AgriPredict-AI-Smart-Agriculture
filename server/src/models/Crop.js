import mongoose from 'mongoose';

export const CROP_CATEGORIES = [
  'Cereals',
  'Pulses',
  'Oilseeds',
  'Vegetables',
  'Fruits',
  'Spices',
  'Cash Crops',
  'Others',
];

export const SEASONS = ['Kharif', 'Rabi', 'Zaid', 'Year-round', 'Year Round', 'All Seasons', 'unknown'];

export const UNITS = ['Quintal', 'Kilogram', 'Tonne', 'Bag', 'Dozen', '100 Count'];

export const RESOURCE_STATUSES = ['active', 'inactive'];

export const CATEGORY_SOURCES = ['admin', 'reference', 'unknown'];

export const SEASON_SOURCES = ['government', 'admin', 'reference', 'unknown'];

const cropSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Crop name is required'],
      trim: true,
      maxlength: [100, 'Crop name cannot exceed 100 characters'],
    },
    normalizedName: {
      type: String,
      trim: true,
      lowercase: true,
      index: true,
      default: '',
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    scientificName: {
      type: String,
      trim: true,
      maxlength: [150, 'Scientific name cannot exceed 150 characters'],
      default: '',
    },
    category: {
      type: String,
      trim: true,
      maxlength: [60, 'Category cannot exceed 60 characters'],
      default: '',
    },
    categorySource: {
      type: String,
      enum: { values: CATEGORY_SOURCES, message: 'Please select a valid category source' },
      default: 'unknown',
    },
    variety: {
      type: String,
      trim: true,
      maxlength: [100, 'Variety cannot exceed 100 characters'],
      default: '',
    },
    varieties: {
      type: [String],
      default: [],
    },
    season: {
      type: String,
      enum: { values: SEASONS, message: 'Please select a valid season' },
      default: 'unknown',
    },
    seasonSource: {
      type: String,
      enum: { values: SEASON_SOURCES, message: 'Please select a valid season source' },
      default: 'unknown',
    },
    source: {
      type: String,
      trim: true,
      maxlength: [120, 'Source cannot exceed 120 characters'],
      default: '',
    },
    sourceDataset: {
      type: String,
      trim: true,
      maxlength: [200, 'Source dataset cannot exceed 200 characters'],
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },
    image: { type: String, default: '' },
    imageProvider: {
      type: String,
      enum: { values: ['local', 'cloudinary'], message: 'Unknown image provider' },
      default: 'local',
    },
    imagePublicId: { type: String, default: '' },
    expectedHarvestDuration: {
      type: Number,
      min: [0, 'Expected harvest duration cannot be negative'],
      default: 0,
    },
    averageYield: {
      type: Number,
      min: [0, 'Average yield cannot be negative'],
      default: 0,
    },
    unit: {
      type: String,
      enum: { values: UNITS, message: 'Please select a valid unit' },
      default: 'Quintal',
    },
    status: {
      type: String,
      enum: { values: RESOURCE_STATUSES, message: 'Status must be active or inactive' },
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

cropSchema.index({ name: 1 });
cropSchema.index({ category: 1 });
cropSchema.index({ season: 1 });
cropSchema.index({ status: 1 });
cropSchema.index({ source: 1 });
cropSchema.index({ name: 'text', scientificName: 'text', variety: 'text', varieties: 'text' });

function computeNormalizedName(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

cropSchema.pre('save', function (next) {
  if (this.isModified('name')) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    this.normalizedName = computeNormalizedName(this.name);
  }
  next();
});

cropSchema.pre('findOneAndUpdate', function (next) {
  const update = this.getUpdate();
  if (update && update.name) {
    update.slug = update.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    update.normalizedName = computeNormalizedName(update.name);
  }
  next();
});

const Crop = mongoose.model('Crop', cropSchema);

export default Crop;

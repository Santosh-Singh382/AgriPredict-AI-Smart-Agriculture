import mongoose from 'mongoose';
import { RESOURCE_STATUSES } from './Crop.js';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const marketSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Market name is required'],
      trim: true,
      maxlength: [120, 'Market name cannot exceed 120 characters'],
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
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      maxlength: [60, 'State cannot exceed 60 characters'],
    },
    district: {
      type: String,
      required: [true, 'District is required'],
      trim: true,
      maxlength: [60, 'District cannot exceed 60 characters'],
    },
    city: {
      type: String,
      trim: true,
      maxlength: [60, 'City cannot exceed 60 characters'],
      default: '',
    },
    address: {
      type: String,
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
      default: '',
    },
    latitude: {
      type: Number,
      min: [-90, 'Latitude must be between -90 and 90'],
      max: [90, 'Latitude must be between -90 and 90'],
      default: null,
    },
    longitude: {
      type: Number,
      min: [-180, 'Longitude must be between -180 and 180'],
      max: [180, 'Longitude must be between -180 and 180'],
      default: null,
    },
    contactNumber: {
      type: String,
      trim: true,
      match: [/^$|^\+?[1-9]\d{9,14}$/, 'Please provide a valid contact number'],
      default: '',
    },
    workingDays: {
      type: String,
      trim: true,
      maxlength: [100, 'Working days cannot exceed 100 characters'],
      default: 'Monday - Saturday',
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
    openingTime: {
      type: String,
      match: [TIME_PATTERN, 'Opening time must be in HH:MM format (24-hour)'],
      default: '06:00',
    },
    closingTime: {
      type: String,
      match: [TIME_PATTERN, 'Closing time must be in HH:MM format (24-hour)'],
      default: '18:00',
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

marketSchema.index({ state: 1, district: 1, normalizedName: 1 }, { unique: true });
marketSchema.index({ status: 1 });
marketSchema.index({ source: 1 });
marketSchema.index({ name: 'text', city: 'text', district: 'text', state: 'text' });

function computeNormalizedName(value) {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function computeSlug(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildSlug(name, state, district) {
  return [name, state, district].map(computeSlug).filter(Boolean).join('-');
}

marketSchema.pre('save', function (next) {
  if (this.isModified('name') || this.isModified('state') || this.isModified('district')) {
    this.slug = buildSlug(this.name, this.state, this.district);
    this.normalizedName = computeNormalizedName(this.name);
  }
  next();
});

marketSchema.pre('findOneAndUpdate', function (next) {
  const update = this.getUpdate();
  if (update && (update.name || update.state || update.district)) {
    update.slug = buildSlug(
      update.name || update.$set?.name,
      update.state || update.$set?.state,
      update.district || update.$set?.district
    );
    if (update.name || update.$set?.name) {
      update.normalizedName = computeNormalizedName(update.name || update.$set?.name);
    }
  }
  next();
});

const Market = mongoose.model('Market', marketSchema);

export default Market;

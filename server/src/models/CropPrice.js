import mongoose from 'mongoose';
import { UNITS } from './Crop.js';

const priceSchema = new mongoose.Schema(
  {
    crop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Crop',
      required: [true, 'Crop is required'],
      alias: 'cropId',
    },
    commodity: {
      type: String,
      trim: true,
      maxlength: [100, 'Commodity name cannot exceed 100 characters'],
      default: '',
    },
    variety: {
      type: String,
      trim: true,
      maxlength: [100, 'Variety cannot exceed 100 characters'],
      default: null,
    },
    market: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Market',
      required: [true, 'Market is required'],
      alias: 'marketId',
    },
    marketName: {
      type: String,
      trim: true,
      maxlength: [120, 'Market name cannot exceed 120 characters'],
      default: '',
    },
    state: {
      type: String,
      trim: true,
      maxlength: [60, 'State cannot exceed 60 characters'],
      default: '',
    },
    district: {
      type: String,
      trim: true,
      maxlength: [60, 'District cannot exceed 60 characters'],
      default: '',
    },
    date: {
      type: Date,
      required: [true, 'Price date is required'],
      alias: 'arrivalDate',
    },
    minPrice: {
      type: Number,
      required: [true, 'Minimum price is required'],
      min: [0, 'Minimum price cannot be negative'],
    },
    maxPrice: {
      type: Number,
      required: [true, 'Maximum price is required'],
      min: [0, 'Maximum price cannot be negative'],
    },
    modalPrice: {
      type: Number,
      required: [true, 'Modal price is required'],
      min: [0, 'Modal price cannot be negative'],
    },
    unit: {
      type: String,
      enum: { values: UNITS, message: 'Please select a valid unit' },
      default: 'Quintal',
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
    sourceRecordId: {
      type: String,
      trim: true,
      default: null,
    },
    importRunId: {
      type: String,
      trim: true,
      default: null,
    },
    dedupKey: {
      type: String,
      trim: true,
      default: null,
    },
    originalState: { type: String, default: '' },
    originalDistrict: { type: String, default: '' },
    originalMarket: { type: String, default: '' },
    originalCommodity: { type: String, default: '' },
    originalVariety: { type: String, default: '' },
    remarks: {
      type: String,
      trim: true,
      maxlength: [500, 'Remarks cannot exceed 500 characters'],
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

priceSchema.index({ date: -1 });
priceSchema.index({ crop: 1, date: -1 });
priceSchema.index({ market: 1, date: -1 });
priceSchema.index({ commodity: 1, date: -1 });
priceSchema.index({ state: 1, district: 1, marketName: 1, commodity: 1, date: -1 });
priceSchema.index({ dedupKey: 1 }, { unique: true, sparse: true });

const CropPrice = mongoose.model('CropPrice', priceSchema, 'crop_prices');

export default CropPrice;

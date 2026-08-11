import mongoose from 'mongoose';

export const TRENDS = ['UP', 'DOWN', 'STABLE'];

const forecastItemSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    predictedPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const predictionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
      index: true,
    },
    crop: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Crop',
      required: [true, 'Crop is required'],
    },
    market: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Market',
      required: [true, 'Market is required'],
    },
    cropName: { type: String, trim: true, default: '' },
    marketName: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    district: { type: String, trim: true, default: '' },
    predictionDate: {
      type: Date,
      required: [true, 'Prediction date is required'],
    },
    predictedPrice: {
      type: Number,
      required: [true, 'Predicted price is required'],
      min: [0, 'Predicted price cannot be negative'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'Quintal',
    },
    trend: {
      type: String,
      enum: { values: TRENDS, message: 'Trend must be UP, DOWN or STABLE' },
      default: 'STABLE',
    },
    reliabilityScore: {
      type: Number,
      min: [0, 'Reliability score cannot be negative'],
      max: [1, 'Reliability score cannot exceed 1'],
      default: 0,
    },
    modelName: { type: String, trim: true, default: '' },
    modelVersion: { type: String, trim: true, default: '' },
    recentAverage: { type: Number, default: null },
    expectedRange: {
      type: { low: Number, high: Number },
      default: null,
    },
    historyAvailable: { type: Number, default: 0 },
    forecastDays: { type: Number, default: 0 },
    forecast: { type: [forecastItemSchema], default: [] },
    // Best-effort weather context captured at prediction time (real data only).
    weatherSnapshot: {
      type: {
        temperature: Number,
        humidity: Number,
        rainfall: Number,
        windSpeed: Number,
        rainProbability: Number,
        condition: String,
      },
      default: null,
    },
    weatherRiskLevel: { type: String, trim: true, default: '' },
    weatherSummary: { type: String, trim: true, default: '' },
    actualPrice: { type: Number, default: null },
    actualError: { type: Number, default: null },
    errorUpdatedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

predictionSchema.index({ user: 1, createdAt: -1 });
predictionSchema.index({ crop: 1, createdAt: -1 });
predictionSchema.index({ market: 1, createdAt: -1 });
predictionSchema.index({ predictionDate: -1 });
predictionSchema.index({ state: 1, district: 1 });

const Prediction = mongoose.model('Prediction', predictionSchema);

export default Prediction;

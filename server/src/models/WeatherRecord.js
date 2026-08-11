import mongoose from 'mongoose';

const weatherRecordSchema = new mongoose.Schema(
  {
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      index: true,
    },
    state: {
      type: String,
      required: [true, 'State is required'],
      trim: true,
      index: true,
    },
    district: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    market: {
      type: String,
      trim: true,
      default: '',
      index: true,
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
    // Kind of record: current | forecast | historical
    kind: {
      type: String,
      enum: { values: ['current', 'forecast', 'historical'], message: 'Unknown weather record kind' },
      required: true,
      default: 'current',
      index: true,
    },
    observedAt: {
      type: Date,
      required: true,
      index: true,
    },
    // Forecast/aggregate target date (YYYY-MM-DD). Null for current weather.
    forecastDate: {
      type: String,
      trim: true,
      default: null,
      index: true,
    },
    temperature: { type: Number, default: null },
    minTemperature: { type: Number, default: null },
    maxTemperature: { type: Number, default: null },
    humidity: { type: Number, default: null },
    rainfall: { type: Number, default: null },
    precipitationProbability: { type: Number, default: null },
    windSpeed: { type: Number, default: null },
    condition: { type: String, trim: true, default: '' },
    source: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Composite uniqueness: one stored snapshot per location/kind/day so repeated
// cache writes upsert instead of duplicating rows.
weatherRecordSchema.index(
  { location: 1, kind: 1, forecastDate: 1 },
  { unique: true }
);

// Cache expiry: current weather expires after the configured TTL (kept in
// seconds; TTL indexes are applied in the service layer with the exact
// configured value). A long-lived TTL of 180 days prevents unbounded growth.
weatherRecordSchema.index({ createdAt: 1 }, { expireAfterSeconds: 15552000 });

const WeatherRecord = mongoose.model('WeatherRecord', weatherRecordSchema);

export default WeatherRecord;

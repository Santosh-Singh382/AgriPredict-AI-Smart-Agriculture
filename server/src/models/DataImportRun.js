import mongoose from 'mongoose';

export const IMPORT_RUN_STATUSES = ['running', 'completed', 'failed'];

const dataImportRunSchema = new mongoose.Schema(
  {
    runId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    source: {
      type: String,
      trim: true,
      default: 'data.gov.in',
    },
    datasetName: {
      type: String,
      trim: true,
      default: '',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: { values: IMPORT_RUN_STATUSES, message: 'Please select a valid import run status' },
      default: 'running',
    },
    recordsFetched: { type: Number, default: 0 },
    recordsInserted: { type: Number, default: 0 },
    recordsUpdated: { type: Number, default: 0 },
    recordsSkipped: { type: Number, default: 0 },
    recordsInvalid: { type: Number, default: 0 },
    statesFound: { type: [String], default: [] },
    marketsFound: { type: Number, default: 0 },
    cropsFound: { type: Number, default: 0 },
    dateFrom: { type: Date, default: null },
    dateTo: { type: Date, default: null },
    errorMessage: { type: String, default: '' },
  },
  {
    timestamps: true,
  }
);

dataImportRunSchema.index({ status: 1 });
dataImportRunSchema.index({ startedAt: -1 });

const DataImportRun = mongoose.model('DataImportRun', dataImportRunSchema, 'data_import_runs');

export default DataImportRun;

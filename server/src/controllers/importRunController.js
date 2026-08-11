import DataImportRun from '../models/DataImportRun.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { getPagination } from '../utils/pagination.js';

export const getAllImportRuns = asyncHandler(async (req, res) => {
  const { status = '' } = req.query;
  const { page, limit, skip } = getPagination(req, 20);

  const query = {};
  if (status === 'running' || status === 'completed' || status === 'failed') query.status = status;

  const [runs, total] = await Promise.all([
    DataImportRun.find(query).sort({ startedAt: -1 }).skip(skip).limit(limit),
    DataImportRun.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      runs: runs.map(serializeRun),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

export const getImportRunById = asyncHandler(async (req, res) => {
  const run = await DataImportRun.findOne({ runId: req.params.id });
  if (!run) {
    throw new AppError('Import run not found.', 404);
  }
  res.json({ success: true, data: { run: serializeRun(run) } });
});

function serializeRun(run) {
  return {
    id: run._id.toString(),
    runId: run.runId,
    source: run.source,
    datasetName: run.datasetName,
    status: run.status,
    startedAt: run.startedAt,
    completedAt: run.completedAt,
    recordsFetched: run.recordsFetched,
    recordsInserted: run.recordsInserted,
    recordsUpdated: run.recordsUpdated,
    recordsSkipped: run.recordsSkipped,
    recordsInvalid: run.recordsInvalid,
    statesFound: run.statesFound,
    marketsFound: run.marketsFound,
    cropsFound: run.cropsFound,
    dateFrom: run.dateFrom,
    dateTo: run.dateTo,
    errorMessage: run.errorMessage || '',
    createdAt: run.createdAt,
  };
}

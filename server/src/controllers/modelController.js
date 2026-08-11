import Prediction from '../models/Prediction.js';
import CropPrice from '../models/CropPrice.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { serializePrediction } from '../utils/serializers.js';
import { mlHealth, mlModelInfo, mlRetrain } from '../utils/mlService.js';

export const getModelInfo = asyncHandler(async (req, res) => {
  let health = null;
  try {
    health = await mlHealth();
  } catch {
    health = null;
  }

  let info = null;
  let error = null;
  try {
    info = await mlModelInfo();
  } catch (err) {
    error = err.message;
  }

  res.json({
    success: true,
    data: {
      mlServiceAvailable: Boolean(health),
      health,
      model: info,
      modelError: error,
    },
  });
});

export const retrainModel = asyncHandler(async (req, res) => {
  if (!process.env.ML_SERVICE_API_KEY) {
    throw new AppError(
      'ML_SERVICE_API_KEY is not configured on the server. Configure it to enable remote retraining.',
      503
    );
  }

  const result = await mlRetrain();
  res.json({
    success: true,
    message: 'Model retraining completed successfully.',
    data: { metadata: result?.data || result },
  });
});

export const getModelStats = asyncHandler(async (req, res) => {
  const now = new Date();

  const [totalPredictions, lastPrediction, reconciled, actualErrorAgg, totalPrices] =
    await Promise.all([
      Prediction.countDocuments(),
      Prediction.findOne().sort({ createdAt: -1 }).select('crop cropName marketName predictedPrice trend createdAt'),
      Prediction.countDocuments({ actualPrice: { $ne: null } }),
      Prediction.aggregate([
        { $match: { actualError: { $ne: null } } },
        {
          $group: {
            _id: null,
            avgAbsoluteError: { $avg: '$actualError' },
            maxAbsoluteError: { $max: '$actualError' },
          },
        },
      ]),
      CropPrice.countDocuments(),
    ]);

  const errorStats = actualErrorAgg[0] || null;

  const last30Days = new Date(now);
  last30Days.setDate(last30Days.getDate() - 30);
  const last30 = await Prediction.aggregate([
    { $match: { createdAt: { $gte: last30Days } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const predictionHistory = await Prediction.find()
    .populate([{ path: 'crop', select: 'name' }, { path: 'market', select: 'name' }])
    .sort({ createdAt: -1 })
    .limit(20);

  res.json({
    success: true,
    data: {
      totals: {
        totalPredictions,
        totalPrices,
        reconciledPredictions: reconciled,
        unresolvedPredictions: Math.max(0, totalPredictions - reconciled),
      },
      errorStats,
      lastPrediction: lastPrediction ? serializePrediction(lastPrediction) : null,
      recentPredictions: predictionHistory.map(serializePrediction),
      dailyCounts: last30.map((item) => ({ date: item._id, count: item.count })),
    },
  });
});

import Crop from '../models/Crop.js';
import Market from '../models/Market.js';
import CropPrice from '../models/CropPrice.js';
import Prediction from '../models/Prediction.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { getPagination } from '../utils/pagination.js';
import { serializePrediction } from '../utils/serializers.js';
import { mlPredict, mlForecast } from '../utils/mlService.js';
import { env } from '../config/env.js';
import { startOfDay, endOfDay } from '../utils/dateRange.js';

const PREDICTION_POPULATE = [
  { path: 'crop', select: 'name' },
  { path: 'market', select: 'name' },
];

const historyItem = (price) => ({
  date: new Date(price.date).toISOString().slice(0, 10),
  minPrice: price.minPrice,
  maxPrice: price.maxPrice,
  modalPrice: price.modalPrice,
  unit: price.unit || 'Quintal',
});

async function resolveCropMarket(cropId, marketId) {
  const [crop, market] = await Promise.all([
    Crop.findById(cropId).select('name unit'),
    Market.findById(marketId).select('name state district'),
  ]);
  if (!crop) throw new AppError('Selected crop does not exist.', 400);
  if (!market) throw new AppError('Selected market does not exist.', 400);
  return { crop, market };
}

async function fetchHistory(cropId, marketId) {
  return CropPrice.find({ crop: cropId, market: marketId })
    .sort({ date: 1, createdAt: 1 })
    .lean();
}

/**
 * Best-effort weather context capture (Part M). Real weather + crop impact
 * only — never fabricated. Failures are ignored so a prediction is never
 * blocked by weather availability.
 */
async function fetchWeatherContext(cropName, market) {
  try {
    const [{ getCurrentWeather }, { computeCropImpact, loadWeatherRules }] = await Promise.all([
      import('../services/weather/weatherService.js'),
      import('../utils/weatherRules.js'),
    ]);
    const current = await getCurrentWeather({
      state: market.state,
      district: market.district,
      market: market.name,
    });
    const { cropRules } = await loadWeatherRules();
    const impact = computeCropImpact(cropName, current.weather, cropRules);
    return {
      weatherSnapshot: {
        temperature: current.weather.temperature ?? null,
        humidity: current.weather.humidity ?? null,
        rainfall: current.weather.rainfall ?? null,
        windSpeed: current.weather.windSpeed ?? null,
        rainProbability: current.weather.precipitationProbability ?? null,
        condition: current.weather.condition || '',
      },
      weatherRiskLevel: impact.riskLevel || '',
      weatherSummary: impact.summary || '',
    };
  } catch {
    return null;
  }
}

function assertEnoughHistory(history) {
  if (history.length < env.mlService.minHistory) {
    throw new AppError(
      `Insufficient historical data to generate a reliable prediction. ` +
        `Only ${history.length} price records are available for this crop/market; ` +
        `at least ${env.mlService.minHistory} are required.`,
      422
    );
  }
}

const toRangeObject = (range) => {
  if (!range) return null;
  if (Array.isArray(range)) {
    const [low, high] = range;
    return { low: Number(low) || 0, high: Number(high) || 0 };
  }
  return { low: Number(range.low) || 0, high: Number(range.high) || 0 };
};

async function persistPrediction({
  user,
  crop,
  market,
  cropName,
  marketName,
  state,
  district,
  predictionDate,
  predictedPrice,
  unit,
  trend,
  reliabilityScore,
  modelName,
  modelVersion,
  recentAverage,
  expectedRange,
  historyAvailable,
  forecastDays = 0,
  forecast = [],
}) {
  return Prediction.create({
    user,
    crop: crop._id,
    market: market._id,
    cropName,
    marketName,
    state,
    district,
    predictionDate,
    predictedPrice,
    unit,
    trend,
    reliabilityScore,
    modelName,
    modelVersion,
    recentAverage,
    expectedRange,
    historyAvailable,
    forecastDays,
    forecast,
  });
}

export const predictPrice = asyncHandler(async (req, res) => {
  const { crop: cropId, market: marketId, date, unit } = req.body;
  const { crop, market } = await resolveCropMarket(cropId, marketId);

  const targetDate = new Date(date);
  if (Number.isNaN(targetDate.getTime())) {
    throw new AppError('Please provide a valid prediction date.', 400);
  }

  const unitValue = unit || crop.unit || 'Quintal';
  const history = await fetchHistory(cropId, marketId);
  assertEnoughHistory(history);

  const result = await mlPredict({
    crop: crop.name,
    market: market.name,
    state: market.state,
    district: market.district,
    date: targetDate.toISOString().slice(0, 10),
    unit: unitValue,
    history: history.map(historyItem),
  });

  const prediction = result?.prediction;
  if (!prediction) {
    throw new AppError('The prediction service returned an unexpected response.', 502);
  }

  const stored = await persistPrediction({
    user: req.user._id,
    crop,
    market,
    cropName: crop.name,
    marketName: market.name,
    state: market.state,
    district: market.district,
    predictionDate: targetDate,
    predictedPrice: prediction.predictedPrice,
    unit: prediction.unit || unitValue,
    trend: prediction.trend,
    reliabilityScore: prediction.reliabilityScore,
    modelName: prediction.modelName,
    modelVersion: prediction.modelVersion,
    recentAverage: prediction.recentAverage ?? null,
    expectedRange: toRangeObject(prediction.expectedRange),
    historyAvailable: prediction.historyAvailable ?? history.length,
  });

  const weatherContext = await fetchWeatherContext(crop.name, market);
  if (weatherContext) {
    stored.weatherSnapshot = weatherContext.weatherSnapshot;
    stored.weatherRiskLevel = weatherContext.weatherRiskLevel;
    stored.weatherSummary = weatherContext.weatherSummary;
    await stored.save();
  }

  res.status(201).json({
    success: true,
    message: 'Price prediction generated successfully.',
    data: {
      prediction: serializePrediction(stored),
      weather: weatherContext?.weatherSnapshot ?? null,
      weatherImpact: weatherContext
        ? { riskLevel: weatherContext.weatherRiskLevel, summary: weatherContext.weatherSummary }
        : null,
      model: { name: prediction.modelName, version: prediction.modelVersion },
      result: {
        trend: prediction.trend,
        reliabilityScore: prediction.reliabilityScore,
        recentAverage: prediction.recentAverage ?? null,
        expectedRange: prediction.expectedRange || null,
        historyAvailable: prediction.historyAvailable ?? history.length,
        modelName: prediction.modelName,
        modelVersion: prediction.modelVersion,
      },
    },
  });
});

export const forecastPrice = asyncHandler(async (req, res) => {
  const { crop: cropId, market: marketId, startDate, days, unit } = req.body;
  const { crop, market } = await resolveCropMarket(cropId, marketId);

  const targetDate = new Date(startDate);
  if (Number.isNaN(targetDate.getTime())) {
    throw new AppError('Please provide a valid forecast start date.', 400);
  }

  const unitValue = unit || crop.unit || 'Quintal';
  const history = await fetchHistory(cropId, marketId);
  assertEnoughHistory(history);

  const result = await mlForecast({
    crop: crop.name,
    market: market.name,
    state: market.state,
    district: market.district,
    startDate: targetDate.toISOString().slice(0, 10),
    days,
    unit: unitValue,
    history: history.map(historyItem),
  });

  const forecast = result?.forecast;
  if (!forecast?.forecast) {
    throw new AppError('The prediction service returned an unexpected response.', 502);
  }

  const points = forecast.forecast.map((point) => ({
    date: new Date(`${point.date}T00:00:00.000Z`),
    predictedPrice: point.predictedPrice,
  }));
  const lastPoint = points[points.length - 1];

  const stored = await persistPrediction({
    user: req.user._id,
    crop,
    market,
    cropName: crop.name,
    marketName: market.name,
    state: market.state,
    district: market.district,
    predictionDate: lastPoint ? new Date(lastPoint.date) : targetDate,
    predictedPrice: lastPoint?.predictedPrice ?? points[0]?.predictedPrice ?? 0,
    unit: forecast.unit || unitValue,
    trend: forecast.trend,
    reliabilityScore: forecast.reliabilityScore,
    modelName: forecast.modelName,
    modelVersion: forecast.modelVersion,
    recentAverage: null,
    expectedRange: null,
    historyAvailable: forecast.historyAvailable ?? history.length,
    forecastDays: days,
    forecast: points,
  });

  const weatherContext = await fetchWeatherContext(crop.name, market);
  if (weatherContext) {
    stored.weatherSnapshot = weatherContext.weatherSnapshot;
    stored.weatherRiskLevel = weatherContext.weatherRiskLevel;
    stored.weatherSummary = weatherContext.weatherSummary;
    await stored.save();
  }

  res.status(201).json({
    success: true,
    message: `Price forecast generated for ${days} day(s).`,
    data: {
      prediction: serializePrediction(stored),
      weather: weatherContext?.weatherSnapshot ?? null,
      weatherImpact: weatherContext
        ? { riskLevel: weatherContext.weatherRiskLevel, summary: weatherContext.weatherSummary }
        : null,
      model: { name: forecast.modelName, version: forecast.modelVersion },
    },
  });
});

const scopeToUser = (req) => (req.user.role === 'admin' ? {} : { user: req.user._id });

/**
 * Fill in actual prices / errors for past predictions whose target date has
 * passed. This feeds the model-monitoring report. Returns the number of
 * predictions reconciled.
 */
async function reconcileActuals(userQuery) {
  const now = new Date();
  const pending = await Prediction.find({
    ...userQuery,
    predictionDate: { $lt: now },
    actualPrice: null,
  })
    .select('crop market predictionDate predictedPrice unit')
    .lean();

  let reconciled = 0;
  for (const pred of pending) {
    const actual = await CropPrice.findOne({
      crop: pred.crop,
      market: pred.market,
      date: {
        $gte: startOfDay(pred.predictionDate),
        $lte: endOfDay(pred.predictionDate),
      },
    })
      .select('modalPrice')
      .lean();

    if (!actual) continue;

    const expected = pred.predictedPrice;
    const actualPrice = actual.modalPrice;
    await Prediction.updateOne(
      { _id: pred._id },
      {
        actualPrice,
        actualError: Math.abs(actualPrice - expected),
        errorUpdatedAt: now,
      }
    );
    reconciled += 1;
  }
  return reconciled;
}

export const getHistory = asyncHandler(async (req, res) => {
  const { crop = '', market = '', state = '', district = '', from = '', to = '' } = req.query;
  const { page, limit, skip } = getPagination(req, 10, 50);

  const userQuery = scopeToUser(req);
  const query = { ...userQuery };

  if (crop) query.crop = crop;
  if (market) query.market = market;
  if (state) query.state = { $regex: new RegExp(`^${escapeRegex(state.trim())}$`, 'i') };
  if (district) query.district = { $regex: new RegExp(`^${escapeRegex(district.trim())}$`, 'i') };

  if (from || to) {
    query.predictionDate = {};
    if (from) query.predictionDate.$gte = new Date(from);
    if (to) query.predictionDate.$lte = endOfDay(to);
  }

  await reconcileActuals(userQuery);

  const [predictions, total] = await Promise.all([
    Prediction.find(query)
      .populate(PREDICTION_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Prediction.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      predictions: predictions.map(serializePrediction),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

export const getPredictionById = asyncHandler(async (req, res) => {
  const prediction = await Prediction.findById(req.params.id).populate(PREDICTION_POPULATE);
  if (!prediction) {
    throw new AppError('Prediction not found.', 404);
  }

  const isOwner =
    req.user.role === 'admin' || String(prediction.user) === String(req.user._id);
  if (!isOwner) {
    throw new AppError('You do not have permission to view this prediction.', 403);
  }

  res.json({ success: true, data: { prediction: serializePrediction(prediction) } });
});

export const getPredictionsByCrop = asyncHandler(async (req, res) => {
  const { cropId } = req.params;
  const cropExists = await Crop.exists({ _id: cropId });
  if (!cropExists) {
    throw new AppError('Selected crop does not exist.', 400);
  }

  const { page, limit, skip } = getPagination(req, 10, 50);
  const query = { ...scopeToUser(req), crop: cropId };

  const [predictions, total] = await Promise.all([
    Prediction.find(query)
      .populate(PREDICTION_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Prediction.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      predictions: predictions.map(serializePrediction),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

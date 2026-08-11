import { asyncHandler } from '../utils/asyncHandler.js';
import Crop from '../models/Crop.js';
import Market from '../models/Market.js';
import CropPrice from '../models/CropPrice.js';
import WeatherRecord from '../models/WeatherRecord.js';
import {
  getCurrentWeather,
  getForecast,
  getWeatherHistory,
  getWeatherAlerts,
} from '../services/weather/weatherService.js';
import { computeCropImpact, loadWeatherRules } from '../utils/weatherRules.js';
import { mlModelInfo, mlWeatherPredict } from '../utils/mlService.js';

/**
 * Normalized / frontend-friendly weather payload. Only genuinely measured
 * values are returned; provider-specific fields are never exposed.
 */
export function serializeWeather(record) {
  if (!record) return null;
  return {
    location: record.location || '',
    latitude: record.latitude ?? null,
    longitude: record.longitude ?? null,
    observedAt: record.observedAt || null,
    forecastDate: record.forecastDate || null,
    temperature: record.temperature ?? null,
    minTemperature: record.minTemperature ?? null,
    maxTemperature: record.maxTemperature ?? null,
    humidity: record.humidity ?? null,
    rainfall: record.rainfall ?? null,
    precipitationProbability: record.precipitationProbability ?? null,
    windSpeed: record.windSpeed ?? null,
    condition: record.condition || '',
    source: record.source || '',
  };
}

function serializeAlert(alert) {
  return {
    type: alert.type,
    severity: alert.severity,
    message: alert.message,
    location: alert.location,
    validFrom: alert.validFrom,
    validUntil: alert.validUntil,
    source: alert.source,
  };
}

const serializeLocation = (location) => ({
  state: location.state,
  district: location.district,
  market: location.market,
  latitude: location.latitude,
  longitude: location.longitude,
  label: location.label,
  resolvedBy: location.resolvedBy,
});

export const getCurrent = asyncHandler(async (req, res) => {
  const { state = '', district = '', market = '' } = req.query;
  const result = await getCurrentWeather({ state, district, market });

  res.json({
    success: true,
    data: {
      location: result.location.label,
      ...serializeWeather(result.weather),
      alerts: (result.alerts || []).map(serializeAlert),
      resolvedLocation: serializeLocation(result.location),
      fromCache: result.fromCache,
    },
  });
});

export const getForecastDays = asyncHandler(async (req, res) => {
  const { state = '', district = '', market = '', days } = req.query;
  const result = await getForecast({ state, district, market, days });

  res.json({
    success: true,
    data: {
      location: result.location.label,
      resolvedLocation: serializeLocation(result.location),
      maxDays: result.maxDays,
      days: result.days,
      requestedDays: result.requestedDays,
      fromCache: result.fromCache,
      forecast: result.forecast.map((entry) => ({
        ...serializeWeather(entry),
        alerts: (entry.alerts || []).map(serializeAlert),
      })),
    },
  });
});

export const getHistory = asyncHandler(async (req, res) => {
  const { state = '', district = '', market = '', from = '', to = '' } = req.query;
  const result = await getWeatherHistory({ state, district, market, from, to });

  res.json({
    success: true,
    data: {
      location: result.location.label,
      resolvedLocation: serializeLocation(result.location),
      partial: result.partial,
      fromCache: result.fromCache,
      history: result.history.map(serializeWeather),
    },
  });
});

export const getAlerts = asyncHandler(async (req, res) => {
  const { state = '', district = '', market = '' } = req.query;
  const result = await getWeatherAlerts({ state, district, market });

  res.json({
    success: true,
    data: {
      location: result.location.label,
      resolvedLocation: serializeLocation(result.location),
      alerts: result.alerts.map(serializeAlert),
      current: serializeWeather(result.current),
    },
  });
});

/**
 * Best-effort price history for a commodity + location, shaped like the Phase 4
 * prediction history payload. Returns [] when nothing genuine is available.
 */
async function fetchPriceHistory(cropName, marketName, state, district) {
  try {
    const crop = await Crop.findOne({
      name: { $regex: new RegExp(`^${escapeRegex(String(cropName || '').trim())}$`, 'i') },
    }).select('_id unit');
    if (!crop) return { crop: null, unit: 'Quintal', history: [] };

    const marketQuery = {
      name: { $regex: new RegExp(`^${escapeRegex(String(marketName || '').trim())}$`, 'i') },
    };
    if (state) marketQuery.state = { $regex: new RegExp(`^${escapeRegex(String(state).trim())}$`, 'i') };
    if (district) {
      marketQuery.district = { $regex: new RegExp(`^${escapeRegex(String(district).trim())}$`, 'i') };
    }
    const market = await Market.findOne(marketQuery).select('_id').lean();
    if (!market) return { crop, unit: crop.unit || 'Quintal', history: [] };

    const prices = await CropPrice.find({ crop: crop._id, market: market._id })
      .sort({ date: 1, createdAt: 1 })
      .limit(500)
      .lean();

    return {
      crop,
      unit: crop.unit || 'Quintal',
      history: prices.map((price) => ({
        date: new Date(price.date).toISOString().slice(0, 10),
        minPrice: price.minPrice,
        maxPrice: price.maxPrice,
        modalPrice: price.modalPrice,
        unit: price.unit || 'Quintal',
      })),
    };
  } catch {
    return { crop: null, unit: 'Quintal', history: [] };
  }
}

/**
 * Observed historical weather for a resolved location (from the Mongo cache).
 * Only genuine backfilled observations are used - never invented.
 */
async function fetchWeatherHistory(locationKey) {
  try {
    const records = await WeatherRecord.find({
      location: locationKey,
      kind: 'historical',
      forecastDate: { $ne: null },
    })
      .sort({ forecastDate: 1 })
      .limit(730)
      .lean();

    return records.map((record) => ({
      date: record.forecastDate,
      temperature: record.maxTemperature ?? record.temperature ?? null,
      humidity: record.humidity ?? null,
      rainfall: record.rainfall ?? null,
      windSpeed: record.windSpeed ?? null,
    }));
  } catch {
    return [];
  }
}

/**
 * POST /api/weather/impact
 *
 * Weather conditions + risk + potential crop impact + price model info + a
 * weather-aware prediction where a weather-aware model is available. The
 * weather-aware ML prediction is best-effort: if unavailable it is reported
 * as unavailable rather than invented.
 */
export const getImpact = asyncHandler(async (req, res) => {
  const { state = '', district = '', market = '', commodity = '', date = '' } = req.body;

  const [currentResult, modelInfo] = await Promise.allSettled([
    getCurrentWeather({ state, district, market }),
    mlModelInfo(),
  ]);

  if (currentResult.status === 'rejected') {
    throw currentResult.reason;
  }

  const { weather, location, alerts } = currentResult.value;
  const { cropRules } = await loadWeatherRules();
  const impact = computeCropImpact(commodity || '', weather, cropRules);

  const model = modelInfo.status === 'fulfilled' ? modelInfo.value : null;

  let weatherAwarePrediction = null;
  if (date) {
    try {
      const { crop, unit, history } = await fetchPriceHistory(
        commodity,
        market,
        state,
        district
      );
      const weatherHistory = await fetchWeatherHistory(
        [state, district, market].filter(Boolean).join(' / ')
      );
      const result = await mlWeatherPredict({
        crop: commodity || '',
        market,
        state,
        district,
        date,
        unit: crop?.unit || unit,
        history,
        weatherHistory,
      });
      const prediction = result?.prediction || result;
      weatherAwarePrediction = prediction?.predictedPrice != null ? prediction : { available: false };
    } catch (error) {
      weatherAwarePrediction = { available: false, error: error.message };
    }
  }

  res.json({
    success: true,
    data: {
      location: location.label,
      resolvedLocation: serializeLocation(location),
      weather: serializeWeather(weather),
      alerts: (alerts || []).map(serializeAlert),
      cropImpact: impact,
      priceModel: model
        ? {
            name: model.modelName || model.modelNameShort || null,
            version: model.version || null,
            status: model.status || null,
          }
        : null,
      weatherAwarePrediction,
    },
  });
});

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
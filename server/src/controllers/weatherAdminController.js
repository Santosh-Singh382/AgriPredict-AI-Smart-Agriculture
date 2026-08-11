import WeatherConfig from '../models/WeatherConfig.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { loadEffectiveWeatherConfig, backfillHistoricalWeather } from '../services/weather/weatherService.js';
import { loadWeatherRules } from '../utils/weatherRules.js';
import { mlWeatherModels, mlWeatherTrain } from '../utils/mlService.js';

const PROVIDER_KEYS = [
  'provider',
  'baseUrl',
  'historyBaseUrl',
  'timeout',
  'currentCacheTtlSeconds',
  'forecastCacheTtlSeconds',
  'historyCacheTtlSeconds',
  'maxForecastDays',
  'defaultForecastDays',
];

async function upsertConfig(key, data, userId) {
  return WeatherConfig.findOneAndUpdate(
    { key },
    { $set: { key, data, updatedBy: userId } },
    { upsert: true, setDefaultsOnInsert: true, new: true }
  );
}

export const getConfig = asyncHandler(async (req, res) => {
  const [config, rules] = await Promise.all([loadEffectiveWeatherConfig(), loadWeatherRules()]);

  res.json({
    success: true,
    data: {
      provider: {
        name: config.provider,
        baseUrl: config.baseUrl,
        historyBaseUrl: config.historyBaseUrl,
        timeout: config.timeout,
        currentCacheTtlSeconds: config.currentCacheTtlSeconds,
        forecastCacheTtlSeconds: config.forecastCacheTtlSeconds,
        historyCacheTtlSeconds: config.historyCacheTtlSeconds,
        maxForecastDays: config.maxForecastDays,
        defaultForecastDays: config.defaultForecastDays,
        apiKeyConfigured: Boolean(config.apiKey),
      },
      rules: {
        alertRules: rules.alertRules,
        cropRules: rules.cropRules,
        updatedAt: rules.updatedAt,
      },
    },
  });
});

export const updateConfig = asyncHandler(async (req, res) => {
  const { alertRules, cropRules, provider } = req.body;

  // Simple threshold sanity so bad input cannot cause nonsensical alerts.
  const clamp = (value, min, max) => {
    if (value === undefined || value === null) return undefined;
    const n = Number(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined;
  };

  const saved = [];

  if (alertRules || cropRules) {
    const cleanedRules = {};
    if (cropRules && typeof cropRules === 'object') cleanedRules.cropRules = cropRules;
    if (alertRules && typeof alertRules === 'object') {
      cleanedRules.alertRules = Object.fromEntries(
        Object.entries(alertRules).map(([key, value]) => {
          if (typeof value === 'number') return [key, clamp(value, 0, 10000)];
          return [key, value];
        })
      );
    }
    await upsertConfig('weather_rules', cleanedRules, req.user._id);
    saved.push('weather_rules');
  }

  if (provider && typeof provider === 'object') {
    const cleanProvider = {};
    for (const key of PROVIDER_KEYS) {
      if (provider[key] !== undefined) cleanProvider[key] = provider[key];
    }
    if (provider.apiKey !== undefined) cleanProvider.apiKey = provider.apiKey;
    await upsertConfig('weather_provider', cleanProvider, req.user._id);
    saved.push('weather_provider');
  }

  if (saved.length === 0) {
    throw new AppError('Nothing to update. Provide alertRules, cropRules or a provider object.', 400);
  }

  const [config, rules] = await Promise.all([loadEffectiveWeatherConfig(), loadWeatherRules()]);
  res.json({
    success: true,
    message: `Weather configuration updated (${saved.join(', ')}).`,
    data: {
      provider: {
        name: config.provider,
        baseUrl: config.baseUrl,
        historyBaseUrl: config.historyBaseUrl,
        timeout: config.timeout,
        currentCacheTtlSeconds: config.currentCacheTtlSeconds,
        forecastCacheTtlSeconds: config.forecastCacheTtlSeconds,
        historyCacheTtlSeconds: config.historyCacheTtlSeconds,
        maxForecastDays: config.maxForecastDays,
        defaultForecastDays: config.defaultForecastDays,
        apiKeyConfigured: Boolean(config.apiKey),
      },
      rules: {
        alertRules: rules.alertRules,
        cropRules: rules.cropRules,
        updatedAt: rules.updatedAt,
      },
    },
  });
});

export const backfillHistory = asyncHandler(async (req, res) => {
  const { state = '', from = '', to = '' } = req.body;
  const result = await backfillHistoricalWeather({ state, from, to });

  res.json({
    success: true,
    message: `Weather history backfill complete: ${result.fetched} records cached across ${result.processed} locations.`,
    data: result,
  });
});

export const getModelComparison = asyncHandler(async (req, res) => {
  let comparison = null;
  let models = null;
  let error = null;
  try {
    const result = await mlWeatherModels();
    comparison = result?.comparison || null;
    models = result?.models || null;
  } catch (err) {
    error = err.message;
  }

  res.json({
    success: true,
    data: { comparison, models, error },
  });
});

export const trainWeatherModels = asyncHandler(async (req, res) => {
  if (!process.env.ML_SERVICE_API_KEY) {
    throw new AppError(
      'ML_SERVICE_API_KEY is not configured on the server. Configure it to enable remote weather-model training.',
      503
    );
  }

  const result = await mlWeatherTrain({ state: req.body?.state || '' });
  res.json({
    success: true,
    message: 'Weather-aware model training completed.',
    data: result,
  });
});
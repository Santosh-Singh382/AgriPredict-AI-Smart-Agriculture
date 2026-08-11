import { env } from '../../config/env.js';
import WeatherRecord from '../../models/WeatherRecord.js';
import { resolveLocation } from '../locationService.js';
import { createWeatherProvider } from './weatherProvider.js';
import { generateAlerts, loadWeatherRules, computeCropImpact } from '../../utils/weatherRules.js';
import { AppError } from '../../utils/AppError.js';

/**
 * Weather orchestration service.
 *
 * Responsibilities:
 *   - Resolve location -> coordinates (locationService)
 *   - Cache lookup / write in MongoDB (weather_records)
 *   - Call the configured provider only on cache miss
 *   - Generate alerts + crop impact from real data
 *
 * The weather API is never called unnecessarily; TTLs are configurable via
 * environment variables.
 */

const MS_PER_SECOND = 1000;

function isFresh(record, ttlSeconds) {
  if (!record) return false;
  const updatedAt = record.updatedAt ? new Date(record.updatedAt).getTime() : 0;
  return Date.now() - updatedAt < ttlSeconds * MS_PER_SECOND;
}

/**
 * Effective weather configuration = environment defaults merged with any
 * admin-persisted provider overrides (stored in weather_configs).
 */
export async function loadEffectiveWeatherConfig() {
  let stored = null;
  try {
    stored = await WeatherConfig.findOne({ key: 'weather_provider' }).lean();
  } catch {
    stored = null;
  }
  const overrides = stored?.data || {};
  return {
    provider: overrides.provider || env.weather.provider,
    apiKey: overrides.apiKey !== undefined ? overrides.apiKey : env.weather.apiKey,
    baseUrl: overrides.baseUrl || env.weather.baseUrl,
    historyBaseUrl: overrides.historyBaseUrl || env.weather.historyBaseUrl,
    timeout: overrides.timeout || env.weather.timeout,
    currentCacheTtlSeconds: overrides.currentCacheTtlSeconds || env.weather.currentCacheTtlSeconds,
    forecastCacheTtlSeconds: overrides.forecastCacheTtlSeconds || env.weather.forecastCacheTtlSeconds,
    historyCacheTtlSeconds: overrides.historyCacheTtlSeconds || env.weather.historyCacheTtlSeconds,
    maxForecastDays: overrides.maxForecastDays || env.weather.maxForecastDays,
    defaultForecastDays: overrides.defaultForecastDays || env.weather.defaultForecastDays,
  };
}

function buildLocationKey(location) {
  return [location.state, location.district, location.market]
    .filter(Boolean)
    .join(' / ');
}

async function upsertWeatherRecord(record) {
  try {
    await WeatherRecord.findOneAndUpdate(
      {
        location: record.location,
        kind: record.kind,
        forecastDate: record.forecastDate ?? null,
      },
      { $set: { ...record, updatedAt: new Date() } },
      { upsert: true, setDefaultsOnInsert: true, new: true }
    );
  } catch (error) {
    // Cache is best-effort - never fail a request because of a write problem.
    // eslint-disable-next-line no-console
    console.warn(`[weather] cache write skipped: ${error.message}`);
  }
}

async function getCurrentFromCache(locationKey) {
  try {
    const record = await WeatherRecord.findOne({ location: locationKey, kind: 'current' })
      .sort({ updatedAt: -1 })
      .lean();
    if (isFresh(record, env.weather.currentCacheTtlSeconds)) return record;
    return null;
  } catch {
    return null;
  }
}

async function getForecastFromCache(locationKey, dates) {
  try {
    const records = await WeatherRecord.find({
      location: locationKey,
      kind: 'forecast',
      forecastDate: { $in: dates },
    }).lean();
    const byDate = new Map(records.map((r) => [r.forecastDate, r]));
    const result = { fresh: [], stale: [] };
    for (const date of dates) {
      const record = byDate.get(date);
      if (isFresh(record, env.weather.forecastCacheTtlSeconds)) result.fresh.push(record);
      else result.stale.push(date);
    }
    return result;
  } catch {
    return { fresh: [], stale: dates };
  }
}

function toDayKey(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

async function getHistoryFromCache(locationKey, from, to) {
  try {
    const records = await WeatherRecord.find({
      location: locationKey,
      kind: 'historical',
      forecastDate: { $gte: from, $lte: to },
    }).lean();
    const byDate = new Map(records.map((r) => [r.forecastDate, r]));
    return byDate;
  } catch {
    return new Map();
  }
}

export async function getCurrentWeather({ state, district, market }) {
  const location = await resolveLocation({ state, district, market });
  const locationKey = buildLocationKey(location);

  const cached = await getCurrentFromCache(locationKey);
  if (cached) {
    const rules = await loadWeatherRules();
    return {
      weather: cached,
      alerts: generateAlerts(cached, rules.alertRules),
      fromCache: true,
      location,
    };
  }

  const provider = await createWeatherProvider(env.weather, location);
  let current;
  try {
    current = await provider.getCurrentWeather();
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Weather data is temporarily unavailable. Please try again later.', 503);
  }
  if (!current || current.temperature == null) {
    throw new AppError('Weather data is temporarily unavailable for this location.', 502);
  }

  const record = {
    location: locationKey,
    state: location.state,
    district: location.district,
    market: location.market,
    latitude: current.latitude,
    longitude: current.longitude,
    kind: 'current',
    observedAt: current.observedAt || new Date(),
    forecastDate: null,
    temperature: current.temperature,
    minTemperature: current.minTemperature,
    maxTemperature: current.maxTemperature,
    humidity: current.humidity,
    rainfall: current.rainfall,
    precipitationProbability: current.precipitationProbability,
    windSpeed: current.windSpeed,
    condition: current.condition,
    source: current.source,
  };

  await upsertWeatherRecord(record);

  const rules = await loadWeatherRules();
  return {
    weather: record,
    alerts: generateAlerts(record, rules.alertRules),
    fromCache: false,
    location,
  };
}

export async function getForecast({ state, district, market, days }) {
  const location = await resolveLocation({ state, district, market });
  const provider = await createWeatherProvider(env.weather, location);
  const maxDays = provider.maxForecastDays;

  const requested = Number(days) || env.weather.defaultForecastDays;
  const safeDays = Math.max(1, Math.min(requested, maxDays));

  const start = new Date();
  const dates = [];
  for (let i = 0; i < safeDays; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    dates.push(d.toISOString().slice(0, 10));
  }

  const locationKey = buildLocationKey(location);
  const { fresh, stale } = await getForecastFromCache(locationKey, dates);

  let fetched = [];
  if (stale.length > 0) {
    try {
      fetched = await provider.getForecast(safeDays);
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError('Forecast data is temporarily unavailable. Please try again later.', 503);
    }
    for (const entry of fetched) {
      if (!entry.forecastDate) continue;
      await upsertWeatherRecord({
        location: locationKey,
        state: location.state,
        district: location.district,
        market: location.market,
        latitude: entry.latitude,
        longitude: entry.longitude,
        kind: 'forecast',
        observedAt: new Date(),
        forecastDate: entry.forecastDate,
        temperature: entry.temperature,
        minTemperature: entry.minTemperature,
        maxTemperature: entry.maxTemperature,
        humidity: entry.humidity,
        rainfall: entry.rainfall,
        precipitationProbability: entry.precipitationProbability,
        windSpeed: entry.windSpeed,
        condition: entry.condition,
        source: entry.source,
      });
    }
  }

  const rules = await loadWeatherRules();
  const merged = new Map();
  for (const record of fresh) merged.set(record.forecastDate, record);
  for (const entry of fetched) merged.set(entry.forecastDate, entry);

  const forecast = dates
    .map((date) => merged.get(date))
    .filter(Boolean)
    .map((entry) => ({
      ...entry,
      alerts: generateAlerts(entry, rules.alertRules),
    }));

  if (forecast.length === 0) {
    throw new AppError('Forecast is currently unavailable for this location.', 502);
  }

  return {
    forecast,
    location,
    maxDays,
    days: forecast.length,
    requestedDays: requested,
    fromCache: stale.length === 0,
  };
}

export async function getWeatherHistory({ state, district, market, from, to }) {
  const location = await resolveLocation({ state, district, market });
  const provider = await createWeatherProvider(env.weather, location);

  if (!provider.supportsHistory) {
    throw new AppError(
      `The configured weather provider (${env.weather.provider}) does not support historical weather data.`,
      501
    );
  }

  const fromKey = from || toDayKey(new Date(Date.now() - 30 * 24 * 3600 * 1000));
  const toKey = to || toDayKey(new Date());
  if (!fromKey || !toKey) {
    throw new AppError('Please provide valid history dates.', 400);
  }
  if (fromKey > toKey) {
    throw new AppError('The "from" date must be before the "to" date.', 400);
  }

  const locationKey = buildLocationKey(location);
  const cached = await getHistoryFromCache(locationKey, fromKey, toKey);

  // Fetch the full range in one provider call so the archive is queried
  // efficiently; only missing dates are then cached.
  let entries = [];
  try {
    entries = await provider.getHistory(fromKey, toKey);
  } catch (error) {
    if (cached.size > 0) {
      // Serve what we genuinely have rather than failing entirely.
      return { history: Array.from(cached.values()).sort((a, b) => (a.forecastDate < b.forecastDate ? -1 : 1)), location, partial: true, fromCache: true };
    }
    if (error instanceof AppError) throw error;
    throw new AppError('Historical weather data is temporarily unavailable.', 503);
  }

  for (const entry of entries) {
    if (!entry.forecastDate) continue;
    const cachedEntry = cached.get(entry.forecastDate);
    if (cachedEntry && isFresh(cachedEntry, env.weather.historyCacheTtlSeconds)) continue;
    await upsertWeatherRecord({
      location: locationKey,
      state: location.state,
      district: location.district,
      market: location.market,
      latitude: entry.latitude,
      longitude: entry.longitude,
      kind: 'historical',
      observedAt: new Date(`${entry.forecastDate}T00:00:00.000Z`),
      forecastDate: entry.forecastDate,
      temperature: entry.temperature,
      minTemperature: entry.minTemperature,
      maxTemperature: entry.maxTemperature,
      humidity: entry.humidity,
      rainfall: entry.rainfall,
      precipitationProbability: entry.precipitationProbability,
      windSpeed: entry.windSpeed,
      condition: entry.condition,
      source: entry.source,
    });
  }

  const merged = new Map(cached);
  for (const entry of entries) merged.set(entry.forecastDate, entry);

  const history = Array.from(merged.values()).sort((a, b) => (a.forecastDate < b.forecastDate ? -1 : 1));
  if (history.length === 0) {
    throw new AppError('Insufficient historical weather data for this location.', 422);
  }

  return { history, location, partial: history.length < 1, fromCache: false };
}

export async function getWeatherAlerts({ state, district, market }) {
  const { weather, alerts: currentAlerts, location } = await getCurrentWeather({ state, district, market });
  let forecastAlerts = [];
  try {
    const forecast = await getForecast({ state, district, market, days: env.weather.defaultForecastDays });
    forecastAlerts = forecast.forecast.flatMap((day) => day.alerts || []);
  } catch {
    forecastAlerts = [];
  }

  const all = [...currentAlerts, ...forecastAlerts];
  const byType = new Map();
  for (const alert of all) {
    const key = `${alert.type}|${alert.severity}|${new Date(alert.validFrom).toISOString().slice(0, 10)}`;
    if (!byType.has(key)) byType.set(key, alert);
  }

  return {
    alerts: Array.from(byType.values()).sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]),
    location,
    current: weather,
  };
}

const SEVERITY_ORDER = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

export async function getCropWeatherImpact({ state, district, market, commodity }) {
  const { weather, location } = await getCurrentWeather({ state, district, market });
  const rules = await loadWeatherRules();
  const impact = computeCropImpact(commodity || '', weather, rules.cropRules);
  return { ...impact, weather, location };
}

/**
 * Backfill historical weather into the MongoDB cache for every market that has
 * price history. Used by the admin "weather history backfill" action so the
 * ML service can train weather-aware models from genuinely cached data.
 *
 * @param {object} options
 * @param {string} [options.state] - restrict to a single state
 * @param {string} [options.from] - YYYY-MM-DD start (defaults to earliest price date)
 * @param {string} [options.to]   - YYYY-MM-DD end   (defaults to today)
 * @returns {Promise<{processed, fetched, skipped, locations: Array|string}>}
 */
export async function backfillHistoricalWeather({ state = '', from = '', to = '' } = {}) {
  const [{ default: Market }, CropPrice] = await Promise.all([
    import('../../models/Market.js'),
    import('../../models/CropPrice.js').then((m) => m.default),
  ]);

  let stateMarketIds = null;
  if (state) {
    const stateMarkets = await Market.find({
      state: { $regex: new RegExp(`^${escapeRegex(state.trim())}$`, 'i') },
    }).select('_id').lean();
    stateMarketIds = stateMarkets.map((m) => m._id);
    if (stateMarketIds.length === 0) {
      return {
        processed: 0,
        fetched: 0,
        skipped: 0,
        locations: [],
        from,
        to,
        warning: `No markets found for state "${state}".`,
      };
    }
  }

  const priceRange = await CropPrice.aggregate([
    { $match: stateMarketIds ? { market: { $in: stateMarketIds } } : { market: { $ne: null } } },
    { $group: { _id: null, minDate: { $min: '$date' }, maxDate: { $max: '$date' } } },
  ]);

  let fromKey = from;
  let toKey = to;
  if (!fromKey || !toKey) {
    const range = priceRange[0];
    if (!range) {
      return { processed: 0, fetched: 0, skipped: 0, locations: [], from: null, to: null };
    }
    if (!fromKey) fromKey = new Date(range.minDate).toISOString().slice(0, 10);
    if (!toKey) toKey = new Date(range.maxDate).toISOString().slice(0, 10);
  }
  if (fromKey > toKey) {
    throw new AppError('The "from" date must be before the "to" date.', 400);
  }

  const marketQuery = {};
  if (state) marketQuery.state = { $regex: new RegExp(`^${escapeRegex(state.trim())}$`, 'i') };
  const markets = await Market.find(marketQuery).select('name state district latitude longitude').lean();

  let processed = 0;
  let fetched = 0;
  let skipped = 0;
  const captured = [];

  for (const market of markets) {
    const location = await resolveLocation({
      state: market.state,
      district: market.district,
      market: market.name,
      allowMissing: true,
    });
    if (!location) {
      skipped += 1;
      continue;
    }
    const provider = await createWeatherProvider(env.weather, location);
    if (!provider.supportsHistory) {
      skipped += 1;
      continue;
    }

    const locationKey = buildLocationKey(location);
    const locationErrors = [];
    try {
      const entries = await provider.getHistory(fromKey, toKey);
      const chunks = [];
      for (const entry of entries) {
        if (!entry.forecastDate) continue;
        chunks.push({
          updateOne: {
            filter: { location: locationKey, kind: 'historical', forecastDate: entry.forecastDate },
            update: {
              $set: {
                location: locationKey,
                state: location.state,
                district: location.district,
                market: location.market,
                latitude: entry.latitude,
                longitude: entry.longitude,
                kind: 'historical',
                observedAt: new Date(`${entry.forecastDate}T00:00:00.000Z`),
                forecastDate: entry.forecastDate,
                temperature: entry.temperature,
                minTemperature: entry.minTemperature,
                maxTemperature: entry.maxTemperature,
                humidity: entry.humidity,
                rainfall: entry.rainfall,
                precipitationProbability: entry.precipitationProbability,
                windSpeed: entry.windSpeed,
                condition: entry.condition,
                source: entry.source,
                updatedAt: new Date(),
              },
            },
            upsert: true,
          },
        });
      }
      if (chunks.length > 0) {
        await WeatherRecord.bulkWrite(chunks, { ordered: false });
        fetched += chunks.length;
      }
      processed += 1;
      captured.push({ location: locationKey, dates: chunks.length });
    } catch (error) {
      locationErrors.push(error.message);
    }
  }

  return {
    processed,
    fetched,
    skipped,
    locations: captured,
    from: fromKey,
    to: toKey,
    failures: captured.filter((c) => c.dates === 0).length,
  };
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Normalization helpers: convert provider-specific payloads into the common
 * internal weather structure used across the application.
 *
 * Normalized current weather:
 *   {
 *     location, latitude, longitude, observedAt,
 *     temperature, minTemperature, maxTemperature, humidity,
 *     rainfall, precipitationProbability, windSpeed, condition, source
 *   }
 *
 * Normalized daily entries (forecast / history) additionally carry
 * `forecastDate` (YYYY-MM-DD).
 *
 * Only genuinely observed/provider values are kept - missing values stay null
 * and are never invented.
 */

const round1 = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  return Math.round(Number(value) * 10) / 10;
};

const roundInt = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  return Math.round(Number(value));
};

const toIsoDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

/**
 * Build the common normalized object. `data` must be a provider-agnostic
 * object with numeric fields; unknown/missing fields become null.
 */
export function normalizeCurrentWeather({
  location,
  latitude,
  longitude,
  observedAt,
  temperature,
  minTemperature,
  maxTemperature,
  humidity,
  rainfall,
  precipitationProbability,
  windSpeed,
  condition,
  source,
} = {}) {
  return {
    location: location || '',
    latitude: latitude ?? null,
    longitude: longitude ?? null,
    observedAt: observedAt ? new Date(observedAt) : null,
    temperature: round1(temperature),
    minTemperature: round1(minTemperature),
    maxTemperature: round1(maxTemperature),
    humidity: roundInt(humidity),
    rainfall: round1(rainfall),
    precipitationProbability: roundInt(precipitationProbability),
    windSpeed: round1(windSpeed),
    condition: condition || '',
    source: source || '',
  };
}

/**
 * Normalize a daily forecast/history entry.
 * `date` may be a YYYY-MM-DD string or a Date.
 */
export function normalizeDailyWeather(entry) {
  if (!entry) return null;
  const base = normalizeCurrentWeather(entry);
  const forecastDate = entry.forecastDate || toIsoDate(entry.date || entry.time);
  return { ...base, forecastDate };
}

/**
 * Clamp forecast dates so we never request unsupported periods.
 * @param {string|Date} startDate - first forecast date
 * @param {number} days - requested number of days
 * @param {number} maxDays - provider max (already validated upstream)
 * @returns {Array<{date: string, days: number}>} corrected request
 */
export function clampForecastRange(startDate, days, maxDays) {
  const safeDays = Math.max(1, Math.min(Number(days) || 1, maxDays));
  const start = new Date(startDate);
  return { start, days: safeDays };
}

export function ensureObservedAt(value, fallback) {
  const parsed = value ? new Date(value) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date(fallback);
}

export default {
  normalizeCurrentWeather,
  normalizeDailyWeather,
  clampForecastRange,
  ensureObservedAt,
};

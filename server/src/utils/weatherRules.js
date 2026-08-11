import WeatherConfig from '../models/WeatherConfig.js';

/**
 * Centralized weather alert rules + crop weather-sensitivity rules.
 *
 * Alerts are generated ONLY from real weather data against these configurable
 * thresholds - never randomly. Crop impact uses conservative language
 * ("Potential impact", "may affect", "Risk indicator") and does not claim
 * scientific certainty.
 */

export const ALERT_TYPES = [
  'heavy_rain',
  'high_temperature',
  'low_temperature',
  'strong_wind',
  'high_rain_probability',
  'extreme_weather',
];

export const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const EXTREME_CONDITIONS = [
  'thunderstorm',
  'hail',
  'violent rain',
  'heavy snow',
  'storm',
];

export const DEFAULT_ALERT_RULES = {
  heavyRainThreshold: 50, // mm per day
  heavyRainWarningThreshold: 25,
  highTemperatureThreshold: 42, // °C
  highTemperatureWarningThreshold: 38,
  lowTemperatureThreshold: 5, // °C
  lowTemperatureWarningThreshold: 10,
  strongWindThreshold: 40, // km/h
  strongWindWarningThreshold: 28,
  highRainProbabilityThreshold: 80, // %
  highRainProbabilityWarningThreshold: 60,
};

// Crop weather-sensitivity rules. Category keywords mirror the spec:
// temperature-sensitive / rain-sensitive / humidity-sensitive / wind-sensitive.
// Thresholds define "potentially unfavorable" conditions per day.
export const DEFAULT_CROP_RULES = {
  Onion: {
    categories: ['temperature-sensitive', 'rain-sensitive', 'humidity-sensitive'],
    thresholds: { temperature: { min: 8, max: 34 }, rainfall: { max: 35 }, humidity: { max: 85 }, wind: { max: 40 } },
  },
  Potato: {
    categories: ['temperature-sensitive', 'rain-sensitive', 'humidity-sensitive'],
    thresholds: { temperature: { min: 6, max: 32 }, rainfall: { max: 40 }, humidity: { max: 90 }, wind: { max: 45 } },
  },
  Tomato: {
    categories: ['temperature-sensitive', 'rain-sensitive', 'humidity-sensitive', 'wind-sensitive'],
    thresholds: { temperature: { min: 10, max: 35 }, rainfall: { max: 30 }, humidity: { max: 80 }, wind: { max: 35 } },
  },
  Wheat: {
    categories: ['temperature-sensitive', 'rain-sensitive'],
    thresholds: { temperature: { min: 4, max: 34 }, rainfall: { max: 25 }, humidity: { max: 90 }, wind: { max: 50 } },
  },
  'Rice (Paddy)': {
    categories: ['temperature-sensitive', 'rain-sensitive'],
    thresholds: { temperature: { min: 15, max: 38 }, rainfall: { min: 5, max: 60 }, humidity: { max: 95 }, wind: { max: 40 } },
  },
  Rice: {
    categories: ['temperature-sensitive', 'rain-sensitive'],
    thresholds: { temperature: { min: 15, max: 38 }, rainfall: { min: 5, max: 60 }, humidity: { max: 95 }, wind: { max: 40 } },
  },
  Soybean: {
    categories: ['temperature-sensitive', 'rain-sensitive', 'humidity-sensitive'],
    thresholds: { temperature: { min: 15, max: 36 }, rainfall: { max: 30 }, humidity: { max: 90 }, wind: { max: 40 } },
  },
};

const DEFAULT_CROP_RULE = {
  categories: ['temperature-sensitive', 'rain-sensitive', 'humidity-sensitive', 'wind-sensitive'],
  thresholds: { temperature: { min: 5, max: 40 }, rainfall: { max: 40 }, humidity: { max: 90 }, wind: { max: 45 } },
};

function mergeDefaults(defaults, overrides) {
  const merged = { ...defaults };
  if (overrides && typeof overrides === 'object') {
    for (const [key, value] of Object.entries(overrides)) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        merged[key] = { ...(defaults[key] || {}), ...value };
      } else {
        merged[key] = value;
      }
    }
  }
  return merged;
}

/**
 * Load the active rules, merging persisted admin overrides over the defaults.
 * Falls back to defaults when Mongo is unavailable or nothing is configured.
 */
export async function loadWeatherRules() {
  let stored = null;
  try {
    stored = await WeatherConfig.findOne({ key: 'weather_rules' }).lean();
  } catch {
    stored = null;
  }
  const data = stored?.data || {};
  return {
    alertRules: mergeDefaults(DEFAULT_ALERT_RULES, data.alertRules),
    cropRules: mergeDefaults(DEFAULT_CROP_RULES, data.cropRules),
    updatedAt: stored?.updatedAt || null,
  };
}

export function getCropRule(cropRules, cropName) {
  const key = Object.keys(cropRules || {}).find(
    (name) => String(name).toLowerCase() === String(cropName || '').toLowerCase()
  );
  return cropRules?.[key] || DEFAULT_CROP_RULE;
}

function severityFor(exceedRatio, levels) {
  // levels: [warningFactor, moderateFactor, severeFactor] relative to threshold
  if (exceedRatio >= levels[2]) return 'CRITICAL';
  if (exceedRatio >= levels[1]) return 'HIGH';
  if (exceedRatio >= levels[0]) return 'MEDIUM';
  return 'LOW';
}

const addHours = (date, hours) => new Date(new Date(date).getTime() + hours * 3600 * 1000);

/**
 * Generate alerts from a normalized weather entry (current or daily forecast).
 *
 * @param {object} weather - normalized weather (temperature, rainfall,
 *   precipitationProbability, windSpeed, condition, location, observedAt,
 *   forecastDate).
 * @param {object} rules - alertRules from loadWeatherRules()
 * @returns {Array<{type,severity,message,location,validFrom,validUntil,source}>}
 */
export function generateAlerts(weather, rules) {
  const r = mergeDefaults(DEFAULT_ALERT_RULES, rules);
  const alerts = [];
  const location = weather.location || 'Selected location';
  const observedAt = weather.forecastDate ? new Date(`${weather.forecastDate}T12:00:00.000Z`) : new Date(weather.observedAt || Date.now());
  const validFrom = observedAt;
  const validUntil = addHours(validFrom, 24);
  const source = weather.source || 'weather-provider';

  const temperature = Number(weather.temperature ?? weather.maxTemperature);
  const rainfall = Number(weather.rainfall ?? 0);
  const wind = Number(weather.windSpeed ?? 0);
  const rainProb = Number(weather.precipitationProbability ?? 0);
  const condition = String(weather.condition || '').toLowerCase();

  if (Number.isFinite(rainfall) && rainfall >= r.heavyRainThreshold) {
    const ratio = rainfall / r.heavyRainThreshold;
    alerts.push({
      type: 'heavy_rain',
      severity: severityFor(ratio, [1, 1.3, 1.8]),
      message: `Heavy rainfall is expected (${Math.round(rainfall)} mm). This may cause waterlogging in low-lying fields.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  } else if (Number.isFinite(rainfall) && rainfall >= r.heavyRainWarningThreshold) {
    alerts.push({
      type: 'heavy_rain',
      severity: 'LOW',
      message: `Moderate rainfall is expected (${Math.round(rainfall)} mm). Plan field operations accordingly.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  }

  if (Number.isFinite(temperature) && temperature >= r.highTemperatureThreshold) {
    const ratio = temperature / r.highTemperatureThreshold;
    alerts.push({
      type: 'high_temperature',
      severity: severityFor(ratio, [1, 1.04, 1.1]),
      message: `High temperature (${Math.round(temperature)}°C) may stress crops. Ensure adequate irrigation if possible.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  } else if (Number.isFinite(temperature) && temperature >= r.highTemperatureWarningThreshold) {
    alerts.push({
      type: 'high_temperature',
      severity: 'LOW',
      message: `Temperatures around ${Math.round(temperature)}°C are expected. Monitor soil moisture.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  }

  if (Number.isFinite(temperature) && temperature <= r.lowTemperatureThreshold) {
    const ratio = (r.lowTemperatureThreshold * 2 - temperature) / r.lowTemperatureThreshold;
    alerts.push({
      type: 'low_temperature',
      severity: severityFor(ratio, [1, 1.6, 2.2]),
      message: `Low temperature (${Math.round(temperature)}°C) may affect cold-sensitive crops. Consider frost protection.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  } else if (Number.isFinite(temperature) && temperature <= r.lowTemperatureWarningThreshold) {
    alerts.push({
      type: 'low_temperature',
      severity: 'LOW',
      message: `Temperatures around ${Math.round(temperature)}°C are expected overnight. Cold-sensitive crops may be at slight risk.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  }

  if (Number.isFinite(wind) && wind >= r.strongWindThreshold) {
    const ratio = wind / r.strongWindThreshold;
    alerts.push({
      type: 'strong_wind',
      severity: severityFor(ratio, [1, 1.2, 1.6]),
      message: `Strong winds (${Math.round(wind)} km/h) may cause lodging in standing crops. Secure farm structures.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  } else if (Number.isFinite(wind) && wind >= r.strongWindWarningThreshold) {
    alerts.push({
      type: 'strong_wind',
      severity: 'LOW',
      message: `Wind speeds around ${Math.round(wind)} km/h are expected. Spraying may be less effective.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  }

  if (Number.isFinite(rainProb) && rainProb >= r.highRainProbabilityThreshold) {
    const ratio = rainProb / r.highRainProbabilityThreshold;
    alerts.push({
      type: 'high_rain_probability',
      severity: severityFor(ratio, [1, 1.1, 1.2]),
      message: `High chance of rain (${Math.round(rainProb)}%). Delay harvesting or drying of produce if possible.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  } else if (Number.isFinite(rainProb) && rainProb >= r.highRainProbabilityWarningThreshold) {
    alerts.push({
      type: 'high_rain_probability',
      severity: 'LOW',
      message: `There is a moderate chance of rain (${Math.round(rainProb)}%). Keep harvested produce protected.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  }

  if (EXTREME_CONDITIONS.some((keyword) => condition.includes(keyword))) {
    alerts.push({
      type: 'extreme_weather',
      severity: 'HIGH',
      message: `Extreme weather (${weather.condition}) is reported. Take necessary precautions for people and livestock.`,
      location,
      validFrom,
      validUntil,
      source,
    });
  }

  return alerts;
}

const RISK_ORDER = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };
const RISK_LABELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

/**
 * Compute a weather-risk indicator for a crop from normalized weather.
 * Conservative language only - this is a risk indicator, not a guarantee.
 *
 * @param {string} cropName
 * @param {object} weather - normalized weather
 * @param {object} cropRules - from loadWeatherRules()
 * @returns {{crop, riskLevel, factors, overallWeatherRisk, summary}}
 */
export function computeCropImpact(cropName, weather, cropRules) {
  const rule = getCropRule(cropRules, cropName);
  const t = rule.thresholds;
  const factors = [];
  let maxScore = 0;

  const temperature = Number(weather.temperature ?? weather.maxTemperature);
  const rainfall = Number(weather.rainfall ?? 0);
  const humidity = Number(weather.humidity ?? 0);
  const wind = Number(weather.windSpeed ?? 0);

  if (rule.categories.includes('temperature-sensitive') && Number.isFinite(temperature)) {
    let impact = 'Neutral';
    let reason = 'Temperatures are within the usual range for this crop.';
    let score = 0;
    if (temperature >= t.temperature.max) {
      impact = 'Potentially unfavorable';
      reason = `High temperature detected (${Math.round(temperature)}°C), above the usual maximum of ${t.temperature.max}°C for ${cropName}.`;
      score = Math.min(3, Math.ceil((temperature - t.temperature.max) / 3) + 1);
    } else if (temperature >= t.temperature.max - 5) {
      impact = 'Watch';
      reason = `Temperatures are near the upper limit (${Math.round(temperature)}°C) for ${cropName}.`;
      score = 1;
    } else if (temperature <= t.temperature.min) {
      impact = 'Potentially unfavorable';
      reason = `Low temperature detected (${Math.round(temperature)}°C), below the usual minimum of ${t.temperature.min}°C for ${cropName}.`;
      score = Math.min(3, Math.ceil((t.temperature.min - temperature) / 3) + 1);
    }
    factors.push({ factor: 'Temperature', impact, reason, riskScore: score });
    maxScore = Math.max(maxScore, score);
  }

  if (rule.categories.includes('rain-sensitive') && Number.isFinite(rainfall)) {
    let impact = 'Neutral';
    let reason = 'Rainfall is within the usual range for this crop.';
    let score = 0;
    if (t.rainfall.max && rainfall > t.rainfall.max) {
      impact = 'Potentially unfavorable';
      reason = `High rainfall detected (${Math.round(rainfall)} mm/day), above the usual maximum of ${t.rainfall.max} mm for ${cropName}.`;
      score = Math.min(3, Math.ceil((rainfall - t.rainfall.max) / 10) + 1);
    } else if (t.rainfall.min != null && rainfall < t.rainfall.min) {
      impact = 'Watch';
      reason = `Rainfall is low (${Math.round(rainfall)} mm/day) which may affect moisture needs of ${cropName}.`;
      score = 1;
    } else if (rainfall > 0 && t.rainfall.max && rainfall > t.rainfall.max * 0.6) {
      impact = 'Watch';
      reason = `Rainfall is approaching the upper limit (${Math.round(rainfall)} mm/day) for ${cropName}.`;
      score = 1;
    }
    factors.push({ factor: 'Rainfall', impact, reason, riskScore: score });
    maxScore = Math.max(maxScore, score);
  }

  if (rule.categories.includes('humidity-sensitive') && Number.isFinite(humidity)) {
    let impact = 'Neutral';
    let reason = 'Humidity levels are within the usual range for this crop.';
    let score = 0;
    if (t.humidity.max && humidity > t.humidity.max) {
      impact = 'Potentially unfavorable';
      reason = `High humidity detected (${Math.round(humidity)}%), above the usual maximum of ${t.humidity.max}% for ${cropName}. May favor fungal diseases.`;
      score = Math.min(3, Math.ceil((humidity - t.humidity.max) / 6) + 1);
    } else if (t.humidity.max && humidity > t.humidity.max - 8) {
      impact = 'Watch';
      reason = `Humidity is high (${Math.round(humidity)}%) for ${cropName}. Monitor for disease pressure.`;
      score = 1;
    }
    factors.push({ factor: 'Humidity', impact, reason, riskScore: score });
    maxScore = Math.max(maxScore, score);
  }

  if (rule.categories.includes('wind-sensitive') && Number.isFinite(wind)) {
    let impact = 'Neutral';
    let reason = 'Wind speeds are within the usual range for this crop.';
    let score = 0;
    if (t.wind.max && wind > t.wind.max) {
      impact = 'Potentially unfavorable';
      reason = `Strong winds detected (${Math.round(wind)} km/h), above the usual maximum of ${t.wind.max} km/h for ${cropName}. May cause lodging.`;
      score = Math.min(3, Math.ceil((wind - t.wind.max) / 8) + 1);
    } else if (t.wind.max && wind > t.wind.max * 0.7) {
      impact = 'Watch';
      reason = `Winds are elevated (${Math.round(wind)} km/h) for ${cropName}.`;
      score = 1;
    }
    factors.push({ factor: 'Wind', impact, reason, riskScore: score });
    maxScore = Math.max(maxScore, score);
  }

  const riskLevel = RISK_LABELS[maxScore] || 'LOW';

  const summary =
    riskLevel === 'LOW'
      ? `Weather conditions currently appear favorable for ${cropName}.`
      : riskLevel === 'MEDIUM'
      ? `Weather conditions may affect ${cropName}. Consider monitoring the crop closely.`
      : riskLevel === 'HIGH'
      ? `Weather conditions may potentially affect ${cropName}. Review protective measures.`
      : `Weather conditions may seriously affect ${cropName}. Take precautions where possible.`;

  return {
    crop: cropName,
    riskLevel,
    factors: factors.map(({ factor, impact, reason }) => ({ factor, impact, reason })),
    overallWeatherRisk: {
      level: riskLevel,
      score: RISK_ORDER[riskLevel],
    },
    summary,
  };
}

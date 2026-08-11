import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ALERT_RULES,
  DEFAULT_CROP_RULES,
  getCropRule,
  generateAlerts,
  computeCropImpact,
} from '../../src/utils/weatherRules.js';

function weather(overrides = {}) {
  return {
    location: 'Pune / Maharashtra',
    observedAt: '2026-08-10T06:00:00.000Z',
    temperature: 28,
    humidity: 72,
    rainfall: 4,
    precipitationProbability: 30,
    windSpeed: 12,
    condition: 'Partly cloudy',
    source: 'open-meteo',
    ...overrides,
  };
}

describe('generateAlerts', () => {
  it('produces no alerts for benign conditions', () => {
    assert.deepEqual(generateAlerts(weather(), DEFAULT_ALERT_RULES), []);
  });

  it('emits a heavy rain alert above the threshold', () => {
    const alerts = generateAlerts(weather({ rainfall: 55 }), DEFAULT_ALERT_RULES);
    const heavy = alerts.find((a) => a.type === 'heavy_rain');
    assert.ok(heavy);
    assert.equal(heavy.severity, 'MEDIUM');
    assert.match(heavy.message, /Heavy rainfall is expected/);
    assert.equal(heavy.location, 'Pune / Maharashtra');
    assert.equal(heavy.source, 'open-meteo');
    assert.ok(new Date(heavy.validFrom).getTime() < new Date(heavy.validUntil).getTime());
  });

  it('marks heavy rain as CRITICAL well above the threshold', () => {
    const alerts = generateAlerts(weather({ rainfall: 95 }), DEFAULT_ALERT_RULES);
    assert.equal(alerts.find((a) => a.type === 'heavy_rain').severity, 'CRITICAL');
  });

  it('emits a LOW warning for moderate rainfall', () => {
    const alerts = generateAlerts(weather({ rainfall: 30 }), DEFAULT_ALERT_RULES);
    assert.equal(alerts.find((a) => a.type === 'heavy_rain').severity, 'LOW');
  });

  it('emits high and low temperature alerts', () => {
    const hot = generateAlerts(weather({ temperature: 44 }), DEFAULT_ALERT_RULES);
    assert.ok(hot.find((a) => a.type === 'high_temperature' && a.severity === 'HIGH'));

    const cold = generateAlerts(weather({ temperature: 3 }), DEFAULT_ALERT_RULES);
    assert.ok(cold.find((a) => a.type === 'low_temperature'));
  });

  it('emits strong wind and high rain probability alerts', () => {
    const windy = generateAlerts(weather({ windSpeed: 45 }), DEFAULT_ALERT_RULES);
    assert.ok(windy.find((a) => a.type === 'strong_wind'));

    const rainy = generateAlerts(weather({ precipitationProbability: 85 }), DEFAULT_ALERT_RULES);
    assert.ok(rainy.find((a) => a.type === 'high_rain_probability'));
  });

  it('emits an extreme weather alert for thunderstorm conditions', () => {
    const alerts = generateAlerts(weather({ condition: 'Thunderstorm' }), DEFAULT_ALERT_RULES);
    assert.equal(alerts.find((a) => a.type === 'extreme_weather').severity, 'HIGH');
  });

  it('never invents alerts from missing values', () => {
    const alerts = generateAlerts(weather({ temperature: null, rainfall: null, windSpeed: null }), DEFAULT_ALERT_RULES);
    assert.deepEqual(alerts, []);
  });

  it('uses custom threshold rules when provided', () => {
    const strict = { ...DEFAULT_ALERT_RULES, heavyRainThreshold: 10, highTemperatureThreshold: 30 };
    const alerts = generateAlerts(weather({ rainfall: 12, temperature: 31 }), strict);
    assert.equal(alerts.find((a) => a.type === 'heavy_rain').severity, 'MEDIUM');
    assert.equal(alerts.find((a) => a.type === 'high_temperature').severity, 'MEDIUM');
  });
});

describe('getCropRule', () => {
  it('matches crop names case-insensitively', () => {
    const rule = getCropRule(DEFAULT_CROP_RULES, 'onion');
    assert.deepEqual(rule.thresholds, DEFAULT_CROP_RULES.Onion.thresholds);
  });

  it('falls back to the generic default rule for unknown crops', () => {
    const rule = getCropRule(DEFAULT_CROP_RULES, 'Unknown Crop');
    assert.ok(rule.thresholds.temperature);
    assert.ok(rule.categories.includes('temperature-sensitive'));
  });
});

describe('computeCropImpact', () => {
  it('returns a LOW risk with neutral factors under favorable weather', () => {
    const impact = computeCropImpact('Onion', weather(), DEFAULT_CROP_RULES);
    assert.equal(impact.crop, 'Onion');
    assert.equal(impact.riskLevel, 'LOW');
    assert.ok(impact.factors.every((f) => f.impact === 'Neutral'));
    assert.match(impact.summary, /favorable/i);
  });

  it('flags rainfall as potentially unfavorable for rain-sensitive crops', () => {
    const impact = computeCropImpact('Wheat', weather({ rainfall: 40 }), DEFAULT_CROP_RULES);
    const rainFactor = impact.factors.find((f) => f.factor === 'Rainfall');
    assert.equal(rainFactor.impact, 'Potentially unfavorable');
    assert.match(rainFactor.reason, /High rainfall detected/i);
    assert.ok(['MEDIUM', 'HIGH', 'CRITICAL'].includes(impact.riskLevel));
  });

  it('flags high temperature for a temperature-sensitive crop', () => {
    const impact = computeCropImpact('Potato', weather({ temperature: 36 }), DEFAULT_CROP_RULES);
    const tempFactor = impact.factors.find((f) => f.factor === 'Temperature');
    assert.equal(tempFactor.impact, 'Potentially unfavorable');
    assert.match(impact.summary, /may (potentially )?(seriously )?affect/i);
  });

  it('reports a Watch (non-neutral) impact when near a threshold', () => {
    const impact = computeCropImpact('Tomato', weather({ temperature: 30, windSpeed: 26 }), DEFAULT_CROP_RULES);
    const tempFactor = impact.factors.find((f) => f.factor === 'Temperature');
    assert.equal(tempFactor.impact, 'Watch');
    assert.equal(impact.riskLevel, 'MEDIUM');
  });

  it('never claims certainty in the summary language', () => {
    const impact = computeCropImpact('Rice', weather({ rainfall: 70 }), DEFAULT_CROP_RULES);
    assert.match(impact.summary, /may|risk|precaution/i);
    assert.doesNotMatch(impact.summary, /will definitely/i);
  });
});

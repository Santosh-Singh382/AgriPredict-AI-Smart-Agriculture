import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeCurrentWeather,
  normalizeDailyWeather,
  clampForecastRange,
  ensureObservedAt,
} from '../../src/services/weather/normalizer.js';

describe('normalizeCurrentWeather', () => {
  it('normalizes a provider payload into the common structure', () => {
    const result = normalizeCurrentWeather({
      location: 'Pune / Maharashtra',
      latitude: 18.5204,
      longitude: 73.8567,
      observedAt: '2026-08-10T06:30:00.000Z',
      temperature: 28.44,
      minTemperature: 22.1,
      maxTemperature: 33.66,
      humidity: 72.4,
      rainfall: 4.2,
      precipitationProbability: 30.6,
      windSpeed: 12.34,
      condition: 'Partly cloudy',
      source: 'open-meteo',
    });

    assert.equal(result.location, 'Pune / Maharashtra');
    assert.equal(result.temperature, 28.4);
    assert.equal(result.minTemperature, 22.1);
    assert.equal(result.maxTemperature, 33.7);
    assert.equal(result.humidity, 72);
    assert.equal(result.rainfall, 4.2);
    assert.equal(result.precipitationProbability, 31);
    assert.equal(result.windSpeed, 12.3);
    assert.equal(result.condition, 'Partly cloudy');
    assert.equal(result.source, 'open-meteo');
    assert.ok(result.observedAt instanceof Date);
  });

  it('keeps missing values as null rather than inventing them', () => {
    const result = normalizeCurrentWeather({ temperature: 30 });
    assert.equal(result.rainfall, null);
    assert.equal(result.humidity, null);
    assert.equal(result.windSpeed, null);
    assert.equal(result.precipitationProbability, null);
    assert.equal(result.condition, '');
  });

  it('rounds one decimal place for measured values', () => {
    const result = normalizeCurrentWeather({
      temperature: '28.456',
      windSpeed: '12.345',
      humidity: '71.7',
    });
    assert.equal(result.temperature, 28.5);
    assert.equal(result.windSpeed, 12.3);
    assert.equal(result.humidity, 72);
  });
});

describe('normalizeDailyWeather', () => {
  it('carries the forecastDate through from provider payloads', () => {
    const result = normalizeDailyWeather({
      location: 'Pune / Maharashtra',
      forecastDate: '2026-08-11',
      maxTemperature: 34,
      minTemperature: 23,
      rainfall: 5,
      precipitationProbability: 60,
      windSpeed: 15,
    });
    assert.equal(result.forecastDate, '2026-08-11');
    assert.equal(result.maxTemperature, 34);
    assert.equal(result.rainfall, 5);
  });

  it('derives a YYYY-MM-DD date from a Date or time field', () => {
    const fromDate = normalizeDailyWeather({ date: new Date('2026-08-15T00:00:00.000Z') });
    assert.equal(fromDate.forecastDate, '2026-08-15');

    const fromTime = normalizeDailyWeather({ time: '2026-08-16T00:00:00.000Z' });
    assert.equal(fromTime.forecastDate, '2026-08-16');
  });

  it('returns null for empty input', () => {
    assert.equal(normalizeDailyWeather(null), null);
    assert.equal(normalizeDailyWeather(undefined), null);
  });
});

describe('clampForecastRange', () => {
  it('clamps days to the provider maximum', () => {
    const { days } = clampForecastRange('2026-08-10', 30, 16);
    assert.equal(days, 16);
  });

  it('enforces a minimum of one day', () => {
    const { days } = clampForecastRange('2026-08-10', 0, 16);
    assert.equal(days, 1);
  });

  it('parses the start date', () => {
    const { start } = clampForecastRange('2026-08-10', 5, 16);
    assert.equal(start.getUTCFullYear(), 2026);
  });
});

describe('ensureObservedAt', () => {
  it('parses valid dates', () => {
    const parsed = ensureObservedAt('2026-08-10T06:00:00.000Z', '2026-01-01T00:00:00.000Z');
    assert.equal(parsed.getTime(), new Date('2026-08-10T06:00:00.000Z').getTime());
  });

  it('falls back when the date is invalid', () => {
    const fallback = '2026-01-01T00:00:00.000Z';
    const parsed = ensureObservedAt('not-a-date', fallback);
    assert.equal(parsed.getTime(), new Date(fallback).getTime());
  });
});

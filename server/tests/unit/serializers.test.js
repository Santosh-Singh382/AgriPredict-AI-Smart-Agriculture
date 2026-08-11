import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { serializePrediction, serializePrice } from '../../src/utils/serializers.js';

const baseDate = new Date('2026-08-15T00:00:00.000Z');

function makePrediction(overrides = {}) {
  return {
    _id: { toString: () => 'prediction-id-1' },
    user: { toString: () => 'user-id-1' },
    crop: { _id: { toString: () => 'crop-id-1' }, name: 'Wheat' },
    market: { _id: { toString: () => 'market-id-1' }, name: 'Amritsar Mandi' },
    cropName: 'Wheat',
    marketName: 'Amritsar Mandi',
    state: 'Punjab',
    district: 'Amritsar',
    predictionDate: baseDate,
    predictedPrice: 2450,
    unit: 'Quintal',
    trend: 'UP',
    reliabilityScore: 0.86,
    modelName: 'XGBoost',
    modelVersion: '1.0.0',
    recentAverage: 2400,
    expectedRange: { low: 2280, high: 2620 },
    historyAvailable: 365,
    forecastDays: 0,
    forecast: [],
    actualPrice: null,
    actualError: null,
    createdAt: baseDate,
    updatedAt: baseDate,
    ...overrides,
  };
}

describe('serializePrediction', () => {
  it('returns null for missing values', () => {
    assert.equal(serializePrediction(null), null);
  });

  it('serializes a single prediction with all fields', () => {
    const result = serializePrediction(makePrediction());
    assert.equal(result.id, 'prediction-id-1');
    assert.equal(result.crop.id, 'crop-id-1');
    assert.equal(result.market.name, 'Amritsar Mandi');
    assert.equal(result.predictedPrice, 2450);
    assert.equal(result.trend, 'UP');
    assert.equal(result.reliabilityScore, 0.86);
    assert.equal(result.modelVersion, '1.0.0');
    assert.deepEqual(result.expectedRange, { low: 2280, high: 2620 });
  });

  it('serializes forecast points and leaves them as arrays', () => {
    const forecast = [
      { date: baseDate, predictedPrice: 2450 },
      { date: new Date('2026-08-22T00:00:00.000Z'), predictedPrice: 2470 },
    ];
    const result = serializePrediction(makePrediction({ forecastDays: 7, forecast }));
    assert.equal(result.forecastDays, 7);
    assert.equal(result.forecast.length, 2);
    assert.equal(result.forecast[1].predictedPrice, 2470);
  });

  it('falls back to raw ObjectId strings when not populated', () => {
    const result = serializePrediction(
      makePrediction({ crop: { toString: () => 'crop-raw' }, market: { toString: () => 'market-raw' } })
    );
    assert.equal(result.crop, 'crop-raw');
    assert.equal(result.market, 'market-raw');
  });
});

describe('serializePrice', () => {
  it('returns null for missing values', () => {
    assert.equal(serializePrice(null), null);
  });

  it('serializes a price entry', () => {
    const price = {
      _id: { toString: () => 'price-id' },
      crop: { _id: { toString: () => 'crop-id' }, name: 'Wheat' },
      market: { _id: { toString: () => 'market-id' }, name: 'Pune Market Yard', state: 'Maharashtra', district: 'Pune' },
      date: baseDate,
      minPrice: 2000,
      maxPrice: 2200,
      modalPrice: 2100,
      unit: 'Quintal',
      source: '',
      remarks: '',
      createdAt: baseDate,
      updatedAt: baseDate,
    };
    const result = serializePrice(price);
    assert.equal(result.modalPrice, 2100);
    assert.equal(result.market.state, 'Maharashtra');
    assert.equal(result.market.district, 'Pune');
  });
});

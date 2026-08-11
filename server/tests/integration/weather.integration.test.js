import { describe, it, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/agri_predict_ai_weather_test';
process.env.ML_SERVICE_API_KEY = 'test-ml-api-key';

const { env } = await import('../../src/config/env.js');
const { default: app } = await import('../../src/app.js');
const Crop = (await import('../../src/models/Crop.js')).default;
const Market = (await import('../../src/models/Market.js')).default;
const CropPrice = (await import('../../src/models/CropPrice.js')).default;
const User = (await import('../../src/models/User.js')).default;
const WeatherRecord = (await import('../../src/models/WeatherRecord.js')).default;

const originalFetch = globalThis.fetch;

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const toDay = (date) => date.toISOString().slice(0, 10);
const dayFromNow = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

function weatherPayload(params) {
  const current = {
    time: new Date().toISOString(),
    temperature_2m: 28.4,
    relative_humidity_2m: 72,
    precipitation: 4,
    precipitation_probability: 30,
    wind_speed_10m: 12.3,
    weather_code: 2,
    apparent_temperature: 29,
  };
  const daily = {
    time: params.days.map((_, i) => params.days[i]),
    temperature_2m_max: params.days.map((_, i) => 33 + i),
    temperature_2m_min: params.days.map((_, i) => 22 + i),
    precipitation_sum: params.days.map((_, i) => i * 5),
    precipitation_probability_max: params.days.map((_, i) => 10 + i * 25),
    wind_speed_10m_max: params.days.map((_, i) => 12 + i),
    weather_code: params.days.map((_, i) => (i === 3 ? 95 : 2)),
  };
  return { current, daily };
}

function stubBackends() {
  globalThis.fetch = mock.fn(async (url, options = {}) => {
    const path = typeof url === 'string' ? url : url.toString();
    const mlBase = env.mlService.url.replace(/\/+$/, '');

    if (path.startsWith(mlBase)) {
      if (path.endsWith('/api/model/info')) {
        return jsonResponse(200, {
          success: true,
          data: {
            modelName: 'XGBoost Crop Price Predictor',
            modelNameShort: 'XGBoost',
            version: '1.0.0',
            status: 'active',
          },
        });
      }
      if (path.endsWith('/api/predictions/weather-predict')) {
        return jsonResponse(200, {
          success: true,
          prediction: {
            crop: 'Onion',
            market: 'Pune Market Yard',
            state: 'Maharashtra',
            district: 'Pune',
            date: dayFromNow(7),
            predictedPrice: 1850,
            unit: 'Quintal',
            trend: 'UP',
            reliabilityScore: 0.78,
            recentAverage: 1700,
            modelName: 'XGBoost Price Predictor (Weather Aware)',
            modelVersion: '2.0.0',
          },
        });
      }
      if (path.endsWith('/api/weather/models')) {
        return jsonResponse(200, {
          success: true,
          data: {
            comparison: {
              modelName: 'Weather-Aware Price Prediction Comparison',
              modelVersion: '2.0.0',
              weatherFeatures: ['weather_temp_lag1', 'weather_rain_lag1'],
              global: {
                rows: 100,
                improvementPercent: 12.5,
                priceOnly: {
                  test: { mae: 15, rmse: 20, r2: 0.9, mape: 3 },
                },
                weatherAware: {
                  test: { mae: 13, rmse: 17.5, r2: 0.93, mape: 2.6 },
                },
              },
              overall: {
                priceOnlyRMSE: 20,
                weatherAwareRMSE: 17.5,
                improvementPercent: 12.5,
                summary: 'Weather-aware model outperforms price-only',
              },
            },
            models: {
              global: {
                priceOnly: {
                  modelName: 'XGBoost Price Predictor (Price Only)',
                  modelVersion: '2.0.0',
                  trainingRecords: 100,
                  trainingDate: new Date().toISOString(),
                  metrics: { test: { mae: 15, rmse: 20, r2: 0.9, mape: 3 } },
                },
                weatherAware: {
                  modelName: 'XGBoost Price Predictor (Weather Aware)',
                  modelVersion: '2.0.0',
                  trainingRecords: 100,
                  trainingDate: new Date().toISOString(),
                  metrics: { test: { mae: 13, rmse: 17.5, r2: 0.93, mape: 2.6 } },
                },
              },
            },
          },
        });
      }
      return jsonResponse(404, { detail: `Unknown ML path: ${path}` });
    }

    if (path.includes('archive-api.open-meteo.com')) {
      const urlObj = new URL(path);
      const start = urlObj.searchParams.get('start_date');
      const end = urlObj.searchParams.get('end_date');
      const startDate = new Date(`${start}T00:00:00Z`);
      const endDate = new Date(`${end}T00:00:00Z`);
      const days = [];
      for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        days.push(d.toISOString().slice(0, 10));
        if (days.length > 10) break;
      }
      return jsonResponse(200, {
        daily: {
          time: days,
          temperature_2m_max: days.map((_, i) => 30 + i),
          temperature_2m_min: days.map((_, i) => 21 + i),
          precipitation_sum: days.map(() => 2),
          windspeed_10m_max: days.map((_, i) => 10 + i),
          relative_humidity_2m_mean: days.map(() => 65),
          weather_code: days.map(() => 2),
        },
      });
    }

    if (path.includes('api.open-meteo.com')) {
      const urlObj = new URL(path);
      const forecastDays = Number(urlObj.searchParams.get('forecast_days') || 1);
      const days = Array.from({ length: forecastDays }, (_, i) => dayFromNow(i));
      return jsonResponse(200, weatherPayload({ days }));
    }

    return originalFetch(url, options);
  });
}

describe('weather integration', () => {
  let server;
  let baseUrl;
  let farmerToken;
  let adminToken;
  let onionCrop;
  let puneMarket;

  const request = async (path, { method = 'GET', token = null, body = null } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    return { status: response.status, payload };
  };

  before(async () => {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([
      WeatherRecord.deleteMany({}),
      CropPrice.deleteMany({}),
      Crop.deleteMany({}),
      Market.deleteMany({}),
      User.deleteMany({}),
    ]);

    const farmer = await User.create({
      fullName: 'Test Farmer',
      email: 'weather-farmer@agripredict.ai',
      phone: '+919876543221',
      password: 'StrongPass1',
      role: 'farmer',
      isVerified: true,
    });
    const admin = await User.create({
      fullName: 'Test Admin',
      email: 'weather-admin@agripredict.ai',
      phone: '+919876543222',
      password: 'StrongPass1',
      role: 'admin',
      isVerified: true,
    });
    farmerToken = jwt.sign({ id: farmer._id.toString() }, env.jwt.accessSecret, { expiresIn: '15m' });
    adminToken = jwt.sign({ id: admin._id.toString() }, env.jwt.accessSecret, { expiresIn: '15m' });

    onionCrop = await Crop.create({
      name: 'Onion',
      slug: 'onion',
      category: 'Vegetables',
      variety: 'Bhima Red',
      season: 'Rabi',
      unit: 'Quintal',
    });

    puneMarket = await Market.create({
      name: 'Pune Market Yard',
      slug: 'pune-market-yard',
      state: 'Maharashtra',
      district: 'Pune',
      city: 'Pune',
      latitude: 18.5204,
      longitude: 73.8567,
    });

    const ops = [];
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      ops.push({
        insertOne: {
          document: {
            crop: onionCrop._id,
            market: puneMarket._id,
            date: d,
            minPrice: 1600,
            maxPrice: 1800,
            modalPrice: 1700 + i,
            unit: 'Quintal',
            source: 'Test data',
          },
        },
      });
    }
    await CropPrice.bulkWrite(ops, { ordered: false });

    stubBackends();

    await new Promise((resolve) => {
      server = app.listen(0, resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    globalThis.fetch = originalFetch;
    mock.restoreAll();
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  beforeEach(() => {
    stubBackends();
  });

  it('rejects unauthenticated weather requests', async () => {
    const { status } = await request('/api/weather/current?state=Maharashtra');
    assert.equal(status, 401);
  });

  it('returns 404 for a location that cannot be resolved', async () => {
    const { status, payload } = await request('/api/weather/current?state=Atlantis&district=Nowhere', {
      token: farmerToken,
    });
    assert.equal(status, 404);
    assert.match(payload.message, /Location not found/i);
  });

  it('returns current weather from the real provider (first call = cache miss)', async () => {
    const { status, payload } = await request(
      '/api/weather/current?state=Maharashtra&district=Pune&market=Pune%20Market%20Yard',
      { token: farmerToken }
    );
    assert.equal(status, 200);
    assert.equal(payload.data.location, 'Maharashtra / Pune / Pune Market Yard');
    assert.equal(payload.data.resolvedLocation.label, 'Pune Market Yard');
    assert.equal(payload.data.temperature, 28.4);
    assert.equal(payload.data.humidity, 72);
    assert.equal(payload.data.rainfall, 4);
    assert.equal(payload.data.windSpeed, 12.3);
    assert.equal(payload.data.condition, 'Partly cloudy');
    assert.equal(payload.data.source, 'open-meteo');
    assert.equal(payload.data.resolvedLocation.resolvedBy, 'market');
    assert.equal(payload.data.fromCache, false);
  });

  it('serves cached current weather on a second call', async () => {
    const { status, payload } = await request(
      '/api/weather/current?state=Maharashtra&district=Pune&market=Pune%20Market%20Yard',
      { token: farmerToken }
    );
    assert.equal(status, 200);
    assert.equal(payload.data.fromCache, true);
  });

  it('returns a forecast for the requested number of days', async () => {
    const { status, payload } = await request(
      '/api/weather/forecast?state=Maharashtra&district=Pune&market=Pune%20Market%20Yard&days=3',
      { token: farmerToken }
    );
    assert.equal(status, 200);
    assert.equal(payload.data.days, 3);
    assert.equal(payload.data.requestedDays, 3);
    assert.equal(payload.data.maxDays, 16);
    assert.equal(payload.data.forecast.length, 3);
    const first = payload.data.forecast[0];
    assert.ok(first.forecastDate);
    assert.ok(first.maxTemperature != null);
    assert.ok(first.minTemperature != null);
    assert.ok(Array.isArray(first.alerts));
  });

  it('rejects unsupported forecast periods', async () => {
    const { status } = await request(
      '/api/weather/forecast?state=Maharashtra&district=Pune&days=20',
      { token: farmerToken }
    );
    assert.equal(status, 400);
  });

  it('returns historical weather from the archive', async () => {
    const { status, payload } = await request(
      `/api/weather/history?state=Maharashtra&district=Pune&market=Pune%20Market%20Yard&from=${dayFromNow(-5)}&to=${dayFromNow(0)}`,
      { token: farmerToken }
    );
    assert.equal(status, 200);
    assert.ok(payload.data.history.length >= 1);
    assert.ok(payload.data.history.every((entry) => entry.forecastDate));
  });

  it('returns weather alerts generated from real data', async () => {
    const { status, payload } = await request(
      '/api/weather/alerts?state=Maharashtra&district=Pune&market=Pune%20Market%20Yard',
      { token: farmerToken }
    );
    assert.equal(status, 200);
    assert.ok(Array.isArray(payload.data.alerts));
    assert.equal(payload.data.current.source, 'open-meteo');
  });

  it('returns crop impact and a weather-aware prediction', async () => {
    const { status, payload } = await request('/api/weather/impact', {
      method: 'POST',
      token: farmerToken,
      body: {
        state: 'Maharashtra',
        district: 'Pune',
        market: 'Pune Market Yard',
        commodity: 'Onion',
        date: dayFromNow(7),
      },
    });
    assert.equal(status, 200);
    assert.equal(payload.data.cropImpact.crop, 'Onion');
    assert.equal(payload.data.cropImpact.riskLevel, 'LOW');
    assert.ok(payload.data.weatherAwarePrediction);
    assert.equal(payload.data.weatherAwarePrediction.predictedPrice, 1850);
    assert.equal(payload.data.weatherAwarePrediction.modelName, 'XGBoost Price Predictor (Weather Aware)');
    assert.ok(payload.data.priceModel);
    assert.equal(payload.data.priceModel.version, '1.0.0');
  });

  it('reports weather-aware prediction as unavailable when the ML service fails', async () => {
    globalThis.fetch = mock.fn(async (url, options = {}) => {
      const path = typeof url === 'string' ? url : url.toString();
      const mlBase = env.mlService.url.replace(/\/+$/, '');
      if (path.startsWith(mlBase) && path.endsWith('/api/predictions/weather-predict')) {
        return jsonResponse(503, { detail: 'Weather-aware model not trained yet' });
      }
      if (path.startsWith(mlBase)) {
        return jsonResponse(200, {
          success: true,
          data: { modelName: 'XGBoost Crop Price Predictor', version: '1.0.0', status: 'active' },
        });
      }
      return originalFetch(url, options);
    });

    const { status, payload } = await request('/api/weather/impact', {
      method: 'POST',
      token: farmerToken,
      body: {
        state: 'Maharashtra',
        district: 'Pune',
        market: 'Pune Market Yard',
        commodity: 'Onion',
        date: dayFromNow(7),
      },
    });
    assert.equal(status, 200);
    assert.equal(payload.data.weatherAwarePrediction.available, false);
    assert.ok(payload.data.weatherAwarePrediction.error);
  });

  it('returns a meaningful error when the weather API is unavailable', async () => {
    globalThis.fetch = mock.fn(async (url, options = {}) => {
      const path = typeof url === 'string' ? url : url.toString();
      if (path.includes('api.open-meteo.com') || path.includes('archive-api.open-meteo.com')) {
        throw new TypeError('fetch failed');
      }
      return originalFetch(url, options);
    });

    const { status, payload } = await request('/api/weather/current?state=Gujarat&district=Ahmedabad', {
      token: farmerToken,
    });
    assert.equal(status, 503);
    assert.match(payload.message, /Weather data is temporarily unavailable/i);
  });

  it('blocks non-admins from the weather model comparison', async () => {
    const { status } = await request('/api/admin/weather/models', { token: farmerToken });
    assert.equal(status, 403);
  });

  it('returns the model comparison for admins', async () => {
    const { status, payload } = await request('/api/admin/weather/models', { token: adminToken });
    assert.equal(status, 200);
    assert.equal(payload.data.comparison.overall.improvementPercent, 12.5);
    assert.equal(payload.data.models.global.weatherAware.modelName, 'XGBoost Price Predictor (Weather Aware)');
  });
});

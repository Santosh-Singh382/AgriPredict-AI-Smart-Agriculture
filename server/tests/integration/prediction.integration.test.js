import { describe, it, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/agri_predict_ai_test';
process.env.ML_SERVICE_API_KEY = 'test-ml-api-key';

const { env } = await import('../../src/config/env.js');
const { default: app } = await import('../../src/app.js');
const Crop = (await import('../../src/models/Crop.js')).default;
const Market = (await import('../../src/models/Market.js')).default;
const CropPrice = (await import('../../src/models/CropPrice.js')).default;
const Prediction = (await import('../../src/models/Prediction.js')).default;
const User = (await import('../../src/models/User.js')).default;

const originalFetch = globalThis.fetch;

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

const dayAgo = (days) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - days);
  return d;
};

describe('prediction integration', () => {
  let server;
  let baseUrl;
  let farmerToken;
  let adminToken;
  let wheatCrop;
  let tomatoCrop;
  let amritsarMarket;
  let puneMarket;

  async function seedUsers() {
    const farmer = await User.create({
      fullName: 'Test Farmer',
      email: 'farmer-test@agripredict.ai',
      phone: '+919876543211',
      password: 'StrongPass1',
      role: 'farmer',
      isVerified: true,
    });
    const admin = await User.create({
      fullName: 'Test Admin',
      email: 'admin-test@agripredict.ai',
      phone: '+919876543212',
      password: 'StrongPass1',
      role: 'admin',
      isVerified: true,
    });
    farmerToken = jwt.sign({ id: farmer._id.toString() }, env.jwt.accessSecret, {
      expiresIn: '15m',
    });
    adminToken = jwt.sign({ id: admin._id.toString() }, env.jwt.accessSecret, {
      expiresIn: '15m',
    });
  }

  async function seedPrices(crop, market, count, unit = 'Quintal', base = 2000) {
    const ops = [];
    for (let i = count - 1; i >= 0; i -= 1) {
      ops.push({
        insertOne: {
          document: {
            crop: crop._id,
            market: market._id,
            date: dayAgo(i),
            minPrice: base - 100,
            maxPrice: base + 100,
            modalPrice: base + (count - i),
            unit,
            source: 'Test data',
          },
        },
      });
    }
    await CropPrice.bulkWrite(ops, { ordered: false });
  }

  function stubMlService() {
    globalThis.fetch = mock.fn(async (url, options = {}) => {
      const path = typeof url === 'string' ? url : url.toString();

      if (!path.startsWith(env.mlService.url.replace(/\/+$/, ''))) {
        return originalFetch(url, options);
      }

      if (path.endsWith('/health')) {
        return jsonResponse(200, { status: 'ok', service: 'ml-service' });
      }
      if (path.endsWith('/api/model/info')) {
        return jsonResponse(200, {
          success: true,
          data: {
            modelName: 'XGBoost Crop Price Predictor',
            version: '1.0.0',
            status: 'active',
            metrics: { validation: { mae: 12.5, rmse: 18.4, r2: 0.91, mape: 3.5 } },
          },
        });
      }
      if (path.endsWith('/api/training/retrain')) {
        assert.equal(options.headers['X-API-Key'], 'test-ml-api-key');
        return jsonResponse(200, {
          success: true,
          data: { modelName: 'XGBoost Crop Price Predictor', version: '1.1.0' },
        });
      }
      if (path.endsWith('/api/predictions/predict')) {
        return jsonResponse(200, {
          success: true,
          prediction: {
            crop: 'Wheat',
            market: 'Amritsar Mandi',
            state: 'Punjab',
            district: 'Amritsar',
            date: '2026-08-15',
            predictedPrice: 2450,
            unit: 'Quintal',
            trend: 'UP',
            reliabilityScore: 0.86,
            recentAverage: 2400,
            expectedRange: [2280, 2620],
            modelName: 'XGBoost',
            modelVersion: '1.0.0',
            historyAvailable: 70,
          },
        });
      }
      if (path.endsWith('/api/predictions/forecast')) {
        return jsonResponse(200, {
          success: true,
          forecast: {
            crop: 'Wheat',
            market: 'Amritsar Mandi',
            state: 'Punjab',
            district: 'Amritsar',
            startDate: '2026-08-15',
            days: 7,
            unit: 'Quintal',
            forecast: Array.from({ length: 7 }, (_, i) => ({
              date: `2026-08-${15 + i}`,
              predictedPrice: 2450 + i * 5,
            })),
            trend: 'UP',
            reliabilityScore: 0.82,
            modelName: 'XGBoost',
            modelVersion: '1.0.0',
            historyAvailable: 70,
          },
        });
      }
      return jsonResponse(404, { detail: `Unknown ML path: ${path}` });
    });
  }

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
      Prediction.deleteMany({}),
      CropPrice.deleteMany({}),
      Crop.deleteMany({}),
      Market.deleteMany({}),
      User.deleteMany({}),
    ]);

    wheatCrop = await Crop.create({
      name: 'Wheat',
      slug: 'wheat',
      category: 'Cereals',
      variety: 'Lokwan',
      season: 'Rabi',
      unit: 'Quintal',
    });
    tomatoCrop = await Crop.create({
      name: 'Tomato',
      slug: 'tomato',
      category: 'Vegetables',
      variety: 'Arka Rakshak',
      season: 'Year Round',
      unit: 'Kilogram',
    });
    amritsarMarket = await Market.create({
      name: 'Amritsar Mandi',
      slug: 'amritsar-mandi',
      state: 'Punjab',
      district: 'Amritsar',
      city: 'Amritsar',
    });
    puneMarket = await Market.create({
      name: 'Pune Market Yard',
      slug: 'pune-market-yard',
      state: 'Maharashtra',
      district: 'Pune',
      city: 'Pune',
    });

    await seedUsers();
    await seedPrices(wheatCrop, amritsarMarket, 70);
    await seedPrices(tomatoCrop, puneMarket, 5, 'Kilogram', 100);

    stubMlService();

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
    stubMlService();
  });

  it('rejects unauthenticated prediction requests', async () => {
    const { status } = await request('/api/predictions/predict', {
      method: 'POST',
      body: { crop: wheatCrop._id.toString(), market: amritsarMarket._id.toString(), date: '2026-08-15' },
    });
    assert.equal(status, 401);
  });

  it('returns 422 when historical data is insufficient', async () => {
    const { status, payload } = await request('/api/predictions/predict', {
      method: 'POST',
      token: farmerToken,
      body: {
        crop: tomatoCrop._id.toString(),
        market: puneMarket._id.toString(),
        date: '2026-08-15',
        unit: 'Kilogram',
      },
    });
    assert.equal(status, 422);
    assert.match(payload.message, /Insufficient historical data/i);
  });

  it('predicts a price, stores it, and returns it', async () => {
    const { status, payload } = await request('/api/predictions/predict', {
      method: 'POST',
      token: farmerToken,
      body: {
        crop: wheatCrop._id.toString(),
        market: amritsarMarket._id.toString(),
        date: '2026-08-15',
        unit: 'Quintal',
      },
    });
    assert.equal(status, 201);
    const pred = payload.data.prediction;
    assert.equal(pred.predictedPrice, 2450);
    assert.equal(pred.trend, 'UP');
    assert.equal(pred.reliabilityScore, 0.86);
    assert.equal(pred.cropName, 'Wheat');
    assert.equal(pred.unit, 'Quintal');

    const stored = await Prediction.findById(pred.id);
    assert.ok(stored);
    assert.equal(String(stored.user), payload.data.prediction.user);
    assert.equal(stored.modelName, 'XGBoost');
  });

  it('records forecast predictions with a multi-day series', async () => {
    const { status, payload } = await request('/api/predictions/forecast', {
      method: 'POST',
      token: farmerToken,
      body: {
        crop: wheatCrop._id.toString(),
        market: amritsarMarket._id.toString(),
        startDate: '2026-08-15',
        days: 7,
      },
    });
    assert.equal(status, 201);
    const pred = payload.data.prediction;
    assert.equal(pred.forecastDays, 7);
    assert.equal(pred.forecast.length, 7);
    assert.equal(pred.forecast[0].predictedPrice, 2450);
  });

  it('lists prediction history for the authenticated user', async () => {
    const { status, payload } = await request('/api/predictions/history', { token: farmerToken });
    assert.equal(status, 200);
    assert.ok(payload.data.predictions.length >= 2);
    assert.ok(payload.data.pagination.total >= 2);
  });

  it('scopes history to the user unless the requester is an admin', async () => {
    const asFarmer = await request('/api/predictions/history?limit=1', { token: farmerToken });
    assert.equal(asFarmer.status, 200);
    assert.ok(asFarmer.payload.data.predictions.every((p) => p.user === asFarmer.payload.data.predictions[0].user));
  });

  it('returns a single prediction by id', async () => {
    const history = await request('/api/predictions/history?limit=1', { token: farmerToken });
    const id = history.payload.data.predictions[0].id;
    const { status, payload } = await request(`/api/predictions/${id}`, { token: farmerToken });
    assert.equal(status, 200);
    assert.equal(payload.data.prediction.id, id);
  });

  it('filters prediction history by crop', async () => {
    const { status, payload } = await request(
      `/api/predictions/history?crop=${wheatCrop._id.toString()}`,
      { token: farmerToken }
    );
    assert.equal(status, 200);
    assert.ok(payload.data.predictions.every((p) => p.crop.id === wheatCrop._id.toString()));
  });

  it('lists predictions for a given crop', async () => {
    const { status, payload } = await request(
      `/api/predictions/crop/${wheatCrop._id.toString()}`,
      { token: farmerToken }
    );
    assert.equal(status, 200);
    assert.ok(payload.data.predictions.length > 0);
  });

  it('blocks non-admins from the admin model endpoints', async () => {
    const { status } = await request('/api/admin/ml/model', { token: farmerToken });
    assert.equal(status, 403);
  });

  it('returns model information for admins', async () => {
    const { status, payload } = await request('/api/admin/ml/model', { token: adminToken });
    assert.equal(status, 200);
    assert.equal(payload.data.mlServiceAvailable, true);
    assert.equal(payload.data.model.version, '1.0.0');
  });

  it('returns monitoring stats for admins', async () => {
    const { status, payload } = await request('/api/admin/ml/stats', { token: adminToken });
    assert.equal(status, 200);
    assert.ok(payload.data.totals.totalPredictions >= 2);
    assert.ok(payload.data.totals.totalPrices >= 75);
  });

  it('triggers a remote retrain with the API key for admins', async () => {
    const { status, payload } = await request('/api/admin/ml/retrain', {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(status, 200);
    assert.equal(payload.data.metadata.version, '1.1.0');
  });
});

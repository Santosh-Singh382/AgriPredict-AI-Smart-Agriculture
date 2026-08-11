import { describe, it, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/agri_predict_ai_phase3_test';
process.env.DATA_GOV_API_KEY = 'test-gov-key';
process.env.MANDI_BOOTSTRAP_DIR = './nonexistent-bootstrap-dir';

const { env } = await import('../../src/config/env.js');
const { default: app } = await import('../../src/app.js');
const Crop = (await import('../../src/models/Crop.js')).default;
const Market = (await import('../../src/models/Market.js')).default;
const CropPrice = (await import('../../src/models/CropPrice.js')).default;
const User = (await import('../../src/models/User.js')).default;
const DataImportRun = (await import('../../src/models/DataImportRun.js')).default;
const CropCategory = (await import('../../src/models/CropCategory.js')).default;
const importer = await import('../../src/services/mandiImportService.js');

const originalFetch = globalThis.fetch;

let baseUrl;

const FIXTURE = [
  { state: 'Kerala', district: 'Kozhikode(Calicut)', market: 'Mukkom Market', commodity: 'Tomato', variety: 'Deshi', arrival_date: '09/08/2026', min_price: 1800, max_price: 2200, modal_price: 2000 },
  { state: 'Kerala', district: 'Kozhikode(Calicut)', market: 'Mukkom Market', commodity: 'Tomato', variety: 'Hybrid', arrival_date: '08/08/2026', min_price: 1700, max_price: 2100, modal_price: 1900 },
  { state: 'Kerala', district: 'Kozhikode(Calicut)', market: 'Mukkom Market', commodity: 'Onion', variety: '1st Sort', arrival_date: '09/08/2026', min_price: 3200, max_price: 3600, modal_price: 3400 },
  { state: 'Kerala', district: 'Kozhikode(Calicut)', market: 'Mukkom Market', commodity: 'Onion', variety: '2nd Sort', arrival_date: '05/07/2026', min_price: 3000, max_price: 3400, modal_price: 3200 },
  { state: 'Maharashtra', district: 'Pune', market: 'Pune Market', commodity: 'Tomato', variety: 'Deshi', arrival_date: '06/08/2026', min_price: 1500, max_price: 1900, modal_price: 1700 },
  { state: 'Maharashtra', district: 'Pune', market: 'Pune Market', commodity: 'Tomato', variety: 'Deshi', arrival_date: '01/07/2026', min_price: 1400, max_price: 1800, modal_price: 1600 },
];

async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json();
  return { status: response.status, payload };
}

describe('Phase 3 API integration', () => {
  let server;
  let adminToken;
  let farmerToken;
  let tomatoId;
  let onionId;
  let mukkomId;
  let puneId;
  let manualPriceId;
  let govPriceId;

  before(async () => {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([
      Crop.deleteMany({}),
      Market.deleteMany({}),
      CropPrice.deleteMany({}),
      User.deleteMany({}),
      DataImportRun.deleteMany({}),
      CropCategory.deleteMany({}),
    ]);

    const admin = await User.create({
      fullName: 'Test Admin',
      email: 'phase3-admin@agripredict.ai',
      phone: '+919876543221',
      password: 'StrongPass1',
      role: 'admin',
      isVerified: true,
    });
    const farmer = await User.create({
      fullName: 'Test Farmer',
      email: 'phase3-farmer@agripredict.ai',
      phone: '+919876543222',
      password: 'StrongPass1',
      role: 'farmer',
      isVerified: true,
    });
    adminToken = jwt.sign({ id: admin._id.toString() }, env.jwt.accessSecret, { expiresIn: '15m' });
    farmerToken = jwt.sign({ id: farmer._id.toString() }, env.jwt.accessSecret, { expiresIn: '15m' });

    const originalFetchRecords = importer._internals.fetchRecords;
    mock.method(importer._internals, 'fetchRecords', async () => ({
      records: FIXTURE,
      bootstrap: true,
      dir: 'stub',
    }));
    await importer.runMandiImport({});
    importer._internals.fetchRecords = originalFetchRecords;

    const tomato = await Crop.findOne({ name: 'Tomato' });
    const onion = await Crop.findOne({ name: 'Onion' });
    const mukkom = await Market.findOne({ name: 'Mukkom Market' });
    const pune = await Market.findOne({ name: 'Pune Market' });
    tomatoId = tomato._id.toString();
    onionId = onion._id.toString();
    mukkomId = mukkom._id.toString();
    puneId = pune._id.toString();

    const govPrice = await CropPrice.findOne({ crop: tomato._id, market: mukkom._id });
    govPriceId = govPrice._id.toString();

    const manual = await CropPrice.create({
      crop: tomato._id,
      commodity: 'Tomato',
      market: pune._id,
      marketName: 'Pune Market',
      state: 'Maharashtra',
      district: 'Pune',
      date: new Date('2026-08-10T00:00:00.000Z'),
      minPrice: 900,
      maxPrice: 1200,
      modalPrice: 1000,
      unit: 'Quintal',
      source: 'Manual',
      remarks: 'manually recorded',
      createdBy: admin._id,
      dedupKey: `manual|${tomato._id}|${pune._id}|2026-08-10|Quintal`,
    });
    manualPriceId = manual._id.toString();

    server = app.listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  describe('public crop endpoints', () => {
    it('lists real crops without authentication', async () => {
      const { status, payload } = await api('/api/crops');
      assert.equal(status, 200);
      assert.equal(payload.data.pagination.total, 2);
      const names = payload.data.crops.map((crop) => crop.name);
      assert.ok(names.includes('Tomato'));
      assert.ok(names.includes('Onion'));
    });

    it('searches crops by name', async () => {
      const { status, payload } = await api('/api/crops?search=tom');
      assert.equal(status, 200);
      assert.equal(payload.data.pagination.total, 1);
      assert.equal(payload.data.crops[0].name, 'Tomato');
    });

    it('filters crops by state availability', async () => {
      const kerala = await api('/api/crops?state=Kerala');
      assert.equal(kerala.payload.data.pagination.total, 2);

      const maharashtra = await api('/api/crops?state=Maharashtra');
      assert.equal(maharashtra.status, 200);
      assert.equal(maharashtra.payload.data.pagination.total, 1);
      assert.equal(maharashtra.payload.data.crops[0].name, 'Tomato');
    });

    it('gets a crop with availability details', async () => {
      const { status, payload } = await api(`/api/crops/${tomatoId}`);
      assert.equal(status, 200);
      assert.equal(payload.data.crop.name, 'Tomato');
      assert.deepEqual(payload.data.availability.availableStates, ['Kerala', 'Maharashtra']);
      assert.equal(payload.data.availability.marketCount, 2);
      assert.ok(payload.data.availability.latestPrice);
      assert.equal(payload.data.availability.latestPrice.modalPrice, 1000);
      assert.equal(payload.data.availability.latestPrice.date.slice(0, 10), '2026-08-10');
    });

    it('lists crop varieties from dataset', async () => {
      const { status, payload } = await api(`/api/crops/${tomatoId}/varieties`);
      assert.equal(status, 200);
      assert.ok(payload.data.varieties.includes('Deshi'));
      assert.ok(payload.data.varieties.includes('Hybrid'));
      assert.equal(payload.data.source, 'data.gov.in');
    });

    it('returns reference crop categories when none are stored', async () => {
      const { status, payload } = await api('/api/crops/categories');
      assert.equal(status, 200);
      assert.ok(payload.data.categories.length > 0);
      assert.equal(payload.data.categories[0].categorySource, 'reference');
    });

    it('returns crop seasons', async () => {
      const { status, payload } = await api('/api/crops/seasons');
      assert.equal(status, 200);
      assert.ok(payload.data.seasons.length > 0);
    });

    it('rejects a malformed crop id', async () => {
      const { status } = await api('/api/crops/not-an-id');
      assert.equal(status, 400);
    });
  });

  describe('public market endpoints', () => {
    it('lists markets', async () => {
      const { status, payload } = await api('/api/markets');
      assert.equal(status, 200);
      assert.equal(payload.data.pagination.total, 2);
    });

    it('lists states with district and market counts', async () => {
      const { status, payload } = await api('/api/markets/states');
      assert.equal(status, 200);
      const states = payload.data.states.map((item) => item.state);
      assert.ok(states.includes('Kerala'));
      assert.ok(states.includes('Maharashtra'));
      const kerala = payload.data.states.find((item) => item.state === 'Kerala');
      assert.equal(kerala.districtCount, 1);
      assert.equal(kerala.marketCount, 1);
    });

    it('lists districts for a state', async () => {
      const { status, payload } = await api('/api/markets/states/Kerala');
      assert.equal(status, 200);
      const districts = payload.data.districts.map((item) => item.district);
      assert.ok(districts.includes('Kozhikode(Calicut)'));
    });

    it('returns 404 for an unknown state', async () => {
      const { status } = await api('/api/markets/states/Nowhere');
      assert.equal(status, 404);
    });

    it('lists markets by district', async () => {
      const { status, payload } = await api('/api/markets/districts/Pune');
      assert.equal(status, 200);
      assert.equal(payload.data.pagination.total, 1);
      assert.equal(payload.data.markets[0].name, 'Pune Market');
    });

    it('lists crops sold at a market with latest price', async () => {
      const { status, payload } = await api(`/api/markets/${mukkomId}/crops`);
      assert.equal(status, 200);
      const names = payload.data.crops.map((crop) => crop.name);
      assert.ok(names.includes('Tomato'));
      assert.ok(names.includes('Onion'));
      const tomato = payload.data.crops.find((crop) => crop.name === 'Tomato');
      assert.equal(tomato.latestPrice.modalPrice, 2000);
    });

    it('lists prices for a market', async () => {
      const { status, payload } = await api(`/api/markets/${puneId}/prices`);
      assert.equal(status, 200);
      assert.equal(payload.data.pagination.total, 3);
      assert.equal(payload.data.prices[0].date.slice(0, 10), '2026-08-10');
    });
  });

  describe('public price endpoints', () => {
    const withQuery = (params) => `/api/prices/current?${new URLSearchParams(params).toString()}`;

    it('returns the latest government price for a location', async () => {
      const { status, payload } = await api(
        withQuery({
          state: 'Kerala',
          district: 'Kozhikode(Calicut)',
          market: 'Mukkom Market',
          crop: 'Tomato',
          variety: 'Deshi',
        })
      );
      assert.equal(status, 200);
      assert.equal(payload.data.price.date.slice(0, 10), '2026-08-09');
      assert.equal(payload.data.isToday, false);
      assert.equal(payload.data.source, 'data.gov.in');
      assert.ok(payload.data.message.includes('Latest available'));
    });

    it('honors the as-of date', async () => {
      const { status, payload } = await api(
        withQuery({ crop: 'Tomato', state: 'Maharashtra', variety: 'Deshi', date: '2026-07-05' })
      );
      assert.equal(status, 200);
      assert.equal(payload.data.price.date.slice(0, 10), '2026-07-01');
    });

    it('returns 404 when no price data exists', async () => {
      const { status, payload } = await api(withQuery({ crop: 'Wheat', state: 'Kerala' }));
      assert.equal(status, 404);
      assert.ok(payload.message.includes('No government price data'));
    });

    it('returns history by crop name', async () => {
      const { status, payload } = await api('/api/prices/history?crop=Tomato&state=Kerala');
      assert.equal(status, 200);
      assert.equal(payload.data.pagination.total, 2);
      const dates = payload.data.prices.map((price) => price.date.slice(0, 10));
      assert.deepEqual(dates, ['2026-08-08', '2026-08-09']);
    });

    it('honors date range and variety filters', async () => {
      const qs = new URLSearchParams({
        crop: 'Tomato',
        state: 'Maharashtra',
        variety: 'Deshi',
        fromDate: '2026-07-01',
        toDate: '2026-08-10',
      }).toString();
      const { status, payload } = await api(`/api/prices/history?${qs}`);
      assert.equal(status, 200);
      assert.equal(payload.data.pagination.total, 2);
    });

    it('paginates history results', async () => {
      const { status, payload } = await api('/api/prices/history?crop=Tomato&state=Kerala&limit=1&page=1');
      assert.equal(status, 200);
      assert.equal(payload.data.pagination.total, 2);
      assert.equal(payload.data.prices.length, 1);
    });

    it('rejects invalid date filters', async () => {
      const { status } = await api('/api/prices/history?fromDate=garbage');
      assert.equal(status, 400);
    });

    it('rejects a malformed price id', async () => {
      const { status } = await api('/api/prices/not-an-id');
      assert.equal(status, 400);
    });
  });

  describe('price admin and official-record integrity', () => {
    it('requires authentication for import runs', async () => {
      const anon = await api('/api/prices/import-runs');
      assert.equal(anon.status, 401);

      const farmer = await api('/api/prices/import-runs', { token: farmerToken });
      assert.equal(farmer.status, 403);

      const admin = await api('/api/prices/import-runs', { token: adminToken });
      assert.equal(admin.status, 200);
      assert.ok(Array.isArray(admin.payload.data.runs));
      assert.ok(admin.payload.data.runs.length >= 1);
    });

    it('blocks updating a government price record', async () => {
      const { status, payload } = await api(`/api/prices/${govPriceId}`, {
        method: 'PUT',
        token: adminToken,
        body: { minPrice: 1 },
      });
      assert.equal(status, 400);
      assert.ok(payload.message.includes('source-controlled'));
    });

    it('blocks deleting a government price record', async () => {
      const { status, payload } = await api(`/api/prices/${govPriceId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(status, 400);
      assert.ok(payload.message.includes('source-controlled'));
    });

    it('allows updating a manually entered price', async () => {
      const { status, payload } = await api(`/api/prices/${manualPriceId}`, {
        method: 'PUT',
        token: adminToken,
        body: { minPrice: 950 },
      });
      assert.equal(status, 200);
      assert.equal(payload.data.price.minPrice, 950);
    });

    it('allows deleting a manually entered price', async () => {
      const { status } = await api(`/api/prices/${manualPriceId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(status, 200);
    });
  });

  describe('crop admin and dataset integrity', () => {
    it('rejects non-admin crop creation', async () => {
      const { status } = await api('/api/crops', {
        method: 'POST',
        token: farmerToken,
        body: { name: 'Pineapple' },
      });
      assert.equal(status, 403);
    });

    it('rejects crop names not present in the dataset', async () => {
      const { status, payload } = await api('/api/crops', {
        method: 'POST',
        token: adminToken,
        body: { name: 'Pineapple' },
      });
      assert.equal(status, 400);
      assert.ok(payload.message.includes('does not exist'));
    });

    it('rejects duplicate dataset crops', async () => {
      const { status } = await api('/api/crops', {
        method: 'POST',
        token: adminToken,
        body: { name: 'Tomato' },
      });
      assert.equal(status, 409);
    });

    it('allows metadata-only updates on dataset crops', async () => {
      const { status, payload } = await api(`/api/crops/${tomatoId}`, {
        method: 'PUT',
        token: adminToken,
        body: { category: 'Vegetables' },
      });
      assert.equal(status, 200);
      assert.equal(payload.data.crop.category, 'Vegetables');
      assert.equal(payload.data.crop.categorySource, 'admin');

      const filtered = await api('/api/crops?category=Vegetables');
      assert.equal(filtered.payload.data.pagination.total, 1);
    });

    it('blocks renaming a dataset crop', async () => {
      const { status, payload } = await api(`/api/crops/${tomatoId}`, {
        method: 'PUT',
        token: adminToken,
        body: { name: 'Tomato2' },
      });
      assert.equal(status, 400);
      assert.ok(payload.message.includes('source-controlled'));
    });

    it('blocks deleting a dataset crop', async () => {
      const { status, payload } = await api(`/api/crops/${tomatoId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(status, 400);
      assert.ok(payload.message.includes('Deactivate it instead'));
    });

    it('enforces admin-only category CRUD and in-use protection', async () => {
      const forbidden = await api('/api/crops/categories', {
        method: 'POST',
        token: farmerToken,
        body: { name: 'Millets' },
      });
      assert.equal(forbidden.status, 403);

      const created = await api('/api/crops/categories', {
        method: 'POST',
        token: adminToken,
        body: { name: 'Millets' },
      });
      assert.equal(created.status, 201);
      const categoryId = created.payload.data.category.id;

      const assigned = await api(`/api/crops/${onionId}`, {
        method: 'PUT',
        token: adminToken,
        body: { category: 'Millets' },
      });
      assert.equal(assigned.status, 200);

      const inUse = await api(`/api/crops/categories/${categoryId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(inUse.status, 400);
      assert.ok(inUse.payload.message.includes('assigned'));

      await api(`/api/crops/${onionId}`, {
        method: 'PUT',
        token: adminToken,
        body: { category: '' },
      });

      const updated = await api(`/api/crops/categories/${categoryId}`, {
        method: 'PUT',
        token: adminToken,
        body: { name: 'Millet Grains' },
      });
      assert.equal(updated.status, 200);

      const deleted = await api(`/api/crops/categories/${categoryId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(deleted.status, 200);
    });
  });

  describe('market admin and dataset integrity', () => {
    it('rejects non-admin market creation', async () => {
      const { status } = await api('/api/markets', {
        method: 'POST',
        token: farmerToken,
        body: { name: 'Test Market', state: 'Kerala', district: 'Kozhikode' },
      });
      assert.equal(status, 403);
    });

    it('allows admin to create and delete a non-dataset market', async () => {
      const created = await api('/api/markets', {
        method: 'POST',
        token: adminToken,
        body: { name: 'Test Market', state: 'Kerala', district: 'Kozhikode' },
      });
      assert.equal(created.status, 201);

      const deleted = await api(`/api/markets/${created.payload.data.market.id}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(deleted.status, 200);
    });

    it('blocks changing name/state/district of a dataset market', async () => {
      const { status, payload } = await api(`/api/markets/${mukkomId}`, {
        method: 'PUT',
        token: adminToken,
        body: { name: 'Renamed Market' },
      });
      assert.equal(status, 400);
      assert.ok(payload.message.includes('source-controlled'));
    });

    it('allows metadata-only updates on a dataset market', async () => {
      const { status, payload } = await api(`/api/markets/${mukkomId}`, {
        method: 'PUT',
        token: adminToken,
        body: { city: 'Kozhikode' },
      });
      assert.equal(status, 200);
      assert.equal(payload.data.market.city, 'Kozhikode');
    });

    it('blocks deleting a dataset market', async () => {
      const { status, payload } = await api(`/api/markets/${mukkomId}`, {
        method: 'DELETE',
        token: adminToken,
      });
      assert.equal(status, 400);
      assert.ok(payload.message.includes('Deactivate it instead'));
    });
  });

  describe('sync failure handling', () => {
    it('fails the import run and returns a service error when the live API fails', async () => {
      globalThis.fetch = mock.fn(async (url, options) => {
        if (String(url).startsWith(baseUrl)) return originalFetch(url, options);
        throw new Error('network down');
      });

      const { status, payload } = await api('/api/prices/sync', {
        method: 'POST',
        token: adminToken,
        body: { state: 'Bihar' },
      });
      assert.equal(status, 503);
      assert.ok(payload.message.includes('unavailable'));

      const failedRun = await DataImportRun.findOne({}).sort({ createdAt: -1 });
      assert.equal(failedRun.status, 'failed');
      assert.ok(failedRun.errorMessage.includes('unavailable'));

      globalThis.fetch = originalFetch;
      mock.restoreAll();
    });
  });
});

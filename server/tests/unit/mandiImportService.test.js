import { describe, it, before, after, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/agri_predict_ai_import_test';

const Crop = (await import('../../src/models/Crop.js')).default;
const Market = (await import('../../src/models/Market.js')).default;
const CropPrice = (await import('../../src/models/CropPrice.js')).default;
const DataImportRun = (await import('../../src/models/DataImportRun.js')).default;
const importer = await import('../../src/services/mandiImportService.js');

describe('mandi import normalization', () => {
  it('normalizeState aliases Keralam -> Kerala and title-cases ALL-CAPS states', () => {
    assert.equal(importer.normalizeState('Keralam'), 'Kerala');
    assert.equal(importer.normalizeState('MAHARASHTRA'), 'Maharashtra');
    assert.equal(importer.normalizeState('Kerala'), 'Kerala');
    assert.equal(importer.normalizeState('  Tamil Nadu '), 'Tamil Nadu');
    assert.equal(importer.normalizeState(''), '');
  });

  it('normalizePlace title-cases only when source is entirely uppercase', () => {
    assert.equal(importer.normalizePlace('MUKKOM MARKET'), 'Mukkom Market');
    assert.equal(importer.normalizePlace('Kozhikode(Calicut)'), 'Kozhikode(Calicut)');
    assert.equal(importer.normalizePlace('Mumbai'), 'Mumbai');
    assert.equal(importer.normalizePlace(''), '');
  });

  it('parseArrivalDate parses DD/MM/YYYY and rejects garbage', () => {
    assert.equal(importer.parseArrivalDate('09/08/2026'), '2026-08-09');
    assert.equal(importer.parseArrivalDate('1/2/2026'), '2026-02-01');
    assert.equal(importer.parseArrivalDate('31/02/2026'), null);
    assert.equal(importer.parseArrivalDate('not-a-date'), null);
    assert.equal(importer.parseArrivalDate(''), null);
  });

  it('isPlaceholderVariety treats empty/other/nil as placeholders', () => {
    assert.equal(importer.isPlaceholderVariety(''), true);
    assert.equal(importer.isPlaceholderVariety('Other'), true);
    assert.equal(importer.isPlaceholderVariety('N/A'), true);
    assert.equal(importer.isPlaceholderVariety('Deshi'), false);
  });

  it('buildDedupKey is deterministic and case/whitespace insensitive', () => {
    const a = importer.buildDedupKey({
      state: 'Kerala',
      district: 'Kozhikode(Calicut)',
      market: 'Mukkom Market',
      commodity: 'Apple',
      variety: 'Other',
      arrivalDate: '2026-08-09',
      unit: 'Quintal',
    });
    const b = importer.buildDedupKey({
      state: ' kerala ',
      district: 'KOZHIKODE(CALICUT)',
      market: 'mukkom market',
      commodity: 'apple',
      variety: 'other',
      arrivalDate: '2026-08-09',
      unit: 'Quintal',
    });
    assert.equal(a, b);
    assert.equal(a.length, 64);
  });

  it('normalizeRecord extracts canonical + original values', () => {
    const canonical = importer.normalizeRecord(
      {
        state: 'Keralam',
        district: 'MUKKOM',
        market: 'MUKKOM MARKET',
        commodity: 'APPLE',
        variety: 'Other',
        arrival_date: '09/08/2026',
        min_price: '26500',
        max_price: '27500',
        modal_price: '27000',
      },
      'run-1'
    );
    assert.equal(canonical.state, 'Kerala');
    assert.equal(canonical.district, 'Mukkom');
    assert.equal(canonical.arrivalDate, '2026-08-09');
    assert.equal(canonical.minPrice, 26500);
    assert.equal(canonical.maxPrice, 27500);
    assert.equal(canonical.modalPrice, 27000);
    assert.equal(canonical.source, 'data.gov.in');
    assert.equal(canonical.importRunId, 'run-1');
    assert.equal(canonical.originalState, 'Keralam');
    assert.equal(canonical.originalVariety, 'Other');
    assert.ok(canonical.dedupKey);
  });

  it('validateCanonical flags missing fields, bad dates and impossible prices', () => {
    const base = {
      state: 'Kerala',
      district: 'Kozhikode(Calicut)',
      market: 'Mukkom Market',
      commodity: 'Apple',
      arrivalDate: '2026-08-09',
      minPrice: 100,
      maxPrice: 200,
      modalPrice: 150,
    };
    assert.equal(importer.validateCanonical({ ...base }).valid, true);
    assert.equal(importer.validateCanonical({ ...base, state: '' }).valid, false);
    assert.equal(importer.validateCanonical({ ...base, arrivalDate: null }).valid, false);
    assert.equal(importer.validateCanonical({ ...base, minPrice: 200, maxPrice: 100 }).valid, false);
    assert.equal(importer.validateCanonical({ ...base, modalPrice: 999 }).valid, false);
    assert.equal(importer.validateCanonical({ ...base, minPrice: -5 }).valid, false);
  });
});

describe('runMandiImport', () => {
  before(async () => {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([
      Crop.deleteMany({}),
      Market.deleteMany({}),
      CropPrice.deleteMany({}),
      DataImportRun.deleteMany({}),
    ]);
  });

  after(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  const FIXTURE = [
    { state: 'Kerala', district: 'Kozhikode(Calicut)', market: 'Mukkom Market', commodity: 'Apple', variety: 'Other', arrival_date: '09/08/2026', min_price: 26500, max_price: 27500, modal_price: 27000 },
    { state: 'Keralam', district: 'Kozhikode(Calicut)', market: 'Mukkom Market', commodity: 'Apple', variety: 'Other', arrival_date: '09/08/2026', min_price: 26500, max_price: 27500, modal_price: 27000 },
    { state: 'Kerala', district: 'Kozhikode(Calicut)', market: 'Mukkom Market', commodity: 'Tomato', variety: 'Deshi', arrival_date: '09/08/2026', min_price: 2000, max_price: 1000, modal_price: 1500 },
    { state: 'Kerala', district: 'Kozhikode(Calicut)', market: 'Mukkom Market', commodity: 'Onion', variety: '', arrival_date: '09/08/2026', min_price: 3200, max_price: 3600, modal_price: 3400 },
  ];

  async function stubFetch(records = FIXTURE) {
    const original = importer._internals.fetchRecords;
    mock.method(importer._internals, 'fetchRecords', async () => ({
      records,
      bootstrap: true,
      dir: 'stub',
    }));
    return original;
  }

  it('imports valid records, skips invalid + in-memory duplicates, upserts crop/market', async () => {
    await stubFetch();
    const summary = await importer.runMandiImport({});

    assert.equal(summary.fetched, 4);
    assert.equal(summary.skippedInvalid, 1);
    assert.equal(summary.imported, 2);
    assert.equal(summary.skippedDuplicate, 1);
    assert.equal(summary.cropsFound, 2);
    assert.equal(summary.marketsFound, 1);
    assert.deepEqual(summary.statesFound, ['Kerala']);

    const apple = await Crop.findOne({ name: 'Apple' });
    assert.ok(apple);
    assert.deepEqual(apple.varieties, []);

    const onion = await Crop.findOne({ name: 'Onion' });
    assert.ok(onion);
    assert.deepEqual(onion.varieties, []);

    const tomato = await Crop.findOne({ name: 'Tomato' });
    assert.equal(tomato, null);

    const market = await Market.findOne({ name: 'Mukkom Market' });
    assert.ok(market);
    assert.equal(market.state, 'Kerala');

    const prices = await CropPrice.find().lean();
    assert.equal(prices.length, 2);
    for (const price of prices) {
      assert.equal(price.source, 'data.gov.in');
      assert.ok(price.dedupKey);
      assert.equal(price.variety, null);
      assert.equal(price.unit, 'Quintal');
    }

    const run = await DataImportRun.findOne({}).sort({ createdAt: -1 });
    assert.equal(run.status, 'completed');
    assert.equal(run.recordsInserted, 2);

    const runs = await DataImportRun.find({});
    assert.equal(runs.length, 1);
  });

  it('is idempotent: a second run imports zero new records', async () => {
    await stubFetch();
    const summary = await importer.runMandiImport({});

    assert.equal(summary.fetched, 4);
    assert.equal(summary.skippedInvalid, 1);
    assert.equal(summary.imported, 0);
    assert.equal(summary.skippedDuplicate, 3);

    const prices = await CropPrice.find().lean();
    assert.equal(prices.length, 2);
  });

  it('marks the import run as failed and rethrows on fetch error', async () => {
    const original = importer._internals.fetchRecords;
    mock.method(importer._internals, 'fetchRecords', async () => {
      throw new Error('network down');
    });

    await assert.rejects(() => importer.runMandiImport({}), /network down/);

    const run = await DataImportRun.findOne({}).sort({ createdAt: -1 });
    assert.equal(run.status, 'failed');
    assert.equal(run.errorMessage, 'network down');

    importer._internals.fetchRecords = original;
  });
});

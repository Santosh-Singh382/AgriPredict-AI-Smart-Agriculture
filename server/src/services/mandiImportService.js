import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import Crop from '../models/Crop.js';
import Market from '../models/Market.js';
import CropPrice from '../models/CropPrice.js';
import DataImportRun from '../models/DataImportRun.js';
import { env } from '../config/env.js';
import { createPriceProvider } from './priceProvider.js';
import { AppError } from '../utils/AppError.js';
import { slugify } from '../utils/slugify.js';

/**
 * Phase 3 mandi ingestion.
 *
 * Imports the REAL government dataset "Current Daily Price of Various
 * Commodities from Various Markets (Mandi)" (data.gov.in resource
 * 9ef84268-d588-465a-a308-a864a43d0070) into the crops / markets / crop_prices
 * collections of the `agripredict` database.
 *
 * Data sources (never fabricated):
 *   1. Bootstrap: raw pages already downloaded by the ml-service pipeline
 *      (MANDI_BOOTSTRAP_DIR, e.g. ../ml-service/data/raw/2026-08-09).
 *   2. Live: the data.gov.in API via PriceProvider.
 *
 * Normalization mirrors ml-service/app/pipeline/{schema,validation}.py:
 *   - whitespace collapsed, "Keralam" -> "Kerala", title-cased only when the
 *     source value is entirely uppercase
 *   - original values preserved in originalState/District/Market/Commodity/Variety
 *   - arrival dates parsed from DD/MM/YYYY
 *   - deduplicated by a deterministic key over
 *     state|district|market|commodity|variety|arrivalDate|unit
 */

export const SOURCE = 'data.gov.in';
export const SOURCE_DATASET = 'Current Daily Price of Various Commodities from Various Markets (Mandi)';
export const SOURCE_RESOURCE_ID = '9ef84268-d588-465a-a308-a864a43d0070';

const STATE_ALIASES = { keralam: 'Kerala' };

const VARIETY_PLACEHOLDERS = new Set([
  '',
  'other',
  'others',
  '-',
  '--',
  'na',
  'n/a',
  'nil',
  'none',
  'not available',
  'not applicable',
]);

function collapse(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeState(value) {
  const v = collapse(value);
  if (!v) return '';
  const aliased = STATE_ALIASES[v.toLowerCase()] || v;
  if (aliased === aliased.toUpperCase() || aliased === aliased.toLowerCase()) {
    return aliased.charAt(0).toUpperCase() + aliased.slice(1).toLowerCase();
  }
  return aliased;
}

export function normalizePlace(value) {
  const v = collapse(value);
  if (!v) return '';
  if (v === v.toUpperCase()) {
    return v.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return v;
}

export function normalizeNameKey(value) {
  return collapse(value).toLowerCase();
}

export function parseArrivalDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : dateKey(value);
  }
  const v = collapse(value);
  if (!v) return null;
  const match = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    ) {
      return dateKey(date);
    }
    return null;
  }
  const parsed = new Date(`${v}T00:00:00.000Z`);
  if (!Number.isNaN(parsed.getTime())) return dateKey(parsed);
  return null;
}

export function dateKey(date) {
  if (typeof date === 'string') return date.slice(0, 10);
  const d = new Date(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parsePrice(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isPlaceholderVariety(value) {
  return VARIETY_PLACEHOLDERS.has(collapse(value).toLowerCase());
}

export function buildDedupKey({ state, district, market, commodity, variety, arrivalDate, unit }) {
  const parts = [
    state,
    district,
    market,
    commodity,
    variety || '',
    arrivalDate || '',
    unit || '',
  ];
  const key = parts.map((part) => collapse(part).toLowerCase()).join('|');
  return crypto.createHash('sha256').update(key, 'utf8').digest('hex');
}

export function normalizeRecord(raw, importRunId) {
  const originalState = collapse(raw.state ?? raw.State ?? '');
  const originalDistrict = collapse(raw.district ?? raw.District ?? '');
  const originalMarket = collapse(raw.market ?? raw.Market ?? '');
  const originalCommodity = collapse(raw.commodity ?? raw.Commodity ?? '');
  const originalVariety = collapse(raw.variety ?? raw.Variety ?? '');

  const arrivalRaw = raw.arrival_date ?? raw.arrivalDate ?? raw.Arrival_Date ?? raw.date ?? null;
  const arrivalDate = parseArrivalDate(arrivalRaw);
  const unit = raw.unit || env.mandi.unit;

  const minPrice = parsePrice(raw.minPrice ?? raw.min_price ?? raw['Min Price']);
  const maxPrice = parsePrice(raw.maxPrice ?? raw.max_price ?? raw['Max Price']);
  const modalPrice = parsePrice(raw.modalPrice ?? raw.modal_price ?? raw['Modal Price']);

  const canonical = {
    state: normalizeState(originalState),
    district: normalizePlace(originalDistrict),
    market: normalizePlace(originalMarket),
    commodity: normalizePlace(originalCommodity),
    variety: normalizePlace(originalVariety),
    arrivalDate,
    _rawArrivalDate: arrivalRaw ? collapse(arrivalRaw) : '',
    minPrice,
    maxPrice,
    modalPrice,
    unit,
    originalState,
    originalDistrict,
    originalMarket,
    originalCommodity,
    originalVariety,
    source: SOURCE,
    sourceDataset: SOURCE_DATASET,
    sourceResourceId: SOURCE_RESOURCE_ID,
    importRunId,
  };

  canonical.dedupKey = buildDedupKey(canonical);
  return canonical;
}

export function validateCanonical(canonical, today = null) {
  const issues = [];
  const todayKey = dateKey(today || new Date());

  if (!canonical.state) issues.push('missingState');
  if (!canonical.district) issues.push('missingDistrict');
  if (!canonical.market) issues.push('missingMarket');
  if (!canonical.commodity) issues.push('missingCommodity');

  if (!canonical.arrivalDate) {
    issues.push(canonical._rawArrivalDate ? 'invalidDate' : 'missingDate');
  } else if (canonical.arrivalDate > todayKey || canonical.arrivalDate < '2000-01-01') {
    issues.push('invalidDate');
  }

  for (const field of ['minPrice', 'maxPrice', 'modalPrice']) {
    const value = canonical[field];
    if (value === null || value === undefined) {
      issues.push(`missing${field[0].toUpperCase()}${field.slice(1)}`);
    } else if (value < 0) {
      issues.push('invalidPrice');
    }
  }

  if (
    canonical.minPrice != null &&
    canonical.maxPrice != null &&
    canonical.minPrice > canonical.maxPrice
  ) {
    issues.push('invalidPrice');
  }
  if (
    canonical.modalPrice != null &&
    canonical.minPrice != null &&
    canonical.maxPrice != null &&
    !(canonical.modalPrice >= canonical.minPrice && canonical.modalPrice <= canonical.maxPrice)
  ) {
    issues.push('invalidPrice');
  }

  return { valid: issues.length === 0, issues };
}

function makeRunId(stateFilter) {
  const stamp = new Date()
    .toISOString()
    .replace(/[-:T]/g, '')
    .replace(/\.\d{3}Z$/, '');
  const random = crypto.randomBytes(3).toString('hex');
  return `${stamp}_${random}_import_${stateFilter || 'all'}`;
}

function matchesFilter(value, filter) {
  if (!filter) return true;
  return collapse(value).toLowerCase() === collapse(filter).toLowerCase();
}

async function readRawPages(dirPath) {
  const files = (await fs.readdir(dirPath)).filter((name) => name.startsWith('page_')).sort();
  const records = [];
  for (const file of files) {
    const raw = JSON.parse(await fs.readFile(path.join(dirPath, file), 'utf8'));
    const page = Array.isArray(raw.records) ? raw.records : [];
    for (const record of page) records.push(record);
  }
  return records;
}

async function findBootstrapDir(baseDir) {
  if (!baseDir) return null;
  const resolved = path.resolve(process.cwd(), baseDir);
  let entries;
  try {
    entries = await fs.readdir(resolved, { withFileTypes: true });
  } catch {
    return null;
  }
  const dateDirs = entries
    .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();
  for (const dir of dateDirs.reverse()) {
    const dirPath = path.join(resolved, dir);
    try {
      const files = await fs.readdir(dirPath);
      if (files.some((file) => file.startsWith('page_'))) return dirPath;
    } catch {
      // keep scanning
    }
  }
  return null;
}

async function fetchRecords({ state = '', district = '', market = '', commodity = '' }) {
  const bootstrapDir = await findBootstrapDir(env.mandi.bootstrapDir);
  if (bootstrapDir) {
    const records = await readRawPages(bootstrapDir);
    return {
      records: records.filter(
        (raw) =>
          matchesFilter(raw.state, state) &&
          matchesFilter(raw.district, district) &&
          matchesFilter(raw.market, market) &&
          matchesFilter(raw.commodity, commodity)
      ),
      bootstrap: true,
      dir: bootstrapDir,
    };
  }

  const provider = createPriceProvider({
    apiKey: env.mandi.apiKey,
    baseUrl: env.mandi.baseUrl,
    resourceId: env.mandi.resourceId,
    timeout: env.mandi.timeout,
    pageSize: env.mandi.pageSize,
    maxRecords: env.mandi.maxRecords,
  });
  if (!provider.isConfigured) {
    throw new AppError(
      'The government price source is not configured and no downloaded data is available. Set DATA_GOV_API_KEY (or PRICE_API_KEY) in server/.env.',
      501
    );
  }
  const records = await provider.getPrices({ state, district, market, commodity });
  return { records, bootstrap: false, dir: null };
}

async function upsertCrop(commodity, varieties) {
  const normalizedName = normalizeNameKey(commodity);
  const realVarieties = [...new Set(varieties.filter((variety) => !isPlaceholderVariety(variety)))];

  const existing = await Crop.findOne({ normalizedName });
  if (existing) {
    if (realVarieties.length) {
      await Crop.updateOne({ _id: existing._id }, { $addToSet: { varieties: { $each: realVarieties } } });
    }
    if (!existing.source) {
      await Crop.updateOne(
        { _id: existing._id },
        { $set: { source: SOURCE, sourceDataset: SOURCE_DATASET } }
      );
    }
    return existing._id;
  }

  const doc = await Crop.create({
    name: commodity,
    normalizedName,
    slug: slugify(commodity),
    varieties: realVarieties,
    category: '',
    categorySource: 'unknown',
    season: 'unknown',
    seasonSource: 'unknown',
    source: SOURCE,
    sourceDataset: SOURCE_DATASET,
    status: 'active',
  });
  return doc._id;
}

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function upsertMarket(market, state, district) {
  const normalizedName = normalizeNameKey(market);
  const existing = await Market.findOne({
    normalizedName,
    state: { $regex: new RegExp(`^${escapeRegex(state)}$`, 'i') },
    district: { $regex: new RegExp(`^${escapeRegex(district)}$`, 'i') },
  });
  if (existing) {
    if (!existing.source) {
      await Market.updateOne(
        { _id: existing._id },
        { $set: { source: SOURCE, sourceDataset: SOURCE_DATASET } }
      );
    }
    return existing._id;
  }

  const doc = await Market.create({
    name: market,
    normalizedName,
    slug: slugify(market),
    state,
    district,
    source: SOURCE,
    sourceDataset: SOURCE_DATASET,
    status: 'active',
  });
  return doc._id;
}

/**
 * Run a full mandi import. Idempotent: official records are never modified,
 * crops/markets are upserted by normalized key, and price records are
 * deduplicated by a deterministic key (no duplicate imports).
 *
 * @returns {Promise<object>} summary with fetched/imported/skipped* counts + run metadata
 */
export async function runMandiImport({ state = '', district = '', market = '', commodity = '' } = {}) {
  const runId = makeRunId(state);
  const run = await DataImportRun.create({
    runId,
    source: SOURCE,
    datasetName: SOURCE_DATASET,
    startedAt: new Date(),
    status: 'running',
  });

  try {
    const { records, bootstrap } = await _internals.fetchRecords({ state, district, market, commodity });

    let fetched = 0;
    let invalid = 0;
    let inMemoryDuplicates = 0;
    const valid = [];
    const seen = new Set();

    for (const raw of records) {
      fetched += 1;
      const canonical = normalizeRecord(raw, runId);
      if (state && canonical.state.toLowerCase() !== collapse(state).toLowerCase()) continue;
      if (district && canonical.district.toLowerCase() !== collapse(district).toLowerCase()) continue;
      if (market && canonical.market.toLowerCase() !== collapse(market).toLowerCase()) continue;
      if (commodity && canonical.commodity.toLowerCase() !== collapse(commodity).toLowerCase()) continue;

      const { valid: ok } = validateCanonical(canonical);
      if (!ok) {
        invalid += 1;
        continue;
      }
      if (seen.has(canonical.dedupKey)) {
        inMemoryDuplicates += 1;
        continue;
      }
      seen.add(canonical.dedupKey);
      valid.push(canonical);
    }

    if (valid.length === 0) {
      const message = 'No government price data is available for the requested location.';
      await DataImportRun.updateOne(
        { _id: run._id },
        {
          $set: {
            status: 'completed',
            completedAt: new Date(),
            recordsFetched: fetched,
            recordsInvalid: invalid,
            recordsSkipped: inMemoryDuplicates,
            errorMessage: '',
          },
        }
      );
      return {
        runId,
        source: SOURCE,
        datasetName: SOURCE_DATASET,
        fetched,
        imported: 0,
        updated: 0,
        skippedUnmatched: 0,
        skippedDuplicate: inMemoryDuplicates,
        skippedInvalid: invalid,
        matched: 0,
        statesFound: [],
        marketsFound: 0,
        cropsFound: 0,
        dateFrom: null,
        dateTo: null,
        bootstrap,
        message,
      };
    }

    const cropVarieties = new Map();
    for (const record of valid) {
      if (!cropVarieties.has(record.commodity)) cropVarieties.set(record.commodity, []);
      cropVarieties.get(record.commodity).push(record.variety);
    }

    const cropsFound = cropVarieties.size;
    const marketsFound = new Set(valid.map((record) => record.market.toLowerCase())).size;
    const statesFound = [...new Set(valid.map((record) => record.state))].sort();
    const dates = valid.map((record) => record.arrivalDate).filter(Boolean).sort();
    const dateFrom = dates.length ? new Date(`${dates[0]}T00:00:00.000Z`) : null;
    const dateTo = dates.length ? new Date(`${dates[dates.length - 1]}T00:00:00.000Z`) : null;

    const cropIds = new Map();
    for (const [commodity, varieties] of cropVarieties) {
      const cropId = await upsertCrop(commodity, varieties);
      cropIds.set(commodity.toLowerCase(), cropId);
    }

    const marketIds = new Map();
    for (const record of valid) {
      const key = `${record.state.toLowerCase()}||${record.district.toLowerCase()}||${record.market.toLowerCase()}`;
      if (!marketIds.has(key)) {
        marketIds.set(key, await upsertMarket(record.market, record.state, record.district));
      }
    }

    const keys = valid.map((record) => record.dedupKey);
    const existing = await CropPrice.find({ dedupKey: { $in: keys } }).select('dedupKey').lean();
    const existingSet = new Set(existing.map((doc) => doc.dedupKey));

    const fresh = valid.filter((record) => !existingSet.has(record.dedupKey));
    const dbDuplicates = valid.length - fresh.length;

    const docs = fresh.map((record) => {
      const marketKey = `${record.state.toLowerCase()}||${record.district.toLowerCase()}||${record.market.toLowerCase()}`;
      return {
        crop: cropIds.get(record.commodity.toLowerCase()),
        commodity: record.commodity,
        variety: isPlaceholderVariety(record.variety) ? null : record.variety,
        market: marketIds.get(marketKey),
        marketName: record.market,
        state: record.state,
        district: record.district,
        date: new Date(`${record.arrivalDate}T00:00:00.000Z`),
        minPrice: record.minPrice,
        maxPrice: record.maxPrice,
        modalPrice: record.modalPrice,
        unit: record.unit,
        source: SOURCE,
        sourceDataset: SOURCE_DATASET,
        sourceRecordId: null,
        importRunId: runId,
        dedupKey: record.dedupKey,
        originalState: record.originalState,
        originalDistrict: record.originalDistrict,
        originalMarket: record.originalMarket,
        originalCommodity: record.originalCommodity,
        originalVariety: record.originalVariety,
      };
    });

    let inserted = 0;
    let skipped = dbDuplicates;
    if (docs.length) {
      const result = await CropPrice.bulkWrite(
        docs.map((doc) => ({ insertOne: { document: doc } })),
        { ordered: false }
      );
      inserted = result.insertedCount || 0;
      if (result.writeErrors && result.writeErrors.length) {
        skipped += result.writeErrors.length;
      }
    }

    await DataImportRun.updateOne(
      { _id: run._id },
      {
        $set: {
          status: 'completed',
          completedAt: new Date(),
          recordsFetched: fetched,
          recordsInserted: inserted,
          recordsUpdated: 0,
          recordsSkipped: skipped + inMemoryDuplicates,
          recordsInvalid: invalid,
          statesFound,
          marketsFound,
          cropsFound,
          dateFrom,
          dateTo,
          errorMessage: '',
        },
      }
    );

    return {
      runId,
      source: SOURCE,
      datasetName: SOURCE_DATASET,
      fetched,
      imported: inserted,
      updated: 0,
      skippedUnmatched: 0,
      skippedDuplicate: skipped + inMemoryDuplicates,
      skippedInvalid: invalid,
      matched: valid.length,
      statesFound,
      marketsFound,
      cropsFound,
      dateFrom,
      dateTo,
      bootstrap,
    };
  } catch (error) {
    await DataImportRun.updateOne(
      { _id: run._id },
      {
        $set: {
          status: 'failed',
          completedAt: new Date(),
          errorMessage: error.message || 'Import failed.',
        },
      }
    ).catch(() => {});
    throw error;
  }
}

export const _internals = {
  findBootstrapDir,
  readRawPages,
  fetchRecords,
};

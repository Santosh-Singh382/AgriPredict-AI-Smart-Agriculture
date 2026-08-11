import fs from 'fs';
import Crop from '../models/Crop.js';
import Market from '../models/Market.js';
import CropPrice from '../models/CropPrice.js';
import { UNITS } from '../models/Crop.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AppError } from '../utils/AppError.js';
import { getPagination } from '../utils/pagination.js';
import { serializePrice } from '../utils/serializers.js';
import { createCsvParser, missingRequiredColumns, normalizeCsvRow } from '../utils/csv.js';
import { startOfDay, endOfDay, resolveRangeStart } from '../utils/dateRange.js';
import { env } from '../config/env.js';
import { syncRealPrices } from '../services/priceSyncService.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PRICE_POPULATE = [
  { path: 'crop', select: 'name' },
  { path: 'market', select: 'name state district' },
];

const dateRangeFromQuery = (req) => {
  const { from, to } = req.query;
  return {
    from: from ? new Date(from) : null,
    to: to ? new Date(to) : null,
  };
};

async function verifyCropAndMarket(cropId, marketId) {
  const [crop, market] = await Promise.all([
    Crop.exists({ _id: cropId }),
    Market.exists({ _id: marketId }),
  ]);
  if (!crop) throw new AppError('Selected crop does not exist.', 400);
  if (!market) throw new AppError('Selected market does not exist.', 400);
}

async function assertUniquePrice(cropId, marketId, date, unit, excludeId = null) {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);

  const query = {
    crop: cropId,
    market: marketId,
    date: { $gte: start, $lte: end },
    unit,
  };
  if (excludeId) query._id = { $ne: excludeId };

  const existing = await CropPrice.findOne(query);
  if (existing) {
    throw new AppError('A price entry already exists for this crop, market, date and unit.', 409);
  }
}

function normalizeDate(date) {
  return startOfDay(date);
}

export const getAllPrices = asyncHandler(async (req, res) => {
  const {
    search = '',
    crop = '',
    market = '',
    unit = '',
    from = '',
    to = '',
    state = '',
    district = '',
    commodity = '',
  } = req.query;
  const { page, limit, skip } = getPagination(req, 20);

  const query = {};

  if (crop) query.crop = crop;
  if (market) query.market = market;
  if (unit && UNITS.includes(unit)) query.unit = unit;
  if (state) query.state = { $regex: new RegExp(`^${escapeRegex(state.trim())}$`, 'i') };
  if (district) query.district = { $regex: new RegExp(`^${escapeRegex(district.trim())}$`, 'i') };
  if (commodity) query.commodity = { $regex: escapeRegex(commodity.trim()), $options: 'i' };

  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      query.date.$lte = end;
    }
  }

  if (search) {
    const pattern = escapeRegex(search.trim());
    const [cropIds, marketIds] = await Promise.all([
      Crop.find({
        $or: [{ name: { $regex: pattern, $options: 'i' } }, { variety: { $regex: pattern, $options: 'i' } }],
      }).distinct('_id'),
      Market.find({
        $or: [
          { name: { $regex: pattern, $options: 'i' } },
          { district: { $regex: pattern, $options: 'i' } },
          { state: { $regex: pattern, $options: 'i' } },
        ],
      }).distinct('_id'),
    ]);
    query.$or = [{ crop: { $in: cropIds } }, { market: { $in: marketIds } }];
  }

  const [prices, total] = await Promise.all([
    CropPrice.find(query)
      .populate(PRICE_POPULATE)
      .sort({ date: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    CropPrice.countDocuments(query),
  ]);

  res.json({
    success: true,
    data: {
      prices: prices.map(serializePrice),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    },
  });
});

export const getPriceById = asyncHandler(async (req, res) => {
  const price = await CropPrice.findById(req.params.id).populate(PRICE_POPULATE);
  if (!price) {
    throw new AppError('Price entry not found.', 404);
  }
  res.json({ success: true, data: { price: serializePrice(price) } });
});

export const createPrice = asyncHandler(async (req, res) => {
  const { crop, market, date, minPrice, maxPrice, modalPrice } = req.body;

  await verifyCropAndMarket(crop, market);

  const normalizedDate = normalizeDate(date);
  const unit = req.body.unit || 'Quintal';

  await assertUniquePrice(crop, market, normalizedDate, unit);

  const price = await CropPrice.create({
    crop,
    market,
    date: normalizedDate,
    minPrice,
    maxPrice,
    modalPrice,
    unit,
    source: req.body.source || '',
    remarks: req.body.remarks || '',
    createdBy: req.user?._id || null,
  });

  const populated = await price.populate(PRICE_POPULATE);

  res.status(201).json({
    success: true,
    message: 'Price entry added successfully.',
    data: { price: serializePrice(populated) },
  });
});

export const updatePrice = asyncHandler(async (req, res) => {
  const price = await CropPrice.findById(req.params.id);
  if (!price) {
    throw new AppError('Price entry not found.', 404);
  }

  if (price.source === 'data.gov.in') {
    throw new AppError(
      'Government price records are source-controlled and cannot be modified. Use "Sync from API" to update them from data.gov.in.',
      400
    );
  }

  const nextCrop = req.body.crop ?? price.crop;
  const nextMarket = req.body.market ?? price.market;
  const nextUnit = req.body.unit ?? price.unit;
  const nextDate = req.body.date ? normalizeDate(req.body.date) : price.date;

  if (req.body.crop || req.body.market) {
    await verifyCropAndMarket(nextCrop, nextMarket);
  }

  if (req.body.crop || req.body.market || req.body.date || req.body.unit) {
    const changed =
      String(nextCrop) !== String(price.crop) ||
      String(nextMarket) !== String(price.market) ||
      nextUnit !== price.unit ||
      nextDate.getTime() !== new Date(price.date).getTime();

    if (changed) {
      await assertUniquePrice(nextCrop, nextMarket, nextDate, nextUnit, price._id);
    }
  }

  const allowedFields = ['crop', 'market', 'date', 'minPrice', 'maxPrice', 'modalPrice', 'unit', 'source', 'remarks'];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      price[field] = field === 'date' ? normalizeDate(req.body[field]) : req.body[field];
    }
  });

  await price.save();
  const populated = await price.populate(PRICE_POPULATE);

  res.json({
    success: true,
    message: 'Price entry updated successfully.',
    data: { price: serializePrice(populated) },
  });
});

export const deletePrice = asyncHandler(async (req, res) => {
  const price = await CropPrice.findById(req.params.id);
  if (!price) {
    throw new AppError('Price entry not found.', 404);
  }

  if (price.source === 'data.gov.in') {
    throw new AppError(
      'Government price records are source-controlled and cannot be deleted.',
      400
    );
  }

  await price.deleteOne();

  res.json({ success: true, message: 'Price entry deleted successfully.' });
});

function resolvePriceFilter(value, { idField, nameField }) {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (/^[0-9a-fA-F]{24}$/.test(trimmed)) {
    return { [idField]: trimmed };
  }
  return { [nameField]: { $regex: escapeRegex(trimmed), $options: 'i' } };
}

function buildPriceQuery(query) {
  const {
    state = '',
    district = '',
    market = '',
    crop = '',
    commodity = '',
    variety = '',
    fromDate = '',
    toDate = '',
    from = '',
    to = '',
  } = query;

  const match = {};
  if (state) match.state = { $regex: new RegExp(`^${escapeRegex(state.trim())}$`, 'i') };
  if (district) match.district = { $regex: new RegExp(`^${escapeRegex(district.trim())}$`, 'i') };
  if (market) {
    const marketFilter = resolvePriceFilter(market, { idField: 'market', nameField: 'marketName' });
    if (marketFilter) Object.assign(match, marketFilter);
  }
  if (commodity) match.commodity = { $regex: escapeRegex(commodity.trim()), $options: 'i' };
  if (crop) {
    const cropFilter = resolvePriceFilter(crop, { idField: 'crop', nameField: 'commodity' });
    if (cropFilter) Object.assign(match, cropFilter);
  }
  if (variety) match.variety = { $regex: escapeRegex(variety.trim()), $options: 'i' };

  const startRaw = fromDate || from;
  const endRaw = toDate || to;
  if (startRaw || endRaw) {
    match.date = {};
    if (startRaw) match.date.$gte = new Date(startRaw);
    if (endRaw) match.date.$lte = endOfDay(endRaw);
  }

  return match;
}

export const getCurrentPrice = asyncHandler(async (req, res) => {
  const match = buildPriceQuery(req.query);

  const asAt = req.query.date || req.query.asAt || null;
  const asAtKey = asAt ? startOfDay(asAt) : null;

  const base = { ...match };
  if (asAtKey) base.date = { ...(base.date || {}), $lte: endOfDay(asAtKey) };

  const latest = await CropPrice.findOne(base).sort({ date: -1, createdAt: -1 }).populate(PRICE_POPULATE);

  if (!latest) {
    throw new AppError('No government price data is available for this crop/market/date.', 404);
  }

  const latestDate = startOfDay(latest.date);
  res.json({
    success: true,
    data: {
      price: serializePrice(latest),
      date: latestDate,
      latestDate,
      asOf: asAtKey,
      isToday: toDateKey(latest.date) === toDateKey(new Date()),
      source: latest.source || 'data.gov.in',
      message: 'Latest available government mandi price.',
    },
  });
});

export const getHistory = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req, 20);
  const range = req.query.range || '7d';
  const match = buildPriceQuery(req.query);

  let start = null;
  const fromRaw = req.query.fromDate || req.query.from;
  const toRaw = req.query.toDate || req.query.to;

  if (fromRaw) {
    start = startOfDay(fromRaw);
  } else if (range !== 'all') {
    start = resolveRangeStart(range, null);
    start.setHours(0, 0, 0, 0);
  }

  const dateRange = {};
  if (start) dateRange.$gte = start;
  if (toRaw) dateRange.$lte = endOfDay(toRaw);

  if (start || toRaw) {
    match.date = { ...(match.date || {}), ...dateRange };
  }

  const [prices, total] = await Promise.all([
    CropPrice.find(match)
      .populate(PRICE_POPULATE)
      .sort({ date: 1, market: 1 })
      .skip(skip)
      .limit(limit),
    CropPrice.countDocuments(match),
  ]);

  const totals = {
    entries: prices.length,
    min: prices.length ? Math.min(...prices.map((p) => p.minPrice)) : 0,
    max: prices.length ? Math.max(...prices.map((p) => p.maxPrice)) : 0,
    average: prices.length
      ? Math.round((prices.reduce((sum, p) => sum + p.modalPrice, 0) / prices.length) * 100) / 100
      : 0,
  };

  const latestDoc = await CropPrice.findOne(match).sort({ date: -1 }).select('date').lean();
  const latestDate = latestDoc ? latestDoc.date : null;

  res.json({
    success: true,
    data: {
      range: req.query.range || 'custom',
      from: start,
      to: toRaw ? new Date(toRaw) : null,
      totals,
      latestDate,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      prices: prices.map(serializePrice),
    },
  });
});

function toDateKey(value) {
  const d = new Date(value);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function pushIssue(list, rowNumber, reason, maxErrors) {
  if (list.length < maxErrors) {
    list.push({ row: rowNumber, reason });
  }
}

async function buildReferenceMaps() {
  const [crops, markets] = await Promise.all([
    Crop.find().select('name').lean(),
    Market.find().select('name state district').lean(),
  ]);

  const cropMap = new Map(crops.map((crop) => [crop.name.toLowerCase(), { id: crop._id, name: crop.name }]));
  const marketMap = new Map();
  markets.forEach((market) => {
    const key = market.name.toLowerCase();
    if (!marketMap.has(key)) marketMap.set(key, []);
    marketMap.get(key).push({
      id: market._id,
      name: market.name,
      state: (market.state || '').toLowerCase(),
      district: (market.district || '').toLowerCase(),
    });
  });
  return { cropMap, marketMap };
}

function resolveMarket(row, marketMap) {
  const candidates = marketMap.get(row.market.toLowerCase());
  if (!candidates || candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];

  if (row.state || row.district) {
    const stateKey = row.state.toLowerCase();
    const districtKey = row.district.toLowerCase();
    const match = candidates.find(
      (market) =>
        (!stateKey || market.state === stateKey) &&
        (!districtKey || market.district === districtKey)
    );
    if (match) return match;
  }
  return candidates[0];
}

function buildImportRecord(row, cropMap, marketMap, userId) {
  if (!row.commodity) return { error: 'Missing commodity' };
  if (!row.market) return { error: 'Missing market' };
  if (!row.arrivalDate) return { error: 'Missing or invalid arrival date' };
  if (row.modalPriceRaw !== '' && row.modalPrice === null) {
    return { error: 'Modal price must be a valid number' };
  }
  if (row.modalPrice === null) return { error: 'Missing modal price' };
  if (row.minPriceRaw !== '' && row.minPrice === null) {
    return { error: 'Minimum price must be a valid number' };
  }
  if (row.maxPriceRaw !== '' && row.maxPrice === null) {
    return { error: 'Maximum price must be a valid number' };
  }

  const crop = cropMap.get(row.commodity.toLowerCase());
  if (!crop) return { error: `Crop not found: "${row.commodity}"` };

  const market = resolveMarket(row, marketMap);
  if (!market) return { error: `Market not found: "${row.market}"` };

  const unit = row.unit || 'Quintal';
  if (!UNITS.includes(unit)) return { error: `Invalid unit: "${row.unit}"` };

  const modalPrice = row.modalPrice;
  const minPrice = row.minPrice ?? modalPrice;
  const maxPrice = row.maxPrice ?? modalPrice;

  if (maxPrice < minPrice) return { error: 'Maximum price cannot be lower than minimum price' };
  if (modalPrice < minPrice || modalPrice > maxPrice) {
    return { error: 'Modal price must be between minimum and maximum price' };
  }

  const date = row.arrivalDate;

  return {
    doc: {
      crop: crop.id,
      commodity: crop.name,
      market: market.id,
      marketName: market.name,
      state: market.state,
      district: market.district,
      date,
      minPrice,
      maxPrice,
      modalPrice,
      unit,
      source: row.source || 'Manual',
      remarks: row.remarks || '',
      createdBy: userId || null,
    },
    dedupeKey: `manual|${crop.id}|${market.id}|${dateKey(date)}|${unit}`,
  };
}

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function flushBatch(operations, batchRows, state, skipped, failed, maxErrors) {
  if (operations.length === 0) return;

  let result;
  try {
    result = await CropPrice.bulkWrite(operations, { ordered: false });
  } catch (error) {
    // With ordered:false the driver still throws a MongoBulkWriteError when a
    // duplicate key is hit. The error carries writeErrors[] and the number of
    // inserts that did succeed, so partial batches are counted accurately.
    const writeErrors = Array.isArray(error.writeErrors) ? error.writeErrors : null;
    if (!writeErrors) {
      batchRows.forEach((rowNumber) => {
        state.failed += 1;
        pushIssue(failed, rowNumber, error.message || 'Database write failed', maxErrors);
      });
      return;
    }
    state.imported += error.result?.insertedCount || 0;
    writeErrors.forEach((writeError) => recordWriteError(writeError, batchRows, state, skipped, failed, maxErrors));
    return;
  }

  state.imported += result.insertedCount || 0;
  (result.writeErrors || []).forEach((writeError) =>
    recordWriteError(writeError, batchRows, state, skipped, failed, maxErrors)
  );
}

function recordWriteError(writeError, batchRows, state, skipped, failed, maxErrors) {
  const rowNumber = batchRows[writeError?.index] || 0;
  const code = writeError?.code ?? writeError?.err?.code;
  const message =
    writeError?.errmsg || writeError?.err?.message || writeError?.message || 'Database write failed';
  if (code === 11000) {
    state.skipped += 1;
    pushIssue(skipped, rowNumber, 'Duplicate record already exists in the database', maxErrors);
  } else {
    state.failed += 1;
    pushIssue(failed, rowNumber, message, maxErrors);
  }
}

export const importPrices = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Please upload a CSV file.', 400);
  }

  const filePath = req.file.path;
  const maxErrors = env.csv.maxReportedErrors;
  const state = { total: 0, imported: 0, skipped: 0, failed: 0 };
  const skipped = [];
  const failed = [];
  const seen = new Set();
  let operations = [];
  let batchRows = [];

  try {
    const { cropMap, marketMap } = await buildReferenceMaps();
    const parser = createCsvParser(filePath);

    let missing = null;
    parser.on('headers', (headers) => {
      const missingColumns = missingRequiredColumns(headers);
      if (missingColumns.length > 0) missing = missingColumns;
    });

    for await (const rawRow of parser) {
      if (missing) {
        throw new AppError(`Invalid CSV headers. Missing columns: ${missing.join(', ')}`, 400);
      }

      state.total += 1;
      if (state.total > env.csv.maxRows) {
        throw new AppError(`CSV exceeds the maximum of ${env.csv.maxRows} rows.`, 400);
      }

      const row = normalizeCsvRow(rawRow);
      const rowNumber = state.total + 1;
      const built = buildImportRecord(row, cropMap, marketMap, req.user?._id);

      if (built.error) {
        state.failed += 1;
        pushIssue(failed, rowNumber, built.error, maxErrors);
        continue;
      }

      if (seen.has(built.dedupeKey)) {
        state.skipped += 1;
        pushIssue(skipped, rowNumber, 'Duplicate record within the file', maxErrors);
        continue;
      }
      seen.add(built.dedupeKey);

      operations.push({ insertOne: { document: built.doc } });
      batchRows.push(rowNumber);

      if (operations.length >= env.csv.batchSize) {
        await flushBatch(operations, batchRows, state, skipped, failed, maxErrors);
        operations = [];
        batchRows = [];
      }
    }

    if (missing) {
      throw new AppError(`Invalid CSV headers. Missing columns: ${missing.join(', ')}`, 400);
    }

    if (operations.length > 0) {
      await flushBatch(operations, batchRows, state, skipped, failed, maxErrors);
    }

    if (state.total === 0) {
      throw new AppError('The CSV file is empty or has no data rows.', 400);
    }

    res.json({
      success: true,
      message: `CSV import completed. ${state.imported} imported, ${state.skipped} skipped, ${state.failed} failed.`,
      data: {
        summary: {
          total: state.total,
          imported: state.imported,
          skipped: state.skipped,
          failed: state.failed,
        },
        skipped,
        failed,
        errorsTruncated: state.skipped > skipped.length || state.failed > failed.length,
      },
    });
  } finally {
    if (filePath) {
      fs.promises.unlink(filePath).catch(() => {});
    }
  }
});

/**
 * POST /api/prices/sync (admin)
 *
 * Pull REAL daily mandi prices from the configured provider (data.gov.in) and
 * upsert them into the local database. Records that cannot be matched to an
 * existing crop/market are skipped and counted - nothing is invented.
 */
export const syncPrices = asyncHandler(async (req, res) => {
  const { state = '', district = '', market = '' } = req.body;

  const summary = await syncRealPrices({ state, district, market });

  res.json({
    success: true,
    message:
      summary.imported > 0
        ? `Imported ${summary.imported} real price record(s) from ${summary.source}.`
        : summary.message ||
          `No new price records were imported. ${summary.skippedDuplicate} duplicate(s), ${summary.skippedInvalid} invalid record(s).`,
    data: summary,
  });
});

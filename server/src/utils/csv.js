import fs from 'fs';
import csvParser from 'csv-parser';

// Canonical columns -> accepted header aliases.
// Aliases are matched case-insensitively, whitespace-trimmed, with the "X0020"
// encoded-space artifact (e.g. "Min X0020 Price") decoded before matching.
const HEADER_ALIASES = {
  state: ['state', 'state name', 'statename'],
  district: ['district', 'district name', 'districtname'],
  market: [
    'market',
    'market name',
    'marketname',
    'mandi',
    'mandi name',
    'mandiname',
    'market yard',
    'marketnameyard',
  ],
  commodity: ['commodity', 'commodity name', 'commodityname', 'crop', 'crop name', 'cropname'],
  variety: ['variety', 'crop variety', 'cropvariety'],
  grade: ['grade', 'commodity grade', 'commoditygrade', 'quality'],
  arrivalDate: [
    'arrival date',
    'arrivaldate',
    'arrival_date',
    'date',
    'price date',
    'pricedate',
    'price_date',
    'date of arrival',
    'dateofarrival',
  ],
  minPrice: [
    'min price',
    'minprice',
    'min_price',
    'minimum price',
    'minimumprice',
    'minimum_price',
    'min',
    'min x0020 price',
  ],
  maxPrice: [
    'max price',
    'maxprice',
    'max_price',
    'maximum price',
    'maximumprice',
    'maximum_price',
    'max',
    'max x0020 price',
  ],
  modalPrice: [
    'modal price',
    'modalprice',
    'modal_price',
    'model price',
    'modelprice',
    'model_price',
    'modal',
    'modal x0020 price',
    'model x0020 price',
  ],
  unit: ['unit', 'units', 'uom', 'unit of measurement', 'unitofmeasurement'],
  source: ['source', 'source name', 'sourcename', 'source_name'],
  remarks: ['remarks', 'remark', 'note', 'notes'],
};

const REQUIRED_COLUMNS = ['commodity', 'market', 'arrivalDate', 'modalPrice'];

function canonicalize(value) {
  return String(value || '')
    .replace(/^\uFEFF/, '')
    .replace(/X0020/gi, ' ')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const HEADER_LOOKUP = new Map();
for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
  HEADER_LOOKUP.set(canonicalize(key), key);
  aliases.forEach((alias) => HEADER_LOOKUP.set(canonicalize(alias), key));
}

export function normalizeHeader(header) {
  return HEADER_LOOKUP.get(canonicalize(header)) || null;
}

export function normalizeHeaders(headers) {
  const present = new Set();
  headers.forEach((header) => {
    const key = normalizeHeader(header);
    if (key) present.add(key);
  });
  return present;
}

export function missingRequiredColumns(headers) {
  const present = normalizeHeaders(headers);
  return REQUIRED_COLUMNS.filter((column) => !present.has(column));
}

export function createCsvParser(filePath) {
  return fs.createReadStream(filePath).pipe(
    csvParser({
      mapHeaders: ({ header, index }) => normalizeHeader(header) || `__raw_${index}`,
      skipEmptyLines: true,
    })
  );
}

function trim(value) {
  return value === undefined || value === null ? '' : String(value).trim();
}

// Strict date parsing. Supports DD/MM/YYYY, DD-MM-YYYY and YYYY-MM-DD (also with /).
// Rejects impossible dates such as 31/02/2026 instead of silently rolling over.
export function parseDate(value) {
  if (value === undefined || value === null) return null;
  const raw = String(value).trim();
  if (!raw) return null;

  let match;
  let year;
  let month;
  let day;

  if ((match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(raw))) {
    [, year, month, day] = match;
  } else if ((match = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(raw))) {
    [, day, month, year] = match;
  } else {
    return null;
  }

  year = Number(year);
  month = Number(month);
  day = Number(day);

  if (month < 1 || month > 12 || day < 1) return null;
  if (year < 1900 || year > 2200) return null;
  const daysInMonth = new Date(year, month, 0).getDate();
  if (day > daysInMonth) return null;

  const date = new Date(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function isValidDateString(value) {
  return parseDate(value) !== null;
}

// Price parsing. Accepts "3000", "3,000", "₹3000", "Rs. 3000". Rejects anything
// that is not clearly numeric (e.g. "abc", "N/A", "unknown", negative values).
export function parseCsvPrice(value) {
  if (value === undefined || value === null) return null;
  let raw = String(value).trim();
  if (!raw) return null;
  raw = raw
    .replace(/[₹]\s*/g, '')
    .replace(/^Rs\.?\s*/i, '')
    .replace(/[,\s]/g, '')
    .trim();
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  return Number(raw);
}

// Normalizes a raw CSV row (object keyed by normalized headers) into the
// canonical import record. Unknown columns are ignored.
export function normalizeCsvRow(rawRow) {
  const row = {};
  Object.entries(rawRow).forEach(([key, value]) => {
    if (HEADER_ALIASES[key]) row[key] = value;
  });

  return {
    state: trim(row.state),
    district: trim(row.district),
    market: trim(row.market),
    commodity: trim(row.commodity),
    variety: trim(row.variety),
    grade: trim(row.grade),
    arrivalDate: parseDate(row.arrivalDate),
    minPrice: parseCsvPrice(row.minPrice),
    maxPrice: parseCsvPrice(row.maxPrice),
    modalPrice: parseCsvPrice(row.modalPrice),
    minPriceRaw: trim(row.minPrice),
    maxPriceRaw: trim(row.maxPrice),
    modalPriceRaw: trim(row.modalPrice),
    unit: trim(row.unit),
    source: trim(row.source),
    remarks: trim(row.remarks),
  };
}

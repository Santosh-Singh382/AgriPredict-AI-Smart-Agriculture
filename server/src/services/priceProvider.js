import { AppError } from '../utils/AppError.js';

/**
 * Real market price provider (data.gov.in — "Current Daily Price of Various
 * Commodities from Various Markets (Mandi)").
 *
 * No synthetic or fabricated prices are ever produced here. When the provider
 * is not configured (missing PRICE_API_KEY) or returns nothing for a location,
 * the caller simply receives zero real records - never invented ones.
 *
 * API (data.gov.in):
 *   GET /resource/{resourceId}?api-key={key}&format=json
 *       &filters[State]=...&filters[District]=...&filters[Market]=...
 *       &filters[Commodity]=...&limit=500&offset=0
 * Response records expose: State, District, Market, Commodity, Variety,
 * Arrival_Date, Min Price, Max Price, Modal Price (occasionally lowercase).
 */

function toNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function pickRecord(record, keys) {
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null && String(record[key]).trim() !== '') {
      return record[key];
    }
  }
  return '';
}

export class PriceProvider {
  constructor(config) {
    this.apiKey = config.apiKey || '';
    this.baseUrl = config.baseUrl || '';
    this.resourceId = config.resourceId || '';
    this.timeout = config.timeout || 30;
    this.pageSize = config.pageSize || 500;
    this.maxRecords = config.maxRecords || 5000;
    this.source = 'data.gov.in Mandi Prices';
  }

  get isConfigured() {
    return Boolean(this.apiKey && this.resourceId);
  }

  async _request({ filters = {}, limit, offset }) {
    const searchParams = new URLSearchParams({
      'api-key': this.apiKey,
      format: 'json',
      limit: String(limit),
      offset: String(offset),
    });
    for (const [key, value] of Object.entries(filters)) {
      if (value) searchParams.set(`filters[${key}]`, String(value));
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout * 1000);

    let response;
    try {
      response = await fetch(`${this.baseUrl}/${this.resourceId}?${searchParams.toString()}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new AppError('The price service took too long to respond. Please try again in a moment.', 504);
      }
      throw new AppError('Market price data is temporarily unavailable. Please try again later.', 503);
    }
    clearTimeout(timeoutId);

    if (response.status === 401 || response.status === 403) {
      throw new AppError('Invalid PRICE_API_KEY. Please check the price provider configuration.', 502);
    }
    if (response.status === 429) {
      throw new AppError('The price service rate limit was reached. Please try again later.', 429);
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const detail = payload?.reason || payload?.error || payload?.message;
      throw new AppError(
        detail ? `Price service error: ${detail}` : 'Market price data is temporarily unavailable.',
        502
      );
    }

    return payload;
  }

  _normalize(record) {
    const market = pickRecord(record, ['market', 'Market', 'market_name']);
    const commodity = pickRecord(record, ['commodity', 'Commodity', 'commodity_name']);
    const state = pickRecord(record, ['state', 'State']);
    const district = pickRecord(record, ['district', 'District']);
    const dateRaw = pickRecord(record, ['arrival_date', 'Arrival_Date', 'arrivalDate']);

    const minPrice = toNumber(pickRecord(record, ['min_price', 'Min Price', 'minPrice']));
    const maxPrice = toNumber(pickRecord(record, ['max_price', 'Max Price', 'maxPrice']));
    const modalPrice = toNumber(pickRecord(record, ['modal_price', 'Modal Price', 'modalPrice']));

    const price = modalPrice ?? (minPrice != null && maxPrice != null ? (minPrice + maxPrice) / 2 : null);
    if (!market || !commodity || !state || !dateRaw || price == null) return null;

    const date = new Date(`${String(dateRaw).slice(0, 10)}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) return null;

    return {
      commodity: String(commodity).trim(),
      variety: String(pickRecord(record, ['variety', 'Variety']) || '').trim(),
      market: String(market).trim(),
      state: String(state).trim(),
      district: String(district || '').trim(),
      date,
      minPrice: minPrice != null ? minPrice : Math.round(price * 100) / 100,
      maxPrice: maxPrice != null ? maxPrice : Math.round(price * 100) / 100,
      modalPrice: Math.round(price * 100) / 100,
      unit: 'Quintal',
      source: this.source,
    };
  }

  /**
   * Fetch real daily price records, optionally filtered by location/commodity.
   * Returns an array of normalized records (never fabricated).
   */
  async getPrices({ state = '', district = '', market = '', commodity = '' } = {}) {
    if (!this.isConfigured) {
      throw new AppError(
        'The real price source is not configured. Set PRICE_API_KEY (and optionally PRICE_RESOURCE_ID) in server/.env.',
        501
      );
    }

    const filters = { State: state, District: district, Market: market, Commodity: commodity };
    const records = [];
    let offset = 0;

    while (offset < this.maxRecords) {
      const pageSize = Math.min(this.pageSize, this.maxRecords - offset);
      const payload = await this._request({ filters, limit: pageSize, offset });
      const page = Array.isArray(payload?.records) ? payload.records : [];

      for (const record of page) {
        const normalized = this._normalize(record);
        if (normalized) records.push(normalized);
      }

      const total = Number(payload?.total ?? payload?.totalRecords ?? 0);
      offset += page.length;
      if (page.length === 0 || offset >= total) break;
    }

    return records;
  }
}

/**
 * Factory — currently a single provider (data.gov.in). Kept as a factory so
 * additional real price sources can be added without touching callers.
 *
 * @param {object} config - normalized price config from config/env.js
 * @returns {PriceProvider}
 */
export function createPriceProvider(config) {
  return new PriceProvider(config);
}

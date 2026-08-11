import { runMandiImport } from './mandiImportService.js';

/**
 * Synchronizes REAL market price records from data.gov.in (or the already
 * downloaded raw pages) into the local database. Delegates to the Phase 3
 * mandi importer which creates crops/markets from the dataset, preserves
 * originals, and deduplicates by a deterministic key. Nothing is ever
 * fabricated or guessed.
 *
 * @param {object} options
 * @param {string} [options.state]     - restrict to a state
 * @param {string} [options.district]  - restrict to a district
 * @param {string} [options.market]    - restrict to a market name
 * @returns {Promise<object>} summary with fetched/imported/skipped* counts
 */
export async function syncRealPrices({ state = '', district = '', market = '' } = {}) {
  const result = await runMandiImport({ state, district, market });
  return {
    fetched: result.fetched,
    imported: result.imported,
    skippedUnmatched: result.skippedUnmatched || 0,
    skippedDuplicate: result.skippedDuplicate || 0,
    skippedInvalid: result.skippedInvalid || 0,
    source: result.source,
    matched: result.matched || 0,
    runId: result.runId,
    statesFound: result.statesFound || [],
    marketsFound: result.marketsFound || 0,
    cropsFound: result.cropsFound || 0,
    dateFrom: result.dateFrom,
    dateTo: result.dateTo,
    bootstrap: result.bootstrap,
    message: result.message,
  };
}

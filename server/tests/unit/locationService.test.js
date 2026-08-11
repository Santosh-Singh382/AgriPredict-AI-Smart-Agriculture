import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import Market from '../../src/models/Market.js';
import { resolveLocation } from '../../src/services/locationService.js';

describe('resolveLocation', () => {
  beforeEach(() => {
    mock.method(Market, 'findOne', () => ({
      lean: async () => null,
    }));
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it('prefers market coordinates when the market is stored with lat/lon', async () => {
    mock.method(Market, 'findOne', () => ({
      lean: async () => ({
        name: 'Pune Market Yard',
        state: 'Maharashtra',
        district: 'Pune',
        latitude: 18.52,
        longitude: 73.85,
      }),
    }));

    const location = await resolveLocation({
      state: 'Maharashtra',
      district: 'Pune',
      market: 'Pune Market Yard',
    });

    assert.equal(location.resolvedBy, 'market');
    assert.equal(location.latitude, 18.52);
    assert.equal(location.longitude, 73.85);
    assert.equal(location.market, 'Pune Market Yard');
    assert.equal(location.state, 'Maharashtra');
  });

  it('falls back to the district centroid when the market has no coordinates', async () => {
    mock.method(Market, 'findOne', () => ({
      lean: async () => ({
        name: 'Pune APMC',
        state: 'Maharashtra',
        district: 'Pune',
        latitude: null,
        longitude: null,
      }),
    }));

    const location = await resolveLocation({ state: 'Maharashtra', district: 'Pune', market: 'Pune APMC' });

    assert.equal(location.resolvedBy, 'district');
    assert.equal(location.latitude, 18.5204);
    assert.equal(location.longitude, 73.8567);
    assert.equal(location.market, 'Pune APMC');
  });

  it('falls back to the state centroid when only a state is known', async () => {
    const location = await resolveLocation({ state: 'Rajasthan' });

    assert.equal(location.resolvedBy, 'state');
    assert.equal(location.latitude, 27.0238);
    assert.equal(location.longitude, 74.2179);
  });

  it('is case and whitespace insensitive for centroids', async () => {
    const location = await resolveLocation({ state: '  WEST BENGAL ', district: 'North 24 Parganas' });

    assert.equal(location.resolvedBy, 'district');
    assert.equal(location.latitude, 22.5887);
    assert.equal(location.longitude, 88.4189);
  });

  it('returns null with allowMissing when nothing can be resolved', async () => {
    const location = await resolveLocation({
      state: 'Unknownland',
      district: 'Nowhere',
      market: 'Ghost Market',
      allowMissing: true,
    });
    assert.equal(location, null);
  });

  it('throws a 404 AppError when nothing can be resolved', async () => {
    await assert.rejects(
      resolveLocation({ state: 'Unknownland', district: 'Nowhere', market: 'Ghost Market' }),
      (error) => error.statusCode === 404 && error.message.includes('Location not found')
    );
  });

  it('resolves the label from the market name when available', async () => {
    mock.method(Market, 'findOne', () => ({
      lean: async () => ({
        name: 'Amritsar Mandi',
        state: 'Punjab',
        district: 'Amritsar',
        latitude: 31.634,
        longitude: 74.8723,
      }),
    }));

    const location = await resolveLocation({ state: 'Punjab', district: 'Amritsar', market: 'Amritsar Mandi' });
    assert.equal(location.label, 'Amritsar Mandi');
  });
});

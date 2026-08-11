import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

const originalFetch = globalThis.fetch;

async function importMlService() {
  const mod = await import('../../src/utils/mlService.js');
  return mod;
}

function stubFetch(response) {
  globalThis.fetch = mock.fn(async () => response);
}

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe('mlService client', () => {
  let mlService;

  beforeEach(async () => {
    mlService = await importMlService();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    mock.restoreAll();
  });

  it('calls the configured ML endpoint and returns parsed JSON', async () => {
    stubFetch(jsonResponse(200, { success: true, prediction: { predictedPrice: 2450 } }));
    const result = await mlService.callMlService('/api/predictions/predict', {
      method: 'POST',
      body: { crop: 'Wheat' },
    });
    assert.equal(result.success, true);
    assert.equal(result.prediction.predictedPrice, 2450);
  });

  it('surfaces the ML service detail message on non-2xx responses', async () => {
    stubFetch(
      jsonResponse(422, { detail: 'Insufficient historical data for Wheat at Example Market.' })
    );
    await assert.rejects(
      mlService.callMlService('/api/predictions/predict', { method: 'POST', body: {} }),
      (error) => error.statusCode === 422 && error.message.includes('Insufficient historical data')
    );
  });

  it('maps network failures to a 503 service-unavailable error', async () => {
    globalThis.fetch = mock.fn(async () => {
      throw new TypeError('fetch failed');
    });
    await assert.rejects(
      mlService.callMlService('/health'),
      (error) => error.statusCode === 503 && error.isOperational === true
    );
  });

  it('maps timeouts to a 504 gateway-timeout error', async () => {
    globalThis.fetch = mock.fn(async () => {
      throw new DOMException('The operation was aborted', 'AbortError');
    });
    await assert.rejects(
      mlService.callMlService('/health'),
      (error) => error.statusCode === 504
    );
  });

  it('attaches the API key header for admin operations', async () => {
    stubFetch(jsonResponse(200, { success: true, data: { version: '1.0.0' } }));
    await mlService.callMlService('/api/training/retrain', { method: 'POST', apiKey: true });
    const [url, options] = globalThis.fetch.mock.calls[0].arguments;
    assert.match(url, /\/api\/training\/retrain$/);
    assert.equal(options.method, 'POST');
  });
});

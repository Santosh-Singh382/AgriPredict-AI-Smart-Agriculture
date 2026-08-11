import { env } from '../config/env.js';
import { AppError } from './AppError.js';

const ML_BASE = env.mlService.url.replace(/\/+$/, '');

/**
 * Call the Python FastAPI ML service.
 *
 * The Express backend is the only component that talks to the ML service, so
 * the React frontend never learns about its URL. Handles timeouts, connection
 * failures and non-2xx responses with user-friendly errors.
 */
export async function callMlService(path, { method = 'GET', body = null, apiKey = false } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.mlService.timeout * 1000);

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey && env.mlService.apiKey) {
    headers['X-API-Key'] = env.mlService.apiKey;
  }

  let response;
  try {
    response = await fetch(`${ML_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new AppError(
        'The prediction service took too long to respond. Please try again in a moment.',
        504
      );
    }
    throw new AppError(
      'The AI prediction service is currently unavailable. Please try again later.',
      503
    );
  } finally {
    clearTimeout(timeoutId);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail = payload?.detail || payload?.message || `ML service error (${response.status})`;
    throw new AppError(typeof detail === 'string' ? detail : 'Prediction request failed.', response.status);
  }

  return payload;
}

export async function mlHealth() {
  const payload = await callMlService('/health');
  return payload;
}

export async function mlModelInfo() {
  const payload = await callMlService('/api/model/info');
  return payload?.data || payload;
}

export async function mlPredict(body) {
  const payload = await callMlService('/api/predictions/predict', { method: 'POST', body });
  return payload;
}

export async function mlForecast(body) {
  const payload = await callMlService('/api/predictions/forecast', { method: 'POST', body });
  return payload;
}

export async function mlRetrain() {
  const payload = await callMlService('/api/training/retrain', { method: 'POST', apiKey: true });
  return payload;
}

export async function mlWeatherModels() {
  const payload = await callMlService('/api/weather/models');
  return payload?.data || payload;
}

export async function mlWeatherTrain(body) {
  const payload = await callMlService('/api/weather/train', {
    method: 'POST',
    body,
    apiKey: true,
  });
  return payload?.data || payload;
}

export async function mlWeatherPredict(body) {
  const payload = await callMlService('/api/predictions/weather-predict', {
    method: 'POST',
    body,
  });
  return payload;
}

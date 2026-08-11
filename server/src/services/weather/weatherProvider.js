import { AppError } from '../../utils/AppError.js';

/**
 * Weather provider abstraction.
 *
 * A provider turns a resolved location (lat/lon) into normalized weather data.
 * Providers never touch MongoDB or caching - the WeatherService handles that.
 * The active provider is selected through environment configuration
 * (WEATHER_PROVIDER) without rewriting application code.
 */

export class WeatherProvider {
  constructor({ config, location }) {
    this.apiKey = config.apiKey || '';
    this.baseUrl = config.baseUrl || '';
    this.historyBaseUrl = config.historyBaseUrl || config.baseUrl || '';
    this.timeout = config.timeout || 20;
    this.location = location;
    // Maximum forecast days the provider genuinely supports.
    this.maxForecastDays = 7;
    // Whether the provider offers a historical weather archive.
    this.supportsHistory = false;
  }

  /** @returns {Promise<object>} normalized current weather (see normalizer.js). */
  async getCurrentWeather() {
    throw new Error('getCurrentWeather() not implemented by this provider.');
  }

  /** @returns {Promise<Array<object>>} normalized daily forecast entries. */
  async getForecast() {
    throw new Error('getForecast() not implemented by this provider.');
  }

  /** @returns {Promise<Array<object>>} normalized daily historical entries. */
  async getHistory() {
    throw new Error('getHistory() not implemented by this provider.');
  }

  /**
   * Low-level HTTP GET with timeout and provider-specific error mapping.
   * `params` may include a provider-specific `keyName` to pass the API key.
   */
  async _request(url, { params = {}, keyName = 'appid' } = {}) {
    const searchParams = new URLSearchParams(params);
    if (this.apiKey) searchParams.set(keyName, this.apiKey);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout * 1000);

    let response;
    try {
      response = await fetch(`${url}?${searchParams.toString()}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
    } catch (error) {
      clearTimeout(timeoutId);
      if (error.name === 'AbortError') {
        throw new AppError('Weather service took too long to respond. Please try again in a moment.', 504);
      }
      throw new AppError('Weather data is temporarily unavailable. Please try again later.', 503);
    }
    clearTimeout(timeoutId);

    if (response.status === 401 || response.status === 403) {
      throw new AppError('Invalid weather API key. Please check the weather provider configuration.', 502);
    }
    if (response.status === 429) {
      throw new AppError('The weather service rate limit was reached. Please try again later.', 429);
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
        detail ? `Weather service error: ${detail}` : 'Weather data is temporarily unavailable.',
        502
      );
    }

    return payload;
  }
}

/**
 * Factory: instantiate the provider selected by configuration.
 *
 * Providers are imported lazily to avoid a circular import with the base
 * WeatherProvider class they extend.
 *
 * @param {object} config - normalized weather config from config/env.js
 * @param {object} location - resolved location ({latitude, longitude, label, ...})
 * @returns {Promise<WeatherProvider>}
 */
export async function createWeatherProvider(config, location) {
  const { provider } = config;
  if (!provider) {
    throw new AppError('No weather provider configured (WEATHER_PROVIDER).', 500);
  }
  if (provider === 'open-meteo') {
    const { OpenMeteoProvider } = await import('./providers/openMeteoProvider.js');
    return new OpenMeteoProvider({ config, location });
  }
  if (provider === 'openweathermap') {
    const { OpenWeatherMapProvider } = await import('./providers/openWeatherMapProvider.js');
    return new OpenWeatherMapProvider({ config, location });
  }
  throw new AppError(
    `Weather provider "${provider}" is not supported. Supported providers: open-meteo, openweathermap`,
    500
  );
}

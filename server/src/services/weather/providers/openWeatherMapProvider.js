import { WeatherProvider } from '../weatherProvider.js';
import { normalizeCurrentWeather, normalizeDailyWeather } from '../normalizer.js';

function toIsoDate(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/**
 * OpenWeatherMap provider (requires WEATHER_API_KEY).
 *
 * Current weather uses the free /data/2.5/weather endpoint. Forecast uses the
 * free /data/2.5/forecast endpoint which provides 5 days at 3-hourly
 * resolution; daily aggregates are derived from those periods. Historical
 * weather requires a paid One Call 3.0 subscription, so history is NOT
 * supported by this provider - getHistory() returns [] rather than inventing
 * data.
 */
export class OpenWeatherMapProvider extends WeatherProvider {
  constructor(args) {
    super(args);
    this.maxForecastDays = 5;
    this.supportsHistory = false;
  }

  _common() {
    return { lat: this.location.latitude, lon: this.location.longitude, units: 'metric' };
  }

  async getCurrentWeather() {
    if (!this.apiKey) {
      throw new Error('WEATHER_API_KEY is required for the openweathermap provider.');
    }
    const payload = await this._request(`${this.baseUrl}/weather`, {
      params: { ...this._common() },
    });

    const condition = payload.weather?.[0]?.description || payload.weather?.[0]?.main || '';

    return normalizeCurrentWeather({
      location: this.location.label,
      latitude: this.location.latitude,
      longitude: this.location.longitude,
      observedAt: new Date(payload.dt ? payload.dt * 1000 : Date.now()),
      temperature: payload.main?.temp,
      minTemperature: payload.main?.temp_min,
      maxTemperature: payload.main?.temp_max,
      humidity: payload.main?.humidity,
      rainfall: payload.rain?.['1h'] ?? 0,
      precipitationProbability: null,
      windSpeed: payload.wind?.speed,
      condition,
      source: 'openweathermap',
    });
  }

  async getForecast(days) {
    if (!this.apiKey) {
      throw new Error('WEATHER_API_KEY is required for the openweathermap provider.');
    }
    const cnt = Math.min(days, 5) * 8; // 3-hourly periods
    const payload = await this._request(`${this.baseUrl}/forecast`, {
      params: { ...this._common(), cnt },
    });

    const byDay = new Map();
    for (const item of payload.list || []) {
      const day = toIsoDate(item.dt ? item.dt * 1000 : null);
      if (!day) continue;
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day).push(item);
    }

    const entries = [];
    for (const [day, items] of byDay) {
      const temps = items.map((i) => i.main?.temp).filter((t) => t != null);
      const humidity = items.map((i) => i.main?.humidity).filter((h) => h != null);
      const rain = items.reduce((sum, i) => sum + (i.rain?.['3h'] ?? 0), 0);
      const wind = items.map((i) => i.wind?.speed).filter((w) => w != null);
      const pop = items.map((i) => i.pop ?? 0).filter((p) => p != null);
      const mostSevere = items.reduce((a, b) => {
        const rank = (x) => (x.weather?.[0]?.id ?? 0);
        return rank(b) > rank(a) ? b : a;
      }, items[0]);

      entries.push(
        normalizeDailyWeather({
          location: this.location.label,
          latitude: this.location.latitude,
          longitude: this.location.longitude,
          forecastDate: day,
          temperature: null,
          minTemperature: Math.min(...temps),
          maxTemperature: Math.max(...temps),
          humidity: humidity.length ? Math.round(humidity.reduce((a, b) => a + b, 0) / humidity.length) : null,
          rainfall: rain,
          precipitationProbability: pop.length ? Math.round(Math.max(...pop) * 100) : null,
          windSpeed: wind.length ? Math.max(...wind) : null,
          condition: mostSevere?.weather?.[0]?.description || '',
          source: 'openweathermap',
        })
      );
    }
    return entries;
  }

  async getHistory() {
    // OpenWeatherMap's historical API (One Call 3.0 time-machine) requires a
    // paid subscription. We never invent historical weather.
    return [];
  }
}

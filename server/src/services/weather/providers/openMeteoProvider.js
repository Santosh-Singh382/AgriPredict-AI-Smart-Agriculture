import { WeatherProvider } from '../weatherProvider.js';
import { normalizeCurrentWeather, normalizeDailyWeather } from '../normalizer.js';

const TIMEZONE = 'Asia/Kolkata';

const WMO_CONDITIONS = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Drizzle',
  55: 'Dense drizzle',
  56: 'Freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Light rain',
  63: 'Rain',
  65: 'Heavy rain',
  66: 'Freezing rain',
  67: 'Freezing rain',
  71: 'Light snow',
  73: 'Snow',
  75: 'Heavy snow',
  77: 'Snow grains',
  80: 'Light rain showers',
  81: 'Rain showers',
  82: 'Violent rain showers',
  85: 'Snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with hail',
  99: 'Thunderstorm with hail',
};

function conditionFromCode(code) {
  return WMO_CONDITIONS[code] || 'Unknown';
}

/**
 * Open-Meteo provider.
 *
 * Free, key-less weather API. Supports current conditions, a 16-day daily
 * forecast and an ERA5-based historical archive (historyBaseUrl). The API key
 * is optional for this provider and only used when WEATHER_API_KEY is set.
 */
export class OpenMeteoProvider extends WeatherProvider {
  constructor(args) {
    super(args);
    this.maxForecastDays = 16;
    this.supportsHistory = true;
  }

  _dailyParams(days) {
    return {
      latitude: this.location.latitude,
      longitude: this.location.longitude,
      daily:
        'temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,relative_humidity_2m_mean,weather_code',
      timezone: TIMEZONE,
      forecast_days: days,
    };
  }

  async getCurrentWeather() {
    const payload = await this._request(`${this.baseUrl}/forecast`, {
      params: {
        latitude: this.location.latitude,
        longitude: this.location.longitude,
        current:
          'temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,wind_speed_10m,weather_code,apparent_temperature',
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,weather_code',
        timezone: TIMEZONE,
        forecast_days: 1,
      },
    });

    const current = payload?.current || {};
    const daily = payload?.daily || {};

    return normalizeCurrentWeather({
      location: this.location.label,
      latitude: this.location.latitude,
      longitude: this.location.longitude,
      observedAt: current.time ? new Date(current.time) : new Date(),
      temperature: current.temperature_2m,
      minTemperature: daily.temperature_2m_min?.[0],
      maxTemperature: daily.temperature_2m_max?.[0],
      humidity: current.relative_humidity_2m,
      rainfall: current.precipitation,
      precipitationProbability: current.precipitation_probability,
      windSpeed: current.wind_speed_10m,
      condition: conditionFromCode(current.weather_code),
      source: 'open-meteo',
    });
  }

  async getForecast(days) {
    const payload = await this._request(`${this.baseUrl}/forecast`, {
      params: this._dailyParams(days),
    });
    const daily = payload?.daily || {};
    const entries = [];

    for (let i = 0; i < (daily.time || []).length; i += 1) {
      entries.push(
        normalizeDailyWeather({
          location: this.location.label,
          latitude: this.location.latitude,
          longitude: this.location.longitude,
          forecastDate: daily.time[i],
          temperature: null,
          minTemperature: daily.temperature_2m_min?.[i],
          maxTemperature: daily.temperature_2m_max?.[i],
          humidity: daily.relative_humidity_2m_mean?.[i],
          rainfall: daily.precipitation_sum?.[i],
          precipitationProbability: daily.precipitation_probability_max?.[i],
          windSpeed: daily.wind_speed_10m_max?.[i],
          condition: conditionFromCode(daily.weather_code?.[i]),
          source: 'open-meteo',
        })
      );
    }
    return entries;
  }

  async getHistory(startDate, endDate) {
    const payload = await this._request(`${this.historyBaseUrl}/era5`, {
      params: {
        latitude: this.location.latitude,
        longitude: this.location.longitude,
        start_date: startDate,
        end_date: endDate,
        daily:
          'temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,relative_humidity_2m_mean,weather_code',
        timezone: TIMEZONE,
      },
    });
    const daily = payload?.daily || {};
    const entries = [];

    for (let i = 0; i < (daily.time || []).length; i += 1) {
      entries.push(
        normalizeDailyWeather({
          location: this.location.label,
          latitude: this.location.latitude,
          longitude: this.location.longitude,
          forecastDate: daily.time[i],
          temperature: null,
          minTemperature: daily.temperature_2m_min?.[i],
          maxTemperature: daily.temperature_2m_max?.[i],
          humidity: daily.relative_humidity_2m_mean?.[i],
          rainfall: daily.precipitation_sum?.[i],
          precipitationProbability: null,
          windSpeed: daily.windspeed_10m_max?.[i],
          condition: conditionFromCode(daily.weather_code?.[i]),
          source: 'open-meteo (ERA5 archive)',
        })
      );
    }
    return entries;
  }
}

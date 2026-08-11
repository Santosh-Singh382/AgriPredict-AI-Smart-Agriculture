import {
  Droplets,
  Wind,
  Umbrella,
  Thermometer,
  MapPin,
  RefreshCw,
  CloudSun,
  Sun,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudSnow,
  CloudFog,
} from 'lucide-react';
import { cn } from '../../utils/helpers.js';

function conditionIcon(condition) {
  const c = String(condition || '').toLowerCase();
  if (c.includes('thunder')) return CloudLightning;
  if (c.includes('snow')) return CloudSnow;
  if (c.includes('rain') || c.includes('drizzle') || c.includes('shower')) return CloudRain;
  if (c.includes('fog') || c.includes('haze') || c.includes('mist')) return CloudFog;
  if (c.includes('cloud')) return Cloud;
  if (c.includes('clear') || c.includes('sunny')) return Sun;
  return CloudSun;
}

function formatTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function formatValue(value, suffix = '') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return `${Math.round(Number(value))}${suffix}`;
}

export default function CurrentWeather({ weather, location, fromCache, loading }) {
  if (loading) {
    return (
      <div className="card flex h-full min-h-[260px] flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
        <RefreshCw size={24} className="animate-spin" />
        <span className="text-sm">Fetching live weather...</span>
      </div>
    );
  }

  if (!weather) {
    return (
      <div className="card flex h-full min-h-[260px] flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
        <CloudSun size={28} />
        <span className="text-sm">Weather data is temporarily unavailable.</span>
      </div>
    );
  }

  const Icon = conditionIcon(weather.condition);

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <MapPin size={16} className="text-primary-600 dark:text-primary-400" />
          <span className="font-medium">{location || weather.location || 'Selected location'}</span>
          {fromCache && (
            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              cached
            </span>
          )}
        </div>
        <span
          className={cn(
            'flex h-12 w-12 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400'
          )}
        >
          <Icon size={24} />
        </span>
      </div>

      <div className="mt-4 flex items-end gap-3">
        <p className="font-display text-5xl font-bold text-slate-900 dark:text-white">
          {formatValue(weather.temperature)}
          <span className="ml-1 text-2xl font-medium text-slate-400 dark:text-slate-500">°C</span>
        </p>
        <div className="pb-1.5">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {weather.condition || 'Condition not reported'}
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">Current temperature</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            <Droplets size={13} />
            Humidity
          </div>
          <p className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
            {formatValue(weather.humidity, '%')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            <Umbrella size={13} />
            Rainfall
          </div>
          <p className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
            {formatValue(weather.rainfall, ' mm')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            <Wind size={13} />
            Wind Speed
          </div>
          <p className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
            {formatValue(weather.windSpeed, ' km/h')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            <Thermometer size={13} />
            Rain Probability
          </div>
          <p className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
            {formatValue(weather.precipitationProbability, '%')}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500">
        <span>Last updated: {formatTime(weather.observedAt)}</span>
        <span className="capitalize">{weather.source || 'weather-provider'}</span>
      </div>
    </div>
  );
}

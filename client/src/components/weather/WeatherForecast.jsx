import {
  Sun,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudSnow,
  CloudFog,
  CloudSun,
  Droplets,
  Wind,
  Umbrella,
  Loader2,
} from 'lucide-react';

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

function dayLabel(index, forecastDate) {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  if (!forecastDate) return `Day ${index + 1}`;
  const date = new Date(`${forecastDate}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return `Day ${index + 1}`;
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

function formatValue(value, suffix = '') {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return `${Math.round(Number(value))}${suffix}`;
}

export default function WeatherForecast({ forecast, loading }) {
  if (loading) {
    return (
      <div className="card flex h-40 flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
        <Loader2 size={22} className="animate-spin" />
        <span className="text-sm">Loading forecast...</span>
      </div>
    );
  }

  if (!forecast || forecast.length === 0) {
    return (
      <div className="card flex h-40 flex-col items-center justify-center gap-1 text-center">
        <CloudSun size={26} className="text-slate-300 dark:text-slate-600" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Forecast is currently unavailable.</p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden p-0">
      <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
        <Umbrella size={16} className="text-primary-600 dark:text-primary-400" />
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Weather Forecast
        </h3>
        <span className="ml-auto text-xs text-slate-400 dark:text-slate-500">
          {forecast.length} day{forecast.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {forecast.map((day, index) => {
          const Icon = conditionIcon(day.condition);
          return (
            <div
              key={day.forecastDate || index}
              className={`rounded-xl border p-4 text-center dark:border-slate-700 ${
                index === 0
                  ? 'border-primary-200 bg-primary-50/60 dark:border-primary-800/60 dark:bg-primary-950/30'
                  : 'border-slate-200'
              }`}
            >
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {dayLabel(index, day.forecastDate)}
              </p>

              <div className="mt-3 flex items-center justify-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                  <Icon size={22} />
                </span>
                <div className="text-left">
                  <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {formatValue(day.maxTemperature, '°')}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500">
                    {formatValue(day.minTemperature, '°')}
                  </p>
                </div>
              </div>

              <p className="mt-2 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                {day.condition || 'Not reported'}
              </p>

              <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-left text-xs dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500">
                    <Umbrella size={11} /> Rain
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {formatValue(day.rainfall, ' mm')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500">
                    <CloudRain size={11} /> Chance
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {formatValue(day.precipitationProbability, '%')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500">
                    <Droplets size={11} /> Humidity
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {formatValue(day.humidity, '%')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1 text-slate-400 dark:text-slate-500">
                    <Wind size={11} /> Wind
                  </span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {formatValue(day.windSpeed, ' km/h')}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

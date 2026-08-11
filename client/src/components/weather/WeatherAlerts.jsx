import {
  CloudRain,
  Thermometer,
  Snowflake,
  Wind,
  CloudLightning,
  AlertTriangle,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { cn } from '../../utils/helpers.js';

const ALERT_META = {
  heavy_rain: { icon: CloudRain, label: 'Heavy Rain' },
  high_temperature: { icon: Thermometer, label: 'High Temperature' },
  low_temperature: { icon: Snowflake, label: 'Low Temperature' },
  strong_wind: { icon: Wind, label: 'Strong Wind' },
  high_rain_probability: { icon: CloudRain, label: 'High Rain Probability' },
  extreme_weather: { icon: CloudLightning, label: 'Extreme Weather' },
};

const SEVERITY_STYLES = {
  CRITICAL: 'border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300',
  HIGH: 'border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-300',
  MEDIUM: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300',
  LOW: 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300',
};

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function WeatherAlerts({ alerts, loading }) {
  if (loading) {
    return (
      <div className="card flex h-40 flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
        <Loader2 size={22} className="animate-spin" />
        <span className="text-sm">Checking for weather alerts...</span>
      </div>
    );
  }

  const list = alerts || [];

  return (
    <div className="card p-0">
      <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
        <ShieldAlert size={16} className="text-primary-600 dark:text-primary-400" />
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Weather Alerts
        </h3>
        {list.length > 0 && (
          <span className="ml-auto rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
            {list.length}
          </span>
        )}
      </div>

      {list.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 px-5 py-10 text-center">
          <AlertTriangle size={24} className="text-slate-300 dark:text-slate-600" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No weather alerts for this location right now.
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Alerts are generated from live weather data against configured thresholds.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {list.map((alert, index) => {
            const meta = ALERT_META[alert.type] || { icon: AlertTriangle, label: 'Weather' };
            const Icon = meta.icon;
            return (
              <li key={`${alert.type}-${index}`} className="flex items-start gap-3 px-5 py-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Icon size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{meta.label}</p>
                    <span
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                        SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.LOW
                      )}
                    >
                      {alert.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{alert.message}</p>
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                    Valid {formatDate(alert.validFrom)} – {formatDate(alert.validUntil)} ·{' '}
                    <span className="capitalize">{alert.source}</span>
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

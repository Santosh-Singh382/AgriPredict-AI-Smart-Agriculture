import {
  Leaf,
  Thermometer,
  Umbrella,
  Droplets,
  Wind,
  Loader2,
  Info,
} from 'lucide-react';
import { cn } from '../../utils/helpers.js';

const FACTOR_ICONS = {
  Temperature: Thermometer,
  Rainfall: Umbrella,
  Humidity: Droplets,
  Wind: Wind,
};

const RISK_STYLES = {
  LOW: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  MEDIUM: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  HIGH: 'bg-orange-50 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300',
  CRITICAL: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
};

const IMPACT_STYLES = {
  Neutral: 'text-emerald-600 dark:text-emerald-400',
  Watch: 'text-amber-600 dark:text-amber-400',
  'Potentially unfavorable': 'text-red-600 dark:text-red-400',
};

export default function CropWeatherImpact({
  cropImpact,
  crops,
  selectedCrop,
  onCropChange,
  loading,
}) {
  if (loading) {
    return (
      <div className="card flex h-48 flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
        <Loader2 size={22} className="animate-spin" />
        <span className="text-sm">Analyzing crop weather impact...</span>
      </div>
    );
  }

  const impact = cropImpact;
  const factors = impact?.factors || [];

  return (
    <div className="card p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Leaf size={16} className="text-primary-600 dark:text-primary-400" />
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Crop Weather Impact
          </h3>
        </div>
        {onCropChange && (
          <select
            value={selectedCrop || ''}
            onChange={(event) => onCropChange(event.target.value)}
            className="input-base h-9 w-auto text-xs"
            aria-label="Select crop for weather impact"
          >
            <option value="">Select a crop</option>
            {(crops || []).map((crop) => (
              <option key={crop.id} value={crop.name}>
                {crop.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {!impact ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-2 py-8 text-center">
          <Leaf size={24} className="text-slate-300 dark:text-slate-600" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Select a crop to see how current weather may affect it.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {impact.crop || 'Selected crop'}
            </span>
            <span
              className={cn(
                'rounded-lg px-3 py-1 text-xs font-bold uppercase tracking-wide',
                RISK_STYLES[impact.riskLevel] || RISK_STYLES.LOW
              )}
            >
              Weather risk: {impact.riskLevel}
            </span>
          </div>

          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{impact.summary}</p>

          {factors.length > 0 && (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {factors.map((factor) => {
                const Icon = FACTOR_ICONS[factor.factor] || Info;
                return (
                  <li key={factor.factor} className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-700">
                    <div className="flex items-center gap-2">
                      <Icon size={15} className="text-slate-400 dark:text-slate-500" />
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                        {factor.factor}
                      </span>
                      <span
                        className={cn(
                          'ml-auto text-xs font-bold',
                          IMPACT_STYLES[factor.impact] || 'text-slate-500'
                        )}
                      >
                        {factor.impact}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{factor.reason}</p>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-4 flex items-start gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            <Info size={12} className="mt-0.5 shrink-0" />
            This is a risk indicator based on general crop sensitivity rules and current weather. It
            is not a guarantee about crop condition or prices.
          </p>
        </>
      )}
    </div>
  );
}

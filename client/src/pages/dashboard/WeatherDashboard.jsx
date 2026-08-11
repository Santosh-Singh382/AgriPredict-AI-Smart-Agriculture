import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  CloudSun,
  MapPin,
  RefreshCw,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Minus,
  CloudRain,
  Info,
} from 'lucide-react';
import PageHeader from '../../components/admin/PageHeader.jsx';
import CurrentWeather from '../../components/weather/CurrentWeather.jsx';
import WeatherForecast from '../../components/weather/WeatherForecast.jsx';
import WeatherAlerts from '../../components/weather/WeatherAlerts.jsx';
import WeatherChart from '../../components/weather/WeatherChart.jsx';
import CropWeatherImpact from '../../components/weather/CropWeatherImpact.jsx';
import Button from '../../components/common/Button.jsx';
import { fetchCropOptions, selectCrops } from '../../redux/slices/cropSlice.js';
import { fetchMarketOptions, selectMarkets } from '../../redux/slices/marketSlice.js';
import { weatherService } from '../../services/weatherService.js';
import { getErrorMessage, formatDate } from '../../utils/helpers.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

const TREND_CONFIG = {
  UP: { icon: TrendingUp, label: 'Higher than recent average', className: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400' },
  DOWN: { icon: TrendingDown, label: 'Lower than recent average', className: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400' },
  STABLE: { icon: Minus, label: 'Close to recent average', className: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400' },
};

function formatPrice(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export default function WeatherDashboard() {
  useDocumentTitle('Weather');
  const dispatch = useDispatch();
  const { options: cropOptions } = useSelector(selectCrops);
  const { options: marketOptions } = useSelector(selectMarkets);

  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [market, setMarket] = useState('');
  const [cropId, setCropId] = useState('');
  const [predictionDate, setPredictionDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [current, setCurrent] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [impact, setImpact] = useState(null);
  const [weatherAwarePrediction, setWeatherAwarePrediction] = useState(null);
  const [priceModel, setPriceModel] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    dispatch(fetchCropOptions());
    dispatch(fetchMarketOptions());
  }, [dispatch]);

  const states = useMemo(
    () => [...new Set(marketOptions.map((m) => m.state).filter(Boolean))].sort(),
    [marketOptions]
  );
  const districts = useMemo(() => {
    if (!state) return [];
    return [...new Set(marketOptions.filter((m) => m.state === state).map((m) => m.district).filter(Boolean))].sort();
  }, [marketOptions, state]);
  const markets = useMemo(() => {
    if (!district) return [];
    return [...new Set(marketOptions.filter((m) => m.state === state && m.district === district).map((m) => m.name))].sort();
  }, [marketOptions, state, district]);

  const params = useMemo(() => {
    const p = {};
    if (state) p.state = state;
    if (district) p.district = district;
    if (market) p.market = market;
    return p;
  }, [state, district, market]);

  const selectedCrop = useMemo(
    () => cropOptions.find((c) => c.id === cropId) || null,
    [cropOptions, cropId]
  );

  const loadWeather = useCallback(async () => {
    if (!state && !district && !market) {
      setCurrent(null);
      setForecast([]);
      setAlerts([]);
      setImpact(null);
      setWeatherAwarePrediction(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [currentRes, forecastRes, alertsRes] = await Promise.all([
        weatherService.getCurrent(params),
        weatherService.getForecast({ ...params, days: 5 }),
        weatherService.getAlerts(params),
      ]);
      setCurrent(currentRes.data);
      setForecast(forecastRes.data.forecast || []);
      setAlerts(alertsRes.data.alerts || []);
    } catch (err) {
      setError(getErrorMessage(err));
      setCurrent(null);
      setForecast([]);
      setAlerts([]);
    } finally {
      setLoading(false);
    }
  }, [params, state, district, market]);

  const loadImpact = useCallback(async () => {
    if (!state && !district && !market) return;
    if (!selectedCrop) return;
    try {
      const { data } = await weatherService.getImpact({
        ...params,
        commodity: selectedCrop.name,
        date: predictionDate,
      });
      setImpact(data.cropImpact || null);
      setWeatherAwarePrediction(data.weatherAwarePrediction || null);
      setPriceModel(data.priceModel || null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, [params, selectedCrop, predictionDate, state, district, market]);

  useEffect(() => {
    loadWeather();
  }, [loadWeather]);

  useEffect(() => {
    loadImpact();
  }, [loadImpact]);

  const hasLocation = Boolean(state || district || market);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weather"
        subtitle="Live weather, forecasts and crop impact for your location."
        actions={
          <Button
            variant="outline"
            size="md"
            onClick={loadWeather}
            icon={RefreshCw}
            disabled={loading || !hasLocation}
          >
            Refresh
          </Button>
        }
      />

      <div className="card p-5">
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-1 flex-col gap-1.5 sm:min-w-[160px]">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">State</span>
            <select
              value={state}
              onChange={(event) => {
                setState(event.target.value);
                setDistrict('');
                setMarket('');
              }}
              className="input-base h-10"
            >
              <option value="">Select state</option>
              {states.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-1 flex-col gap-1.5 sm:min-w-[160px]">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">District</span>
            <select
              value={district}
              onChange={(event) => {
                setDistrict(event.target.value);
                setMarket('');
              }}
              disabled={!state}
              className="input-base h-10"
            >
              <option value="">Select district</option>
              {districts.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-1 flex-col gap-1.5 sm:min-w-[160px]">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Market</span>
            <select
              value={market}
              onChange={(event) => setMarket(event.target.value)}
              disabled={!district}
              className="input-base h-10"
            >
              <option value="">Select market</option>
              {markets.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-1 flex-col gap-1.5 sm:min-w-[160px]">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Crop</span>
            <select
              value={cropId}
              onChange={(event) => setCropId(event.target.value)}
              className="input-base h-10"
            >
              <option value="">Select crop</option>
              {cropOptions.map((crop) => (
                <option key={crop.id} value={crop.id}>
                  {crop.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {hasLocation && (
          <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
            <MapPin size={13} className="text-primary-600 dark:text-primary-400" />
            <span>
              Weather is looked up for {[state, district, market].filter(Boolean).join(' → ')}
            </span>
            {current?.resolvedLocation?.latitude != null && (
              <span className="ml-1">
                ({Number(current.resolvedLocation.latitude).toFixed(3)},{' '}
                {Number(current.resolvedLocation.longitude).toFixed(3)})
              </span>
            )}
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
          <Info size={18} className="shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {hasLocation ? (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <CurrentWeather
                weather={current?.weather || current}
                location={current?.location}
                fromCache={current?.fromCache}
                loading={loading}
              />
            </div>
            <div className="lg:col-span-1">
              <CropWeatherImpact
                cropImpact={impact}
                crops={cropOptions}
                selectedCrop={selectedCrop?.name}
                onCropChange={(name) => {
                  const match = cropOptions.find((c) => c.name === name);
                  setCropId(match ? match.id : '');
                }}
                loading={false}
              />
            </div>
          </div>

          <WeatherForecast forecast={forecast} loading={loading} />
          <WeatherAlerts alerts={alerts} loading={loading} />
          <WeatherChart data={forecast} loading={loading} />

          {selectedCrop && (
            <div className="card p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <CloudRain size={16} className="text-primary-600 dark:text-primary-400" />
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Price Prediction with Weather Context
                  </h3>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  Prediction date
                  <input
                    type="date"
                    value={predictionDate}
                    onChange={(event) => setPredictionDate(event.target.value)}
                    className="input-base h-9 w-auto text-xs"
                  />
                </label>
              </div>

              {weatherAwarePrediction?.available === false || !weatherAwarePrediction ? (
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <Sparkles size={18} className="mt-0.5 shrink-0 text-slate-400 dark:text-slate-500" />
                  <div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {weatherAwarePrediction?.error ||
                        'A weather-aware price prediction is not available yet. It requires a trained weather-aware model and sufficient historical price and weather data for this location.'}
                    </p>
                    {priceModel && (
                      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                        Active price model: {priceModel.name || 'Price model'} v
                        {priceModel.version || '—'}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-4 grid gap-4 lg:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Weather-aware predicted price
                    </p>
                    <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 dark:text-white">
                      {formatPrice(weatherAwarePrediction.predictedPrice)}
                      <span className="ml-1 text-sm font-medium text-slate-400">
                        per {weatherAwarePrediction.unit}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                      For {formatDate(weatherAwarePrediction.date)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Model
                    </p>
                    <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {weatherAwarePrediction.modelName || 'Weather Aware'}
                      <span className="ml-1 text-xs font-medium text-slate-400">
                        v{weatherAwarePrediction.modelVersion}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                      Reliability {Math.round(Number(weatherAwarePrediction.reliabilityScore || 0) * 100)}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      Compared to recent average
                    </p>
                    {weatherAwarePrediction.trend && TREND_CONFIG[weatherAwarePrediction.trend] ? (
                      (() => {
                        const TrendIcon = TREND_CONFIG[weatherAwarePrediction.trend].icon;
                        return (
                          <span
                            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              TREND_CONFIG[weatherAwarePrediction.trend].className
                            }`}
                          >
                            <TrendIcon size={13} />
                            {TREND_CONFIG[weatherAwarePrediction.trend].label}
                          </span>
                        );
                      })()
                    ) : (
                      <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">—</p>
                    )}
                    {weatherAwarePrediction.recentAverage != null && (
                      <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
                        Recent average: {formatPrice(weatherAwarePrediction.recentAverage)}
                      </p>
                    )}
                  </div>
                </div>
              )}
              <p className="mt-3 flex items-start gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                <Info size={12} className="mt-0.5 shrink-0" />
                The weather-aware prediction uses observed weather history and live conditions, but
                it is a model estimate, not a guaranteed price.
              </p>
            </div>
          )}
        </>
      ) : (
        <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
          <CloudSun size={36} className="text-slate-300 dark:text-slate-600" />
          <div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Select a location to see live weather
            </p>
            <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              Choose a state, district and market above. Weather data is fetched live from the
              configured weather provider and cached briefly.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Brain,
  CalendarDays,
  TrendingUp,
  TrendingDown,
  Minus,
  Target,
  Database,
  Sparkles,
  ShieldCheck,
  Info,
} from 'lucide-react';
import {
  ComposedChart,
  Line,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import PageHeader from '../../components/admin/PageHeader.jsx';
import ChartCard from '../../components/admin/ChartCard.jsx';
import EmptyState from '../../components/admin/EmptyState.jsx';
import Button from '../../components/common/Button.jsx';
import { fetchCropOptions, selectCrops } from '../../redux/slices/cropSlice.js';
import { fetchMarketOptions, selectMarkets } from '../../redux/slices/marketSlice.js';
import {
  predictPrice,
  forecastPrice,
  fetchPredictionHistory,
  clearPredictionError,
  clearPredictionMessage,
  selectPredictions,
} from '../../redux/slices/predictionSlice.js';
import { priceService } from '../../services/priceService.js';
import { UNITS } from '../../constants/agri.js';
import { formatDate, getErrorMessage } from '../../utils/helpers.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';

const FORECAST_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 15, label: '15 days' },
  { value: 30, label: '30 days' },
];

const TREND_CONFIG = {
  UP: { icon: TrendingUp, label: 'Upward', className: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400' },
  DOWN: { icon: TrendingDown, label: 'Downward', className: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400' },
  STABLE: { icon: Minus, label: 'Stable', className: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400' },
};

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  border: '1px solid #1e293b',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#f1f5f9',
};

const AXIS_TICK = { fill: '#94a3b8', fontSize: 11 };

const COLOR_HISTORICAL = '#16a34a';
const COLOR_PREDICTED = '#0284c7';
const COLOR_FORECAST = '#d97706';

function toDateKey(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

function formatAxisDate(value) {
  if (!value) return '';
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatPrice(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-';
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function toRangeDisplay(range) {
  if (!range) return null;
  if (Array.isArray(range)) return { low: Number(range[0]), high: Number(range[1]) };
  return { low: Number(range.low), high: Number(range.high) };
}

function reliabilityTone(score) {
  if (score >= 0.75) return { bar: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' };
  if (score >= 0.5) return { bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' };
  return { bar: 'bg-red-500', text: 'text-red-600 dark:text-red-400' };
}

function buildExplanation({ trend, reliabilityScore, isForecast }) {
  const parts = [];
  if (trend === 'UP') {
    parts.push(
      'The expected market price is higher than the recent average price for this crop and mandi.'
    );
    parts.push('Consider monitoring the market over the coming days before deciding when to sell.');
  } else if (trend === 'DOWN') {
    parts.push(
      'The expected market price is lower than the recent average price for this crop and mandi.'
    );
    parts.push('Compare offers across nearby mandis and keep an eye on price movements before selling.');
  } else {
    parts.push(
      'The expected market price is close to the recent average, so prices appear stable for this period.'
    );
  }
  if (reliabilityScore < 0.5) {
    parts.push(
      'Historical data coverage for this crop/mandi is limited, so treat this estimate with extra caution.'
    );
  }
  parts.push(
    isForecast
      ? 'This is a model forecast based on historical price patterns, not a guaranteed outcome.'
      : 'This is a model estimate based on historical price patterns, not a guaranteed outcome.'
  );
  return parts;
}

export default function Predictions() {
  useDocumentTitle('AI Price Prediction');
  const dispatch = useDispatch();
  const { options: cropOptions } = useSelector(selectCrops);
  const { options: marketOptions } = useSelector(selectMarkets);
  const {
    history,
    historyPagination,
    lastPrediction,
    status: historyStatus,
    actionStatus,
    actionError,
    error,
    lastMessage,
  } = useSelector(selectPredictions);

  const [cropId, setCropId] = useState('');
  const [marketId, setMarketId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [unit, setUnit] = useState('Quintal');
  const [mode, setMode] = useState('single');
  const [forecastDays, setForecastDays] = useState(7);
  const [historyCrop, setHistoryCrop] = useState('');
  const [historyMarket, setHistoryMarket] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [chartData, setChartData] = useState([]);
  const [chartLoading, setChartLoading] = useState(false);

  const submitting = actionStatus === 'loading';
  const busy = submitting;

  useEffect(() => {
    dispatch(fetchCropOptions());
    dispatch(fetchMarketOptions());
  }, [dispatch]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearPredictionError());
    }
  }, [error, dispatch]);

  useEffect(() => {
    if (actionError) {
      toast.error(actionError);
      dispatch(clearPredictionError());
    }
  }, [actionError, dispatch]);

  useEffect(() => {
    if (lastMessage) {
      toast.success(lastMessage);
      dispatch(clearPredictionMessage());
    }
  }, [lastMessage, dispatch]);

  const selectedMarket = useMemo(
    () => marketOptions.find((market) => market.id === marketId) || null,
    [marketOptions, marketId]
  );

  const loadHistory = useCallback(
    (page = 1) => {
      const params = { page, limit: 10 };
      if (historyCrop) params.crop = historyCrop;
      if (historyMarket) params.market = historyMarket;
      dispatch(fetchPredictionHistory(params));
    },
    [dispatch, historyCrop, historyMarket]
  );

  useEffect(() => {
    loadHistory(1);
  }, [loadHistory]);

  useEffect(() => {
    if (historyPage !== 1) setHistoryPage(1);
    // Refresh the list when filters change.
    loadHistory(historyPage === 1 ? 1 : historyPage);
  }, [historyCrop, historyMarket]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadChart = useCallback(async () => {
    if (!cropId || !marketId) {
      setChartData([]);
      return;
    }
    setChartLoading(true);
    try {
      const from = new Date();
      from.setMonth(from.getMonth() - 6);
      const to = new Date();
      const { data } = await priceService.getHistory({
        crop: cropId,
        market: marketId,
        from: from.toISOString().slice(0, 10),
        to: to.toISOString().slice(0, 10),
      });
      const rows = (data?.prices || []).map((price) => ({
        date: toDateKey(price.date),
        historical: Number(price.modalPrice),
      }));
      setChartData(rows);
    } catch (err) {
      toast.error(getErrorMessage(err));
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  }, [cropId, marketId]);

  useEffect(() => {
    loadChart();
  }, [loadChart]);

  const combinedChartData = useMemo(() => {
    if (!lastPrediction) return chartData;
    const map = new Map(chartData.map((row) => [row.date, { ...row }]));

    if (lastPrediction.forecastDays > 0) {
      (lastPrediction.forecast || []).forEach((point) => {
        const key = toDateKey(point.date);
        const existing = map.get(key) || { date: key };
        map.set(key, { ...existing, forecast: Number(point.predictedPrice) });
      });
    } else {
      const key = toDateKey(lastPrediction.predictionDate);
      const existing = map.get(key) || { date: key };
      map.set(key, { ...existing, predicted: Number(lastPrediction.predictedPrice) });
    }

    return Array.from(map.values()).sort((a, b) => (a.date < b.date ? -1 : 1));
  }, [chartData, lastPrediction]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!cropId || !marketId) {
      toast.error('Please select both a crop and a market.');
      return;
    }
    if (mode === 'single') {
      dispatch(predictPrice({ crop: cropId, market: marketId, date, unit }));
    } else {
      dispatch(forecastPrice({ crop: cropId, market: marketId, startDate: date, days: forecastDays, unit }));
    }
  };

  const selectedTrend = lastPrediction ? TREND_CONFIG[lastPrediction.trend] || TREND_CONFIG.STABLE : null;
  const selectedRange = lastPrediction ? toRangeDisplay(lastPrediction.expectedRange) : null;
  const reliability = lastPrediction ? Number(lastPrediction.reliabilityScore) || 0 : 0;
  const reliabilityClass = reliabilityTone(reliability);
  const isForecast = Boolean(lastPrediction?.forecastDays > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Price Prediction"
        subtitle="Predict crop market prices using the trained machine learning model."
        actions={
          <span className="inline-flex items-center gap-2 rounded-lg bg-primary-50 px-3 py-2 text-xs font-semibold text-primary-700 dark:bg-primary-950 dark:text-primary-400">
            <Sparkles size={14} />
            Powered by ML
          </span>
        }
      />

      <form onSubmit={handleSubmit} className="card p-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="flex flex-col gap-1.5">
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

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Market (Mandi)</span>
            <select
              value={marketId}
              onChange={(event) => setMarketId(event.target.value)}
              className="input-base h-10"
            >
              <option value="">Select market</option>
              {marketOptions.map((market) => (
                <option key={market.id} value={market.id}>
                  {market.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              {mode === 'single' ? 'Prediction Date' : 'Forecast Start Date'}
            </span>
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="input-base h-10"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Price Unit</span>
            <select
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              className="input-base h-10"
            >
              {UNITS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
            <div className="inline-flex rounded-lg border border-slate-200 p-1 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setMode('single')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'single'
                    ? 'bg-primary-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Single Day
              </button>
              <button
                type="button"
                onClick={() => setMode('forecast')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === 'forecast'
                    ? 'bg-primary-600 text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Forecast
              </button>
            </div>

            {mode === 'forecast' && (
              <select
                value={forecastDays}
                onChange={(event) => setForecastDays(Number(event.target.value))}
                className="input-base h-9 w-auto text-xs"
                aria-label="Forecast duration"
              >
                {FORECAST_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <Button type="submit" size="lg" loading={submitting} disabled={busy} icon={Brain}>
            {mode === 'single' ? 'Predict Price' : 'Generate Forecast'}
          </Button>
        </div>

        {selectedMarket && (
          <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
            Location: {selectedMarket.state}
            {selectedMarket.district ? `, ${selectedMarket.district}` : ''}
          </p>
        )}
      </form>

      {lastPrediction ? (
        <>
          <div className="card p-5">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {isForecast ? 'Forecasted Price' : 'Predicted Price'}
                </p>
                <p className="mt-2 font-display text-4xl font-bold text-slate-900 dark:text-white">
                  {formatPrice(lastPrediction.predictedPrice)}
                  <span className="ml-2 text-base font-medium text-slate-400 dark:text-slate-500">
                    per {lastPrediction.unit}
                  </span>
                </p>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  {lastPrediction.cropName} · {lastPrediction.marketName}
                  {lastPrediction.state ? ` · ${lastPrediction.state}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                {selectedTrend && (
                  <div className={`flex items-center gap-2 rounded-xl px-4 py-2.5 ${selectedTrend.className}`}>
                    <selectedTrend.icon size={18} />
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">Trend</p>
                      <p className="text-sm font-bold">{selectedTrend.label}</p>
                    </div>
                  </div>
                )}

                <div className="rounded-xl bg-slate-50 px-4 py-2.5 dark:bg-slate-800/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    Model
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {lastPrediction.modelName || 'ML Model'}
                    <span className="ml-1 text-xs font-medium text-slate-400">
                      v{lastPrediction.modelVersion}
                    </span>
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 px-4 py-2.5 dark:bg-slate-800/60">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                    {isForecast ? 'Forecast Ends' : 'Prediction Date'}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {isForecast
                      ? formatDate(lastPrediction.predictionDate)
                      : formatDate(lastPrediction.predictionDate)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Target size={14} />
                  Historical Average
                </div>
                <p className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {formatPrice(lastPrediction.recentAverage)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Database size={14} />
                  Data Coverage
                </div>
                <p className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                  {lastPrediction.historyAvailable || 0}
                  <span className="ml-1 text-sm font-medium text-slate-400">records</span>
                </p>
              </div>

              {selectedRange && (
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:col-span-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <Info size={14} />
                    Expected Price Range
                  </div>
                  <p className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                    {formatPrice(selectedRange.low)}
                    <span className="mx-2 text-slate-400">–</span>
                    {formatPrice(selectedRange.high)}
                    <span className="ml-1 text-sm font-medium text-slate-400">per {lastPrediction.unit}</span>
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
                    Approximate range around the predicted price based on model error.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <ShieldCheck size={14} />
                  Prediction Reliability
                </div>
                <span className={`text-sm font-bold ${reliabilityClass.text}`}>
                  {Math.round(reliability * 100)}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${reliabilityClass.bar}`}
                  style={{ width: `${Math.round(reliability * 100)}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
                Based on historical coverage and model validation performance — not a guaranteed accuracy.
              </p>
            </div>
          </div>

          {isForecast && lastPrediction.forecast?.length > 0 && (
            <div className="card overflow-hidden p-0">
              <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
                <CalendarDays size={16} className="text-primary-600 dark:text-primary-400" />
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {lastPrediction.forecast.length}-day Forecast
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400">
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Expected Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lastPrediction.forecast.map((point) => (
                      <tr
                        key={toDateKey(point.date)}
                        className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                      >
                        <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                          {formatDate(point.date)}
                        </td>
                        <td className="px-5 py-2.5 font-semibold text-slate-900 dark:text-white">
                          {formatPrice(point.predictedPrice)}
                          <span className="ml-1 text-xs font-medium text-slate-400">
                            per {lastPrediction.unit}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <ChartCard
            title="Price Outlook"
            subtitle="Historical modal prices vs predicted / forecast price"
            loading={chartLoading}
            empty={combinedChartData.length === 0}
          >
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={combinedChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" />
                <XAxis
                  dataKey="date"
                  tick={AXIS_TICK}
                  tickFormatter={formatAxisDate}
                  minTickGap={32}
                />
                <YAxis tick={AXIS_TICK} width={56} tickFormatter={(value) => formatPrice(value)} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, name) => [formatPrice(value), name]} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="historical"
                  name="Historical Price"
                  stroke={COLOR_HISTORICAL}
                  strokeWidth={2}
                  dot={false}
                />
                {!isForecast && (
                  <Scatter
                    data={combinedChartData.filter((row) => row.predicted !== undefined)}
                    dataKey="predicted"
                    name="Predicted Price"
                    fill={COLOR_PREDICTED}
                  />
                )}
                {isForecast && (
                  <Line
                    type="monotone"
                    dataKey="forecast"
                    name="Forecast"
                    stroke={COLOR_FORECAST}
                    strokeWidth={2.5}
                    strokeDasharray="6 3"
                    dot={{ r: 3, fill: COLOR_FORECAST }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </ChartCard>

          <div className="card p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
                <Info size={18} />
              </span>
              <div className="space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  What this means for you
                </h3>
                {buildExplanation({
                  trend: lastPrediction.trend,
                  reliabilityScore: reliability,
                  isForecast,
                }).map((line) => (
                  <p key={line} className="text-sm text-slate-500 dark:text-slate-400">
                    {line}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : (
        <ChartCard
          title="Price Outlook"
          subtitle="Select a crop and market, then run a prediction to see the chart."
          loading={chartLoading}
          empty={combinedChartData.length === 0}
        >
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={combinedChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" />
              <XAxis dataKey="date" tick={AXIS_TICK} tickFormatter={formatAxisDate} minTickGap={32} />
              <YAxis tick={AXIS_TICK} width={56} tickFormatter={(value) => formatPrice(value)} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value, name) => [formatPrice(value), name]} />
              <Legend />
              <Line
                type="monotone"
                dataKey="historical"
                name="Historical Price"
                stroke={COLOR_HISTORICAL}
                strokeWidth={2}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartCard>
      )}

      <div className="card overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700">
          <div className="flex items-center gap-2">
            <Database size={16} className="text-primary-600 dark:text-primary-400" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Prediction History
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={historyCrop}
              onChange={(event) => setHistoryCrop(event.target.value)}
              aria-label="Filter history by crop"
              className="input-base h-9 w-auto text-xs"
            >
              <option value="">All crops</option>
              {cropOptions.map((crop) => (
                <option key={crop.id} value={crop.id}>
                  {crop.name}
                </option>
              ))}
            </select>
            <select
              value={historyMarket}
              onChange={(event) => setHistoryMarket(event.target.value)}
              aria-label="Filter history by market"
              className="input-base h-9 w-auto text-xs"
            >
              <option value="">All markets</option>
              {marketOptions.map((market) => (
                <option key={market.id} value={market.id}>
                  {market.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {historyStatus === 'loading' ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-400">
            Loading history...
          </div>
        ) : history.length === 0 ? (
          <EmptyState
            icon={Database}
            title="No predictions yet"
            description="Run your first prediction above and it will appear here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Crop</th>
                  <th className="px-5 py-3">Market</th>
                  <th className="px-5 py-3">Price</th>
                  <th className="px-5 py-3">Trend</th>
                  <th className="px-5 py-3">Reliability</th>
                  <th className="px-5 py-3">Model</th>
                </tr>
              </thead>
              <tbody>
                {history.map((prediction) => {
                  const trend = TREND_CONFIG[prediction.trend] || TREND_CONFIG.STABLE;
                  return (
                    <tr
                      key={prediction.id}
                      className="border-b border-slate-100 last:border-0 dark:border-slate-800"
                    >
                      <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {formatDate(prediction.predictionDate)}
                        {prediction.forecastDays > 0 && (
                          <span className="ml-2 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-600 dark:bg-amber-950 dark:text-amber-400">
                            {prediction.forecastDays}d forecast
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-white">
                        {prediction.cropName}
                      </td>
                      <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {prediction.marketName}
                      </td>
                      <td className="px-5 py-2.5 font-semibold text-slate-900 dark:text-white">
                        {formatPrice(prediction.predictedPrice)}
                        <span className="ml-1 text-xs font-medium text-slate-400">
                          /{prediction.unit}
                        </span>
                      </td>
                      <td className="px-5 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${trend.className}`}
                        >
                          <trend.icon size={12} />
                          {trend.label}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {Math.round(Number(prediction.reliabilityScore || 0) * 100)}%
                      </td>
                      <td className="px-5 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                        {prediction.modelName}
                        <span className="ml-1 text-slate-400">v{prediction.modelVersion}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {historyPagination && historyPagination.pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Page {historyPagination.page} of {historyPagination.pages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={historyPage <= 1 || historyStatus === 'loading'}
                onClick={() => {
                  const next = historyPage - 1;
                  setHistoryPage(next);
                  loadHistory(next);
                }}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={historyPage >= historyPagination.pages || historyStatus === 'loading'}
                onClick={() => {
                  const next = historyPage + 1;
                  setHistoryPage(next);
                  loadHistory(next);
                }}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

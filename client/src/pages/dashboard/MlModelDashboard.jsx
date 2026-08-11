import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Brain,
  RefreshCw,
  Boxes,
  CalendarClock,
  Database,
  Activity,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle2,
  AlertTriangle,
  History,
  Cpu,
  CloudSun,
  CloudRain,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import PageHeader from '../../components/admin/PageHeader.jsx';
import StatCard from '../../components/admin/StatCard.jsx';
import ChartCard from '../../components/admin/ChartCard.jsx';
import ConfirmDialog from '../../components/admin/ConfirmDialog.jsx';
import EmptyState from '../../components/admin/EmptyState.jsx';
import Button from '../../components/common/Button.jsx';
import {
  fetchModelInfo,
  fetchModelStats,
  retrainModel,
  clearPredictionError,
  clearPredictionMessage,
  selectPredictions,
} from '../../redux/slices/predictionSlice.js';
import { formatDate } from '../../utils/helpers.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { weatherService } from '../../services/weatherService.js';

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  border: '1px solid #1e293b',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#f1f5f9',
};

const AXIS_TICK = { fill: '#94a3b8', fontSize: 11 };

function formatPrice(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '-';
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

function MetricCell({ label, value, suffix }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className="mt-1.5 font-display text-lg font-bold text-slate-900 dark:text-white">
        {value}
        {suffix && <span className="ml-1 text-xs font-medium text-slate-400">{suffix}</span>}
      </p>
    </div>
  );
}

const TREND_CONFIG = {
  UP: { icon: TrendingUp, className: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400' },
  DOWN: { icon: TrendingDown, className: 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400' },
  STABLE: { icon: Minus, className: 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400' },
};

function WeatherModelMetrics({ meta }) {
  const test = meta.metrics?.test || {};
  return (
    <div className="mt-3 grid grid-cols-2 gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">MAE</p>
        <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">{formatPrice(test.mae)}</p>
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">RMSE</p>
        <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">{formatPrice(test.rmse)}</p>
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">R²</p>
        <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">{test.r2 ?? '-'}</p>
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">MAPE</p>
        <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
          {test.mape ?? '-'}
          {test.mape != null && <span className="ml-1 text-xs font-medium text-slate-400">%</span>}
        </p>
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Records</p>
        <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
          {Number(meta.trainingRecords || 0).toLocaleString('en-IN')}
        </p>
      </div>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Version</p>
        <p className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
          v{meta.modelVersion ?? '-'}
        </p>
      </div>
      <div className="col-span-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Trained</p>
        <p className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
          {meta.trainingDate ? formatDate(meta.trainingDate) : '-'}
        </p>
      </div>
    </div>
  );
}

export default function MlModelDashboard() {
  useDocumentTitle('AI Model Dashboard');
  const dispatch = useDispatch();
  const {
    modelInfo,
    modelStats,
    status,
    actionStatus,
    actionError,
    error,
    lastMessage,
  } = useSelector(selectPredictions);

  const [retrainOpen, setRetrainOpen] = useState(false);

  const [weatherComparison, setWeatherComparison] = useState(null);
  const [weatherModels, setWeatherModels] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState(null);
  const [weatherRetraining, setWeatherRetraining] = useState(false);
  const [weatherRetrainOpen, setWeatherRetrainOpen] = useState(false);

  const loading = status === 'loading';
  const retraining = actionStatus === 'loading';

  const loadWeatherComparison = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const response = await weatherService.getWeatherModels();
      if (response?.data?.error) {
        throw new Error(response.data.error);
      }
      setWeatherComparison(response?.data?.comparison || null);
      setWeatherModels(response?.data?.models || null);
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        'Could not load weather model comparison information.';
      setWeatherError(
        message.toLowerCase().includes('not found') ||
          message.toLowerCase().includes('not been trained')
          ? 'Weather comparison models have not been trained yet. Backfill historical weather and run the comparison training to enable this section.'
          : message
      );
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    dispatch(fetchModelInfo());
    dispatch(fetchModelStats());
    loadWeatherComparison();
  }, [dispatch, loadWeatherComparison]);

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

  const handleRetrain = async () => {
    setRetrainOpen(false);
    await dispatch(retrainModel());
    dispatch(fetchModelStats());
  };

  const handleWeatherRetrain = async () => {
    setWeatherRetrainOpen(false);
    setWeatherRetraining(true);
    try {
      await weatherService.trainWeatherModels();
      await loadWeatherComparison();
      toast.success('Weather comparison models trained successfully.');
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          err?.response?.data?.detail ||
          'Could not retrain weather comparison models.'
      );
    } finally {
      setWeatherRetraining(false);
    }
  };

  const globalComparison = weatherComparison?.global || null;
  const overall = weatherComparison?.overall || null;
  const globalModels = weatherModels?.global || null;
  const improvement = overall?.improvementPercent;
  const hasWeatherComparison = Boolean(weatherComparison);
  const hasWeatherModels = Boolean(globalModels?.priceOnly && globalModels?.weatherAware);

  const metadata = modelInfo?.model || null;
  const validationMetrics = metadata?.metrics?.validation || {};
  const testMetrics = metadata?.metrics?.test || {};
  const totals = modelStats?.totals || {};
  const errorStats = modelStats?.errorStats || null;
  const dailyCounts = modelStats?.dailyCounts || [];
  const recentPredictions = modelStats?.recentPredictions || [];
  const lastPrediction = modelStats?.lastPrediction || null;

  const hasModel = Boolean(metadata);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Model Dashboard"
        subtitle="Monitor the deployed prediction model, its performance and prediction activity."
        actions={
          <Button
            onClick={() => setRetrainOpen(true)}
            loading={retraining}
            disabled={retraining}
            icon={RefreshCw}
          >
            Retrain Model
          </Button>
        }
      />

      {!modelInfo?.mlServiceAvailable && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
          <AlertTriangle size={18} className="shrink-0" />
          <p>
            The ML service is currently unreachable. Model information may be unavailable and
            prediction requests will fail until it is started.
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          icon={Cpu}
          label="Total Predictions"
          value={totals.totalPredictions ?? 0}
          color="text-primary-600 bg-primary-50 dark:bg-primary-950 dark:text-primary-400"
        />
        <StatCard
          icon={Database}
          label="Price Records"
          value={totals.totalPrices ?? 0}
          color="text-secondary-600 bg-secondary-50 dark:bg-secondary-950 dark:text-secondary-400"
        />
        <StatCard
          icon={CheckCircle2}
          label="Reconciled"
          value={totals.reconciledPredictions ?? 0}
          hint="Predictions matched to actuals"
          color="text-emerald-600 bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-400"
        />
        <StatCard
          icon={Activity}
          label="Unresolved"
          value={totals.unresolvedPredictions ?? 0}
          hint="Awaiting actual prices"
          color="text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-400"
        />
      </div>

      <div className="card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
                <Brain size={20} />
              </span>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {hasModel ? metadata.modelName : 'No trained model'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {hasModel ? `Model v${metadata.version} · ${metadata.target}` : 'Train the model to enable predictions.'}
                </p>
              </div>
            </div>
          </div>
          {hasModel && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                metadata.status === 'active'
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'
                  : 'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-current" />
              {metadata.status}
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-400">
            Loading model information...
          </div>
        ) : hasModel ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCell label="Training Date" value={formatDate(metadata.trainingDate)} />
            <MetricCell
              label="Training Records"
              value={Number(metadata.trainingRecords || 0).toLocaleString('en-IN')}
            />
            <MetricCell label="MAE" value={formatPrice(validationMetrics.mae)} />
            <MetricCell label="RMSE" value={formatPrice(validationMetrics.rmse)} />
            <MetricCell label="R²" value={validationMetrics.r2 ?? '-'} />
            <MetricCell
              label="MAPE"
              value={validationMetrics.mape ?? '-'}
              suffix="%"
            />
            <MetricCell label="Test RMSE" value={formatPrice(testMetrics.rmse)} />
            <MetricCell
              label="Dataset Version"
              value={metadata.datasetVersion ? `#${metadata.datasetVersion.slice(-6)}` : '-'}
            />
          </div>
        ) : (
          <EmptyState
            icon={Brain}
            title="No model available"
            description="Start the ML service and run `python -m training.train` to train and deploy a model."
          />
        )}

      {hasModel && metadata.dataQuality && (
        <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>Total records: {metadata.dataQuality.total}</span>
          <span>Valid: {metadata.dataQuality.valid}</span>
          <span>Invalid: {metadata.dataQuality.invalid}</span>
          <span>Duplicates: {metadata.dataQuality.duplicates}</span>
          <span>Outliers: {metadata.dataQuality.outliers}</span>
        </div>
      )}
      </div>

      <div className="card p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950 dark:text-sky-400">
                <CloudRain size={20} />
              </span>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Weather-Aware Model Comparison
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Price-only model vs price + weather model trained on aligned historical data.
                </p>
              </div>
            </div>
          </div>
          {hasWeatherComparison && (
            <Button
              onClick={() => setWeatherRetrainOpen(true)}
              loading={weatherRetraining}
              disabled={weatherRetraining}
              icon={RefreshCw}
            >
              Retrain Weather Models
            </Button>
          )}
        </div>

        {weatherLoading ? (
          <div className="flex items-center justify-center py-16 text-sm text-slate-400">
            Loading weather model comparison...
          </div>
        ) : weatherError ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
            <p className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              {weatherError}
            </p>
          </div>
        ) : !hasWeatherComparison ? (
          <EmptyState
            icon={CloudSun}
            title="No weather comparison available"
            description="Backfill historical weather data and train the price-only vs weather-aware comparison to see how weather affects prediction quality."
          />
        ) : (
          <>
            {overall && (
              <div
                className={`mt-6 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
                  improvement > 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300'
                }`}
              >
                {improvement > 0 ? (
                  <ArrowUpRight size={18} className="shrink-0" />
                ) : (
                  <ArrowDownRight size={18} className="shrink-0" />
                )}
                <p>
                  <span className="font-semibold">{overall.summary}</span>
                  {improvement > 0 ? ` Weather-aware model improved RMSE by ${improvement}%.` : ''}
                </p>
              </div>
            )}

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <Brain size={16} />
                  </span>
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Model A · Price Only
                  </h4>
                </div>
                {globalModels?.priceOnly ? (
                  <WeatherModelMetrics meta={globalModels.priceOnly} />
                ) : (
                  <p className="mt-3 text-xs text-slate-400">No price-only metadata available.</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-900/60 dark:text-sky-300">
                    <CloudRain size={16} />
                  </span>
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Model B · Price + Weather
                  </h4>
                </div>
                {globalModels?.weatherAware ? (
                  <WeatherModelMetrics meta={globalModels.weatherAware} />
                ) : (
                  <p className="mt-3 text-xs text-slate-400">No weather-aware metadata available.</p>
                )}
              </div>
            </div>

            {globalComparison?.weatherFeatures?.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span className="font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Weather features:
                </span>
                {globalComparison.weatherFeatures.map((feature) => (
                  <span
                    key={feature}
                    className="rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {feature}
                  </span>
                ))}
              </div>
            )}

            {globalComparison && (
              <div className="mt-4 flex flex-wrap gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>Training records: {globalComparison.rows}</span>
                <span>Weather records: {weatherComparison.weatherRecords}</span>
                <span>Featured rows: {weatherComparison.featuredRows}</span>
                <span>Dataset: #{weatherComparison.datasetVersion?.slice(-6)}</span>
              </div>
            )}
          </>
        )}
      </div>

      {errorStats && (
        <div className="card p-5">
          <div className="flex items-center gap-2">
            <Activity size={16} className="text-primary-600 dark:text-primary-400" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Live Prediction Accuracy
            </h3>
          </div>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            Average absolute error between predictions and actual modal prices once they become available.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <MetricCell label="Avg Absolute Error" value={formatPrice(errorStats.avgAbsoluteError)} />
            <MetricCell label="Max Absolute Error" value={formatPrice(errorStats.maxAbsoluteError)} />
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard
            title="Prediction Activity"
            subtitle="Predictions generated per day (last 30 days)"
            loading={loading}
            empty={dailyCounts.length === 0}
          >
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={dailyCounts} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" vertical={false} />
                <XAxis dataKey="date" tick={AXIS_TICK} tickFormatter={(value) => value?.slice(5) || ''} minTickGap={24} />
                <YAxis tick={AXIS_TICK} width={40} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Predictions" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <div className="card overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
            <History size={16} className="text-primary-600 dark:text-primary-400" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Recent Predictions
            </h3>
          </div>
          {recentPredictions.length === 0 ? (
            <EmptyState
              icon={History}
              title="No recent predictions"
              description="Predictions made through the app will appear here."
            />
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentPredictions.slice(0, 8).map((prediction) => {
                const trend = TREND_CONFIG[prediction.trend] || TREND_CONFIG.STABLE;
                return (
                  <li key={prediction.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {prediction.cropName} · {prediction.marketName}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
                        <CalendarClock size={12} />
                        {formatDate(prediction.createdAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {formatPrice(prediction.predictedPrice)}
                      </span>
                      <span className={`rounded-md p-1 ${trend.className}`}>
                        <trend.icon size={14} />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {lastPrediction && (
        <div className="card p-5">
          <div className="flex items-center gap-2">
            <Boxes size={16} className="text-primary-600 dark:text-primary-400" />
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Latest Prediction
            </h3>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {lastPrediction.cropName} · {lastPrediction.marketName}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {formatPrice(lastPrediction.predictedPrice)} / {lastPrediction.unit}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {formatDate(lastPrediction.predictionDate)}
            </p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={retrainOpen}
        title="Retrain the prediction model?"
        description="This will re-export the latest price data, re-run the full training pipeline, evaluate all candidate models and deploy the best one. It may take a few minutes."
        confirmLabel="Retrain Model"
        tone="info"
        loading={retraining}
        onConfirm={handleRetrain}
        onCancel={() => setRetrainOpen(false)}
      />

      <ConfirmDialog
        open={weatherRetrainOpen}
        title="Retrain weather comparison models?"
        description="This will re-export the latest price and weather datasets, then retrain and compare the price-only (Model A) and price + weather (Model B) models. It may take a few minutes."
        confirmLabel="Retrain Weather Models"
        tone="info"
        loading={weatherRetraining}
        onConfirm={handleWeatherRetrain}
        onCancel={() => setWeatherRetrainOpen(false)}
      />
    </div>
  );
}

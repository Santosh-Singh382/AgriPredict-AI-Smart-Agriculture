import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Sprout,
  Store,
  Banknote,
  Activity,
  Database,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import {
  fetchAnalyticsSummary,
  fetchPriceTrend,
  fetchMonthlyAverage,
  fetchYearlyTrend,
  fetchMarketComparison,
  fetchCropComparison,
  clearAnalyticsError,
  selectAnalytics,
} from '../../redux/slices/analyticsSlice.js';
import { fetchCropOptions, selectCrops } from '../../redux/slices/cropSlice.js';
import { fetchMarketOptions, selectMarkets } from '../../redux/slices/marketSlice.js';
import { PRICE_RANGES } from '../../constants/agri.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/admin/PageHeader.jsx';
import StatCard from '../../components/admin/StatCard.jsx';
import ChartCard from '../../components/admin/ChartCard.jsx';

const COLORS = {
  primary: '#16a34a',
  secondary: '#059669',
  amber: '#d97706',
  indigo: '#6366f1',
  emerald: '#10b981',
  sky: '#0284c7',
};

const TOOLTIP_STYLE = {
  backgroundColor: '#0f172a',
  border: '1px solid #1e293b',
  borderRadius: '12px',
  fontSize: '12px',
  color: '#f1f5f9',
};

const AXIS_TICK = { fill: '#94a3b8', fontSize: 11 };

function formatMonthLabel(value) {
  if (!value) return '';
  const parts = String(value).split(' ');
  if (parts.length === 2) return `${parts[0]} '${parts[1].slice(2)}`;
  return value;
}

export default function AnalyticsDashboard() {
  useDocumentTitle('Market Analytics');
  const dispatch = useDispatch();
  const { summary, trend, monthly, yearly, marketComparison, cropComparison, status, chartStatus, error } =
    useSelector(selectAnalytics);
  const { options: cropOptions } = useSelector(selectCrops);
  const { options: marketOptions } = useSelector(selectMarkets);

  const [trendRange, setTrendRange] = useState('30d');
  const [trendCrop, setTrendCrop] = useState('');
  const [monthlyCrop, setMonthlyCrop] = useState('');
  const [marketCrop, setMarketCrop] = useState('');
  const [cropMarket, setCropMarket] = useState('');

  const loading = status === 'loading';
  const chartsLoading = chartStatus === 'loading';

  useEffect(() => {
    dispatch(fetchAnalyticsSummary());
    dispatch(fetchCropOptions());
    dispatch(fetchMarketOptions());
  }, [dispatch]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearAnalyticsError());
    }
  }, [error, dispatch]);

  useEffect(() => {
    dispatch(fetchPriceTrend({ range: trendRange, crop: trendCrop || undefined }));
  }, [dispatch, trendRange, trendCrop]);

  useEffect(() => {
    dispatch(fetchMonthlyAverage({ crop: monthlyCrop || undefined }));
  }, [dispatch, monthlyCrop]);

  useEffect(() => {
    dispatch(fetchYearlyTrend({}));
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchMarketComparison({ crop: marketCrop || undefined }));
  }, [dispatch, marketCrop]);

  useEffect(() => {
    dispatch(fetchCropComparison({ market: cropMarket || undefined }));
  }, [dispatch, cropMarket]);

  const summaryCards = [
    {
      icon: Sprout,
      label: 'Total Crops',
      value: summary.totalCrops ?? 0,
      color: 'text-primary-600 bg-primary-50 dark:bg-primary-950 dark:text-primary-400',
    },
    {
      icon: Store,
      label: 'Total Markets',
      value: summary.totalMarkets ?? 0,
      color: 'text-secondary-600 bg-secondary-50 dark:bg-secondary-950 dark:text-secondary-400',
    },
    {
      icon: Banknote,
      label: "Today's Price Entries",
      value: summary.todayEntries ?? 0,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-400',
    },
    {
      icon: Activity,
      label: 'Active Markets',
      value: summary.activeMarkets ?? 0,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-400',
    },
    {
      icon: Database,
      label: 'Total Price Records',
      value: summary.totalPrices ?? 0,
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950 dark:text-indigo-400',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Market Analytics"
        subtitle="Insights into crop prices, market trends, and historical performance."
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {summaryCards.map(({ icon, label, value, color }) => (
          <StatCard key={label} icon={icon} label={label} value={value} color={color} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard
            title="Crop Price Trend"
            subtitle="Average modal price over the selected period"
            loading={chartsLoading}
            empty={trend?.results?.length === 0}
            actions={
              <div className="flex flex-wrap items-center justify-end gap-2">
                <select
                  value={trendCrop}
                  onChange={(event) => setTrendCrop(event.target.value)}
                  aria-label="Filter trend by crop"
                  className="input-base h-9 w-auto py-1.5 text-xs"
                >
                  <option value="">All crops</option>
                  {cropOptions.map((crop) => (
                    <option key={crop.id} value={crop.id}>
                      {crop.name}
                    </option>
                  ))}
                </select>
                <select
                  value={trendRange}
                  onChange={(event) => setTrendRange(event.target.value)}
                  aria-label="Trend range"
                  className="input-base h-9 w-auto py-1.5 text-xs"
                >
                  {PRICE_RANGES.map((range) => (
                    <option key={range.value} value={range.value}>
                      {range.label}
                    </option>
                  ))}
                </select>
              </div>
            }
          >
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={trend?.results || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="modalGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.primary} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={COLORS.primary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" />
                <XAxis dataKey="date" tick={AXIS_TICK} tickFormatter={(value) => value?.slice(5) || ''} minTickGap={24} />
                <YAxis tick={AXIS_TICK} width={52} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [`₹${value}`, 'Avg price']} />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="average"
                  name="Average"
                  stroke={COLORS.primary}
                  strokeWidth={2}
                  fill="url(#modalGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="min"
                  name="Min"
                  stroke={COLORS.sky}
                  strokeWidth={1.5}
                  fill="transparent"
                />
                <Area
                  type="monotone"
                  dataKey="max"
                  name="Max"
                  stroke={COLORS.amber}
                  strokeWidth={1.5}
                  fill="transparent"
                />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        <ChartCard
          title="Monthly Average Price"
          subtitle="Last 12 months of price data"
          loading={chartsLoading}
          empty={monthly?.results?.length === 0}
          actions={
            <select
              value={monthlyCrop}
              onChange={(event) => setMonthlyCrop(event.target.value)}
              aria-label="Filter monthly average by crop"
              className="input-base h-9 w-auto py-1.5 text-xs"
            >
              <option value="">All crops</option>
              {cropOptions.map((crop) => (
                <option key={crop.id} value={crop.id}>
                  {crop.name}
                </option>
              ))}
            </select>
          }
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={monthly?.results || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" />
              <XAxis dataKey="label" tick={AXIS_TICK} tickFormatter={formatMonthLabel} minTickGap={20} />
              <YAxis tick={AXIS_TICK} width={52} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [`₹${value}`, 'Avg price']} />
              <Bar dataKey="average" name="Average" fill={COLORS.secondary} radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Yearly Trend"
          subtitle="Average modal price by calendar year"
          loading={chartsLoading}
          empty={yearly?.results?.length === 0}
        >
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={yearly?.results || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" />
              <XAxis dataKey="year" tick={AXIS_TICK} />
              <YAxis tick={AXIS_TICK} width={52} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [`₹${value}`, 'Avg price']} />
              <Line
                type="monotone"
                dataKey="average"
                name="Average"
                stroke={COLORS.indigo}
                strokeWidth={2.5}
                dot={{ r: 4, fill: COLORS.indigo }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Market Comparison"
          subtitle="Average price of the selected crop across markets (last 30 days)"
          loading={chartsLoading}
          empty={marketComparison?.results?.length === 0}
          actions={
            <select
              value={marketCrop}
              onChange={(event) => setMarketCrop(event.target.value)}
              aria-label="Filter market comparison by crop"
              className="input-base h-9 w-auto py-1.5 text-xs"
            >
              <option value="">All crops</option>
              {cropOptions.map((crop) => (
                <option key={crop.id} value={crop.id}>
                  {crop.name}
                </option>
              ))}
            </select>
          }
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={marketComparison?.results || []}
              layout="vertical"
              margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" horizontal={false} />
              <XAxis type="number" tick={AXIS_TICK} />
              <YAxis type="category" dataKey="market" tick={AXIS_TICK} width={96} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [`₹${value}`, 'Avg price']} />
              <Bar dataKey="average" name="Average" fill={COLORS.emerald} radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Crop Comparison"
          subtitle="Average price across crops in the selected market (last 30 days)"
          loading={chartsLoading}
          empty={cropComparison?.results?.length === 0}
          actions={
            <select
              value={cropMarket}
              onChange={(event) => setCropMarket(event.target.value)}
              aria-label="Filter crop comparison by market"
              className="input-base h-9 w-auto py-1.5 text-xs"
            >
              <option value="">All markets</option>
              {marketOptions.map((market) => (
                <option key={market.id} value={market.id}>
                  {market.name}
                </option>
              ))}
            </select>
          }
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={cropComparison?.results || []}
              layout="vertical"
              margin={{ top: 4, right: 8, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b22" horizontal={false} />
              <XAxis type="number" tick={AXIS_TICK} />
              <YAxis type="category" dataKey="crop" tick={AXIS_TICK} width={96} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(value) => [`₹${value}`, 'Avg price']} />
              <Bar dataKey="average" name="Average" fill={COLORS.amber} radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

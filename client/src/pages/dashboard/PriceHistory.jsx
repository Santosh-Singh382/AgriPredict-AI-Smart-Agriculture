import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CalendarRange, Database, TrendingDown, TrendingUp, Wallet, History } from 'lucide-react';
import { fetchPriceHistory, clearPricesError, selectPrices } from '../../redux/slices/priceSlice.js';
import { fetchCropOptions, selectCrops } from '../../redux/slices/cropSlice.js';
import { fetchMarketOptions, selectMarkets } from '../../redux/slices/marketSlice.js';
import { PRICE_RANGES } from '../../constants/agri.js';
import { formatDate } from '../../utils/helpers.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/admin/PageHeader.jsx';
import StatCard from '../../components/admin/StatCard.jsx';
import TableSkeleton from '../../components/admin/TableSkeleton.jsx';
import EmptyState from '../../components/admin/EmptyState.jsx';

function formatCurrency(value) {
  if (value === null || value === undefined) return '-';
  return `₹${Number(value).toLocaleString('en-IN')}`;
}

export default function PriceHistory() {
  useDocumentTitle('Historical Price Data');
  const dispatch = useDispatch();
  const { history, status, error } = useSelector(selectPrices);
  const { options: cropOptions } = useSelector(selectCrops);
  const { options: marketOptions } = useSelector(selectMarkets);

  const [cropFilter, setCropFilter] = useState('');
  const [marketFilter, setMarketFilter] = useState('');
  const [range, setRange] = useState('7d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    dispatch(fetchCropOptions());
    dispatch(fetchMarketOptions());
  }, [dispatch]);

  useEffect(() => {
    const params = {
      crop: cropFilter || undefined,
      market: marketFilter || undefined,
      range,
      from: range === 'custom' && fromDate ? fromDate : undefined,
      to: range === 'custom' && toDate ? toDate : undefined,
    };
    dispatch(fetchPriceHistory(params));
  }, [dispatch, cropFilter, marketFilter, range, fromDate, toDate]);

  useEffect(() => {
    if (error) {
      toast.error(error);
      dispatch(clearPricesError());
    }
  }, [error, dispatch]);

  const isLoading = status === 'loading' && history.prices.length === 0;
  const isCustom = range === 'custom';

  const totals = history.totals || { entries: 0, min: 0, max: 0, average: 0 };

  const stats = [
    {
      icon: Database,
      label: 'Total Entries',
      value: totals.entries ?? 0,
      color: 'text-primary-600 bg-primary-50 dark:bg-primary-950 dark:text-primary-400',
    },
    {
      icon: TrendingDown,
      label: 'Min Price',
      value: formatCurrency(totals.min),
      color: 'text-sky-600 bg-sky-50 dark:bg-sky-950 dark:text-sky-400',
    },
    {
      icon: TrendingUp,
      label: 'Max Price',
      value: formatCurrency(totals.max),
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-400',
    },
    {
      icon: Wallet,
      label: 'Average Price',
      value: formatCurrency(totals.average),
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-400',
    },
  ];

  const rangeLabel = useMemo(() => {
    const match = PRICE_RANGES.find((item) => item.value === range);
    if (match) return match.label;
    return 'Selected range';
  }, [range]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Historical Price Data"
        subtitle="Browse crop price records across time ranges and analyse price summaries."
      />

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={cropFilter}
              onChange={(event) => setCropFilter(event.target.value)}
              aria-label="Filter by crop"
              className="input-base h-10 w-auto py-2"
            >
              <option value="">All crops</option>
              {cropOptions.map((crop) => (
                <option key={crop.id} value={crop.id}>
                  {crop.name}
                </option>
              ))}
            </select>
            <select
              value={marketFilter}
              onChange={(event) => setMarketFilter(event.target.value)}
              aria-label="Filter by market"
              className="input-base h-10 w-auto py-2"
            >
              <option value="">All markets</option>
              {marketOptions.map((market) => (
                <option key={market.id} value={market.id}>
                  {market.name}
                </option>
              ))}
            </select>
            <select
              value={range}
              onChange={(event) => setRange(event.target.value)}
              aria-label="Select time range"
              className="input-base h-10 w-auto py-2"
            >
              {PRICE_RANGES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          {isCustom && (
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                aria-label="From date"
                className="input-base h-10 w-auto py-2"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                aria-label="To date"
                className="input-base h-10 w-auto py-2"
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 border-b border-slate-100 p-4 dark:border-slate-800 lg:grid-cols-4">
          {stats.map((stat) => (
            <StatCard key={stat.label} {...stat} hint={rangeLabel} />
          ))}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
                <th className="px-5 py-3.5 font-semibold">Date</th>
                <th className="px-5 py-3.5 font-semibold">Crop</th>
                <th className="px-5 py-3.5 font-semibold">Market</th>
                <th className="px-5 py-3.5 text-right font-semibold">Min</th>
                <th className="px-5 py-3.5 text-right font-semibold">Modal</th>
                <th className="px-5 py-3.5 text-right font-semibold">Max</th>
                <th className="px-5 py-3.5 font-semibold">Unit</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <TableSkeleton rows={6} columns={7} />
              ) : history.prices.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={History}
                      title="No historical price data"
                      description="No price records match the selected crop, market or time range."
                    />
                  </td>
                </tr>
              ) : (
                history.prices.map((price) => (
                  <tr
                    key={price.id}
                    className="border-b border-slate-50 transition-colors last:border-0 hover:bg-slate-50/70 dark:border-slate-800/60 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                        <CalendarRange size={14} className="shrink-0 text-primary-500" />
                        <span>{formatDate(price.date)}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                      {typeof price.crop === 'object' ? price.crop.name : price.crop}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                      {typeof price.market === 'object' ? price.market.name : price.market}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium text-slate-700 dark:text-slate-200">
                      {formatCurrency(price.minPrice)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold text-primary-600 dark:text-primary-400">
                      {formatCurrency(price.modalPrice)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium text-slate-700 dark:text-slate-200">
                      {formatCurrency(price.maxPrice)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">{price.unit}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

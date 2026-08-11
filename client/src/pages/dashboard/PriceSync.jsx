import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  RefreshCw,
  ArrowLeft,
  Database,
  CheckCircle2,
  SkipForward,
  XCircle,
  Info,
  Loader2,
} from 'lucide-react';
import { priceService } from '../../services/priceService.js';
import { getErrorMessage } from '../../utils/helpers.js';
import { INDIAN_STATES } from '../../constants/agri.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import PageHeader from '../../components/admin/PageHeader.jsx';
import Button from '../../components/common/Button.jsx';

const EMPTY_RESULT = {
  fetched: 0,
  imported: 0,
  skippedUnmatched: 0,
  skippedDuplicate: 0,
  skippedInvalid: 0,
  source: '',
};

export default function PriceSync() {
  useDocumentTitle('Sync Real Prices');
  const navigate = useNavigate();

  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [market, setMarket] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    setError(null);
    setResult(null);
    try {
      const response = await priceService.syncPrices({ state, district, market });
      setResult(response?.data || EMPTY_RESULT);
      toast.success(response?.message || 'Price sync completed.');
    } catch (err) {
      setError(getErrorMessage(err));
      toast.error(getErrorMessage(err));
    } finally {
      setSyncing(false);
    }
  };

  const reset = () => {
    setState('');
    setDistrict('');
    setMarket('');
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sync Real Prices"
        subtitle="Pull genuine daily mandi prices from the government price feed (data.gov.in)."
        actions={
          <Button variant="outline" icon={ArrowLeft} onClick={() => navigate('/admin/prices')}>
            Back to Prices
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card p-6 sm:p-8">
            <div className="flex items-start gap-3 rounded-xl bg-sky-50 p-4 text-sm text-sky-800 dark:bg-sky-950 dark:text-sky-300">
              <Info size={18} className="mt-0.5 shrink-0" />
              <p>
                Records are matched to existing crops and markets. Anything that cannot be matched
                to a real crop/market is skipped and counted — never invented. Provider prices are
                per quintal, so only quintal-priced crops are imported.
              </p>
            </div>

            <div className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sync-state"
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    State <span className="text-xs font-normal text-slate-400">(optional)</span>
                  </label>
                  <select
                    id="sync-state"
                    value={state}
                    onChange={(event) => setState(event.target.value)}
                    className="input-base h-10 w-full"
                  >
                    <option value="">All states</option>
                    {INDIAN_STATES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="sync-district"
                    className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    District <span className="text-xs font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="sync-district"
                    type="text"
                    value={district}
                    onChange={(event) => setDistrict(event.target.value)}
                    placeholder="e.g. Pune"
                    className="input-base h-10 w-full"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sync-market"
                  className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Market <span className="text-xs font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="sync-market"
                  type="text"
                  value={market}
                  onChange={(event) => setMarket(event.target.value)}
                  placeholder="e.g. Pune Market Yard"
                  className="input-base h-10 w-full"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Leave all filters empty to sync a broad sample of the latest records.
              </p>
              <div className="flex gap-2">
                {result && (
                  <Button variant="outline" icon={RefreshCw} onClick={reset}>
                    Sync again
                  </Button>
                )}
                <Button icon={Database} loading={syncing} onClick={handleSync}>
                  {syncing ? 'Syncing...' : 'Sync now'}
                </Button>
              </div>
            </div>
          </div>

          {error && (
            <div className="card border-red-200 p-5 dark:border-red-900">
              <div className="flex items-start gap-3">
                <XCircle size={20} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
                <div>
                  <p className="text-sm font-semibold text-red-700 dark:text-red-300">
                    Sync failed
                  </p>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{error}</p>
                  {error.toLowerCase().includes('not configured') && (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Add <code className="font-mono text-[11px]">PRICE_API_KEY</code> (a free
                      data.gov.in key) to <code className="font-mono text-[11px]">server/.env</code>,
                      restart the server, then try again. Until then, use CSV import or manual entry.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {syncing && (
            <div className="card flex flex-col items-center gap-3 p-8 text-center">
              <Loader2 size={28} className="animate-spin text-primary-600 dark:text-primary-400" />
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Contacting the price source...
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  This can take a few seconds. Please keep this tab open.
                </p>
              </div>
            </div>
          )}

          {result ? (
            <div className="card p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Sync Summary
                </h3>
                {result.source && (
                  <span className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {result.source}
                  </span>
                )}
              </div>

              <div className="mt-5 space-y-3">
                <SummaryRow
                  icon={Database}
                  label="Records fetched"
                  value={result.fetched}
                  className="text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300"
                />
                <SummaryRow
                  icon={CheckCircle2}
                  label="Imported"
                  value={result.imported}
                  className="text-emerald-600 bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-400"
                />
                <SummaryRow
                  icon={SkipForward}
                  label="Skipped (no match)"
                  value={result.skippedUnmatched}
                  className="text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-400"
                />
                <SummaryRow
                  icon={CheckCircle2}
                  label="Skipped (duplicates)"
                  value={result.skippedDuplicate}
                  className="text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300"
                />
                <SummaryRow
                  icon={XCircle}
                  label="Skipped (invalid unit)"
                  value={result.skippedInvalid}
                  className="text-red-600 bg-red-50 dark:bg-red-950 dark:text-red-400"
                />
              </div>

              {result.imported > 0 && (
                <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400">
                  {result.imported} real price record(s) written to the database. No synthetic
                  figures are ever generated.
                </p>
              )}
            </div>
          ) : !syncing && !error ? (
            <div className="card flex flex-col items-center gap-3 p-8 text-center">
              <Database className="h-10 w-10 text-slate-300 dark:text-slate-600" />
              <div>
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No sync yet
                </p>
                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  Run a sync to pull real mandi prices into the database.
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ icon: Icon, label, value, className }) {
  return (
    <div className="flex items-center justify-between rounded-xl border border-slate-100 p-3.5 dark:border-slate-800">
      <span className="flex items-center gap-2.5">
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${className}`}>
          <Icon size={15} />
        </span>
        <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
      </span>
      <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
        {value ?? 0}
      </span>
    </div>
  );
}

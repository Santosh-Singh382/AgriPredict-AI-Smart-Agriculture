import { Loader2 } from 'lucide-react';

export default function ChartCard({ title, subtitle, children, loading = false, actions, empty = false }) {
  return (
    <div className="card flex flex-col p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        {actions}
      </div>

      {loading ? (
        <div className="flex h-64 flex-col items-center justify-center gap-2 text-slate-400 dark:text-slate-500">
          <Loader2 size={24} className="animate-spin" />
          <span className="text-xs">Loading chart data...</span>
        </div>
      ) : empty ? (
        <div className="flex h-64 flex-col items-center justify-center gap-1 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">No data available</p>
          <p className="max-w-xs text-xs text-slate-400 dark:text-slate-500">
            Add price records to see analytics here.
          </p>
        </div>
      ) : (
        <div className="min-h-[260px]">{children}</div>
      )}
    </div>
  );
}

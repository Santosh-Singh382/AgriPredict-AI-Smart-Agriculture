import { cn } from '../../utils/helpers.js';

const DEFAULT_COLOR = 'text-primary-600 bg-primary-50 dark:bg-primary-950 dark:text-primary-400';

export default function StatCard({ icon: Icon, label, value, color = DEFAULT_COLOR, hint }) {
  return (
    <div className="stat-card">
      <span
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          color
        )}
      >
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="font-display text-xl font-bold text-slate-900 dark:text-white">{value}</p>
        <p className="truncate text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        {hint && <p className="truncate text-[11px] text-slate-400 dark:text-slate-500">{hint}</p>}
      </div>
    </div>
  );
}

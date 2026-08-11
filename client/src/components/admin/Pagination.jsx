import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../utils/helpers.js';

export default function Pagination({
  page,
  pages,
  total,
  limit = 10,
  onChange,
  disabled = false,
  label = 'records',
  className,
}) {
  if (!total) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 text-xs text-slate-500 sm:flex-row dark:border-slate-800 dark:text-slate-400',
        className
      )}
    >
      <p>
        Showing{' '}
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          {from}-{to}
        </span>{' '}
        of <span className="font-semibold text-slate-700 dark:text-slate-200">{total}</span>{' '}
        {label}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(Math.max(page - 1, 1))}
          disabled={page <= 1 || disabled}
          aria-label="Previous page"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          {page} / {pages || 1}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(page + 1, pages || 1))}
          disabled={page >= pages || disabled}
          aria-label="Next page"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}

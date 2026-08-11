import { Link } from 'react-router-dom';
import { Sprout } from 'lucide-react';
import { APP_NAME } from '../../constants/index.js';
import { cn } from '../../utils/helpers.js';

export default function Logo({ to = '/', className, light = false }) {
  return (
    <Link
      to={to}
      className={cn('group inline-flex items-center gap-2.5', className)}
      aria-label={APP_NAME}
    >
      <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-secondary-600 shadow-lg shadow-primary-600/30 transition-transform duration-300 group-hover:scale-105">
        <Sprout className="h-6 w-6 text-white" strokeWidth={2.2} />
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            'font-display text-lg font-bold tracking-tight',
            light ? 'text-white' : 'text-slate-900 dark:text-white'
          )}
        >
          AgriPredict
          <span className="gradient-text"> AI</span>
        </span>
        <span
          className={cn(
            'text-[10px] font-medium uppercase tracking-widest',
            light ? 'text-white/70' : 'text-slate-400 dark:text-slate-500'
          )}
        >
          Smart Agriculture
        </span>
      </span>
    </Link>
  );
}

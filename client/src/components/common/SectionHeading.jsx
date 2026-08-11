import Reveal from './Reveal.jsx';
import { cn } from '../../utils/helpers.js';

export default function SectionHeading({
  badge,
  title,
  description,
  align = 'center',
  className,
}) {
  return (
    <Reveal
      className={cn(
        'mb-12 max-w-2xl',
        align === 'center' && 'mx-auto text-center',
        className
      )}
    >
      {badge && (
        <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary-50 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary-700 ring-1 ring-primary-600/20 dark:bg-primary-950 dark:text-primary-300">
          <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
          {badge}
        </span>
      )}
      <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
        {title}
      </h2>
      {description && (
        <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
          {description}
        </p>
      )}
    </Reveal>
  );
}

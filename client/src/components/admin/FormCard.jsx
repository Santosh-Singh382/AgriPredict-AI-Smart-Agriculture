import { cn } from '../../utils/helpers.js';

export default function FormCard({ title, description, children, className }) {
  return (
    <div className={cn('card space-y-6 p-6 sm:p-8', className)}>
      {(title || description) && (
        <div>
          {title && (
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {title}
            </h2>
          )}
          {description && (
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
          )}
        </div>
      )}
      {children}
    </div>
  );
}

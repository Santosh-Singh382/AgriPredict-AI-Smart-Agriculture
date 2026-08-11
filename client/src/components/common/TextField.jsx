import { forwardRef } from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '../../utils/helpers.js';

const TextField = forwardRef(function TextField(
  {
    label,
    error,
    icon: Icon,
    endAdornment,
    className,
    type = 'text',
    floating = true,
    id,
    ...props
  },
  ref
) {
  const inputId = id || `field-${label?.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className="w-full">
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={type}
          placeholder={floating ? ' ' : props.placeholder || 'Enter your input'}
          className={cn(
            'input-base peer',
            floating && 'pt-5',
            Icon && 'pl-11',
            endAdornment && 'pr-12',
            error && 'border-red-500 focus:border-red-500 focus:ring-red-500/30',
            className
          )}
          {...props}
        />

        {Icon && (
          <span
            className={cn(
              'pointer-events-none absolute left-4 text-slate-400 dark:text-slate-500',
              floating ? 'top-[26px] -translate-y-1/2' : 'top-1/2 -translate-y-1/2'
            )}
          >
            <Icon size={18} />
          </span>
        )}

        {label && (
          <label
            htmlFor={inputId}
            className={cn(
              'pointer-events-none absolute left-4 top-3.5 -translate-y-1/2 rounded px-1 text-xs text-slate-400 transition-all duration-200 dark:text-slate-500',
              'peer-placeholder-shown:top-1/2 peer-placeholder-shown:text-sm',
              'peer-focus:top-3.5 peer-focus:text-xs peer-focus:text-primary-600 dark:peer-focus:text-primary-400',
              Icon && 'left-11',
              error &&
                'text-red-500 peer-focus:text-red-500 dark:text-red-400 dark:peer-focus:text-red-400'
            )}
          >
            {label}
          </label>
        )}

        {endAdornment && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2">{endAdornment}</span>
        )}
      </div>

      {error && (
        <p className="field-error" role="alert">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
});

export default TextField;

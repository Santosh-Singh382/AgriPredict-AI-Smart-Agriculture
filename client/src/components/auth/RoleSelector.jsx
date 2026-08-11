import { motion } from 'framer-motion';
import { Sprout, ShoppingCart } from 'lucide-react';
import { cn } from '../../utils/helpers.js';

const OPTIONS = [
  {
    value: 'farmer',
    label: 'Farmer',
    description: 'Sell produce at the right time & price',
    icon: Sprout,
  },
  {
    value: 'buyer',
    label: 'Buyer',
    description: 'Source quality produce at fair prices',
    icon: ShoppingCart,
  },
];

export default function RoleSelector({ value, onChange, error }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        {OPTIONS.map(({ value: optionValue, label, description, icon: Icon }) => {
          const selected = value === optionValue;
          return (
            <motion.button
              key={optionValue}
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onChange(optionValue)}
              aria-pressed={selected}
              className={cn(
                'flex flex-col items-start gap-2 rounded-xl border-2 p-4 text-left transition-all duration-200',
                selected
                  ? 'border-primary-600 bg-primary-50 shadow-lg shadow-primary-600/10 dark:border-primary-500 dark:bg-primary-950'
                  : 'border-slate-200 bg-white hover:border-primary-400 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-primary-500'
              )}
            >
              <span
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-lg transition-colors',
                  selected
                    ? 'bg-primary-600 text-white'
                    : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                )}
              >
                <Icon size={18} />
              </span>
              <span>
                <span
                  className={cn(
                    'block text-sm font-semibold',
                    selected
                      ? 'text-primary-700 dark:text-primary-300'
                      : 'text-slate-800 dark:text-slate-200'
                  )}
                >
                  {label}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-slate-400">
                  {description}
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  );
}

import { getPasswordStrength } from '../../utils/passwordStrength.js';
import { cn } from '../../utils/helpers.js';

export default function PasswordStrength({ password }) {
  const { score, label, color } = getPasswordStrength(password);

  return (
    <div className="mt-2">
      <div className="flex items-center gap-1.5">
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-colors duration-300',
              index < score ? color : 'bg-slate-200 dark:bg-slate-700'
            )}
          />
        ))}
      </div>
      {password && (
        <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          Password strength: <span className={cn('font-semibold', color.replace('bg-', 'text-'))}>{label}</span>
        </p>
      )}
    </div>
  );
}

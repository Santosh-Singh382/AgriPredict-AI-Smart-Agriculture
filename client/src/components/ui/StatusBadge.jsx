import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '../../utils/helpers.js';

export default function StatusBadge({ verified, active }) {
  if (active === false) {
    return (
      <span className="badge bg-red-50 text-red-600 ring-1 ring-red-600/20 dark:bg-red-950 dark:text-red-400">
        <XCircle className="h-3 w-3" />
        Inactive
      </span>
    );
  }

  return (
    <span
      className={cn(
        'badge',
        verified
          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950 dark:text-emerald-400'
          : 'bg-amber-50 text-amber-700 ring-1 ring-amber-600/20 dark:bg-amber-950 dark:text-amber-400'
      )}
    >
      <CheckCircle2 className="h-3 w-3" />
      {verified ? 'Verified' : 'Unverified'}
    </span>
  );
}

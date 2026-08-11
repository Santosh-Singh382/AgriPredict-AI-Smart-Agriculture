import { CheckCircle2, XCircle } from 'lucide-react';

export default function ActiveBadge({ active }) {
  if (active) {
    return (
      <span className="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 dark:bg-emerald-950 dark:text-emerald-400">
        <CheckCircle2 className="h-3 w-3" />
        Active
      </span>
    );
  }
  return (
    <span className="badge bg-red-50 text-red-600 ring-1 ring-red-600/20 dark:bg-red-950 dark:text-red-400">
      <XCircle className="h-3 w-3" />
      Inactive
    </span>
  );
}

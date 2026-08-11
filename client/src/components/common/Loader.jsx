import { Loader2 } from 'lucide-react';

export default function Loader({ className }) {
  return (
    <span className={`inline-flex items-center justify-center ${className || ''}`}>
      <Loader2 className="h-5 w-5 animate-spin text-primary-600 dark:text-primary-400" />
    </span>
  );
}

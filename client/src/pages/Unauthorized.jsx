import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { motion } from 'framer-motion';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

export default function Unauthorized() {
  useDocumentTitle('Unauthorized');

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="card max-w-md p-10 text-center"
      >
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400">
          <ShieldX size={40} />
        </span>
        <p className="mt-6 text-6xl font-bold gradient-text">403</p>
        <h1 className="mt-2 font-display text-2xl font-bold text-slate-900 dark:text-white">
          Access denied
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          You don&apos;t have permission to view this page. If you believe this is a mistake,
          please contact support.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link to="/dashboard" className="btn-primary">
            Go to Dashboard
          </Link>
          <Link to="/" className="btn-outline">
            Back to Home
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

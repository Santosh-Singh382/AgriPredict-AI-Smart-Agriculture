import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, Power, X, Info } from 'lucide-react';
import Button from '../common/Button.jsx';

const TONE_CONFIG = {
  danger: {
    icon: Trash2,
    iconClass:
      'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400',
    confirmVariant: 'danger',
  },
  warning: {
    icon: Power,
    iconClass:
      'bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
    confirmVariant: 'secondary',
  },
  info: {
    icon: Info,
    iconClass:
      'bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400',
    confirmVariant: 'primary',
  },
};

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  tone = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  const config = TONE_CONFIG[tone] || TONE_CONFIG.info;
  const Icon = config.icon;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onClick={onCancel}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-card-lg dark:bg-slate-900"
          >
            <div className="flex items-start gap-4">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${config.iconClass}`}
              >
                <Icon size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
              </div>
              <button
                type="button"
                onClick={onCancel}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-300"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button variant="outline" onClick={onCancel} disabled={loading}>
                Cancel
              </Button>
              <Button
                variant={config.confirmVariant}
                onClick={onConfirm}
                loading={loading}
              >
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

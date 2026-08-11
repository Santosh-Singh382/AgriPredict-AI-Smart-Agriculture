import { Link } from 'react-router-dom';
import { QUICK_ACTIONS, ADMIN_QUICK_ACTIONS } from '../../constants/index.js';
import { useAuth } from '../../hooks/useAuth.js';
import { ROLES } from '../../constants/roles.js';

export default function QuickActions() {
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;
  const actions = isAdmin ? [...QUICK_ACTIONS, ...ADMIN_QUICK_ACTIONS] : QUICK_ACTIONS;

  return (
    <div className="card p-6">
      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
        Quick Actions
      </h2>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        Jump straight into the tools you use most.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {actions.map(({ title, description, icon: Icon, to }) => (
          <Link
            key={title}
            to={to}
            className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-card dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-700"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 transition-colors group-hover:bg-primary-600 group-hover:text-white dark:bg-primary-950 dark:text-primary-400">
              <Icon size={19} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{title}</p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

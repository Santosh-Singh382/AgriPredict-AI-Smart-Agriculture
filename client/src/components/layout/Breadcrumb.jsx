import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const CRUMB_LABELS = {
  dashboard: 'Dashboard',
  profile: 'My Profile',
  overview: 'Overview',
  edit: 'Edit Profile',
  farmer: 'Farm Details',
  buyer: 'Business Details',
  'change-password': 'Change Password',
  admin: 'Admin',
  users: 'Manage Users',
  analytics: 'Market Analytics',
  crops: 'Crops',
  markets: 'Markets',
  prices: 'Daily Prices',
  import: 'CSV Import',
  new: 'New',
};

export default function Breadcrumb() {
  const { pathname } = useLocation();
  const segments = pathname.split('/').filter(Boolean);

  if (segments.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
      <Link
        to="/dashboard"
        className="flex items-center gap-1.5 text-slate-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400"
      >
        <Home size={15} />
        Home
      </Link>
      {segments.map((segment, index) => {
        const isLast = index === segments.length - 1;
        const to = `/${segments.slice(0, index + 1).join('/')}`;
        const label = CRUMB_LABELS[segment] || segment.charAt(0).toUpperCase() + segment.slice(1);

        return (
          <span key={segment + index} className="flex items-center gap-1.5">
            <ChevronRight size={14} className="text-slate-400" />
            {isLast ? (
              <span className="font-semibold text-primary-600 dark:text-primary-400">{label}</span>
            ) : (
              <Link
                to={to}
                className="text-slate-500 transition-colors hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400"
              >
                {label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

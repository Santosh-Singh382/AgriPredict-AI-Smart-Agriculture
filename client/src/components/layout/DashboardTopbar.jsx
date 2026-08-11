import { useState } from 'react';
import { Menu, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import ThemeToggle from '../ui/ThemeToggle.jsx';
import SearchBox from '../ui/SearchBox.jsx';
import NotificationBell from '../ui/NotificationBell.jsx';
import ProfileDropdown from './ProfileDropdown.jsx';
import { useAuth } from '../../hooks/useAuth.js';

export default function DashboardTopbar({ onMenuClick }) {
  const { user } = useAuth();
  const [showSupport, setShowSupport] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-900/80 lg:h-20 lg:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open menu"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 lg:hidden dark:border-slate-700 dark:text-slate-300"
      >
        <Menu size={20} />
      </button>

      <div className="flex flex-1 items-center justify-between gap-3">
        <div className="hidden md:block md:flex-1 md:max-w-md">
          <SearchBox placeholder="Search markets, crops, mandis..." />
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setShowSupport((prev) => !prev)}
              className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-primary-600 lg:inline-flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              <ExternalLink size={16} />
              Support
            </button>
            {showSupport && (
              <div className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-card-lg dark:border-slate-700 dark:bg-slate-900">
                <a
                  href="/contact"
                  className="block rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Contact Support
                </a>
                <a
                  href="mailto:support@agripredict.ai"
                  className="block rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Email Us
                </a>
              </div>
            )}
          </div>

          <ThemeToggle />
          <NotificationBell />
          <ProfileDropdown />
        </div>
      </div>
    </header>
  );
}

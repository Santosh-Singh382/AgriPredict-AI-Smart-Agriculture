import { NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  BarChart3,
  Users,
  UserCog,
  Sprout,
  Store,
  Lock,
  Banknote,
  UploadCloud,
  LineChart,
  History,
  Sparkles,
  Brain,
  CloudSun,
  RefreshCw,
} from 'lucide-react';
import Logo from '../common/Logo.jsx';
import { cn } from '../../utils/helpers.js';
import { useSelector } from 'react-redux';
import { ROLES } from '../../constants/roles.js';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: BarChart3 },
  { label: 'Weather', to: '/weather', icon: CloudSun },
  { label: 'AI Predictions', to: '/predictions', icon: Sparkles },
  { label: 'My Profile', to: '/profile', icon: Users },
];

const ADMIN_MENU_ITEMS = [
  { label: 'Analytics', to: '/admin/analytics', icon: LineChart },
  { label: 'AI Model', to: '/admin/ml-model', icon: Brain },
  { label: 'Crops', to: '/admin/crops', icon: Sprout },
  { label: 'Markets', to: '/admin/markets', icon: Store },
  { label: 'Daily Prices', to: '/admin/prices', icon: Banknote },
  { label: 'Historical Prices', to: '/admin/prices/history', icon: History },
  { label: 'CSV Import', to: '/admin/prices/import', icon: UploadCloud },
  { label: 'Sync from API', to: '/admin/prices/sync', icon: RefreshCw },
  { label: 'Manage Users', to: '/admin/users', icon: UserCog },
];

export default function DashboardSidebar({ open, onClose }) {
  const { user } = useSelector((state) => state.auth);
  const isAdmin = user?.role === ROLES.ADMIN;
  const isFarmer = user?.role === ROLES.FARMER;
  const isBuyer = user?.role === ROLES.BUYER;

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-sm lg:hidden"
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 240 }}
            className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:static lg:z-auto lg:w-64 lg:translate-x-0 lg:transition-none"
          >
            <SidebarContent
              isAdmin={isAdmin}
              isFarmer={isFarmer}
              isBuyer={isBuyer}
              onNavigate={onClose}
              closeButton={<SidebarCloseButton onClose={onClose} />}
            />
          </motion.aside>
        )}
      </AnimatePresence>

      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:block">
        <SidebarContent isAdmin={isAdmin} isFarmer={isFarmer} isBuyer={isBuyer} />
      </aside>
    </>
  );
}

function SidebarCloseButton({ onClose }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Close sidebar"
      className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
    >
      <X size={18} />
    </button>
  );
}

function SidebarContent({ isAdmin, isFarmer, isBuyer, onNavigate, closeButton }) {
  const profileItems = [
    ...(isFarmer ? [{ label: 'Farm Details', to: '/profile/farmer', icon: Sprout }] : []),
    ...(isBuyer ? [{ label: 'Business Details', to: '/profile/buyer', icon: Store }] : []),
    { label: 'Change Password', to: '/profile/change-password', icon: Lock },
  ];

  const items = isAdmin ? [...NAV_ITEMS, ...profileItems] : [...NAV_ITEMS, ...profileItems];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800 lg:h-20">
        <Logo />
        {closeButton}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-4">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Main Menu
        </p>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/dashboard' || item.to === '/profile'}
            onClick={onNavigate}
            className={({ isActive }) => cn('sidebar-link', isActive && 'sidebar-link-active')}
          >
            <item.icon size={18} />
            {item.label}
          </NavLink>
        ))}

        {isAdmin && (
          <>
            <p className="mb-2 mt-6 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Market &amp; Mandi Management
            </p>
            {ADMIN_MENU_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) => cn('sidebar-link', isActive && 'sidebar-link-active')}
              >
                <item.icon size={18} />
                {item.label}
              </NavLink>
            ))}
          </>
        )}
      </nav>

      <div className="border-t border-slate-200 p-4 dark:border-slate-800">
        <div className="rounded-xl bg-gradient-to-br from-primary-600 to-secondary-600 p-4 text-white">
          <p className="text-sm font-semibold">Need help?</p>
          <p className="mt-1 text-xs text-white/80">
            Contact our agri-advisory team for personalised guidance.
          </p>
          <a
            href="/contact"
            className="mt-3 inline-flex items-center rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur transition-colors hover:bg-white/25"
          >
            Get Support
          </a>
        </div>
      </div>
    </div>
  );
}

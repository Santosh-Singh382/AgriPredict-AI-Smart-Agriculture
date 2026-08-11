import { useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { UserCircle2, PencilLine, Sprout, Store, Lock } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { getInitials, getAssetUrl, getRoleLabel, cn } from '../../utils/helpers.js';
import StatusBadge from '../../components/ui/StatusBadge.jsx';
import { ROLES } from '../../constants/roles.js';

export default function ProfileLayout() {
  useDocumentTitle('My Profile');
  const { user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isFarmer = user?.role === ROLES.FARMER;
  const isBuyer = user?.role === ROLES.BUYER;

  useEffect(() => {
    if (pathname !== '/profile') return;
    if (isFarmer) navigate('/profile/farmer', { replace: true });
    else if (isBuyer) navigate('/profile/buyer', { replace: true });
    else navigate('/profile/overview', { replace: true });
  }, [isFarmer, isBuyer, pathname, navigate]);

  const avatarUrl = user?.profileImage ? getAssetUrl(user.profileImage) : '';

  const baseTabs = [
    { label: 'Overview', to: '/profile/overview', icon: UserCircle2 },
    { label: 'Edit Profile', to: '/profile/edit', icon: PencilLine },
    ...(isFarmer ? [{ label: 'Farm Details', to: '/profile/farmer', icon: Sprout }] : []),
    ...(isBuyer ? [{ label: 'Business Details', to: '/profile/buyer', icon: Store }] : []),
    { label: 'Change Password', to: '/profile/change-password', icon: Lock },
  ];

  return (
    <div className="space-y-6">
      <div className="card flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={user?.fullName}
              className="h-14 w-14 rounded-2xl object-cover ring-2 ring-primary-500/30"
            />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-secondary-600 font-display text-lg font-bold text-white">
              {getInitials(user?.fullName)}
            </span>
          )}
          <div>
            <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {user?.fullName}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StatusBadge verified={user?.isVerified} active={user?.isActive} />
              <span className="badge bg-primary-50 text-primary-700 ring-1 ring-primary-600/20 dark:bg-primary-950 dark:text-primary-300">
                {getRoleLabel(user?.role)}
              </span>
            </div>
          </div>
        </div>
        <p className="hidden text-sm text-slate-500 sm:block dark:text-slate-400">{user?.email}</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {baseTabs.map(({ label, to, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-primary-600 text-white shadow-md shadow-primary-600/25'
                  : 'bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              )
            }
          >
            <Icon size={16} />
            {label}
          </NavLink>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Outlet />
      </motion.div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, CalendarClock, Store } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { getGreeting, getInitials, getAssetUrl } from '../../utils/helpers.js';
import { dashboardService } from '../../services/dashboardService.js';

function formatCurrency(value) {
  if (value === null || value === undefined) return '-';
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export default function WelcomeCard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [latest, setLatest] = useState(null);
  const avatarUrl = user ? getAssetUrl(user.profileImage) : '';

  useEffect(() => {
    let mounted = true;
    dashboardService
      .getDashboard()
      .then((response) => {
        if (!mounted) return;
        setStats(response?.data?.stats || null);
        setLatest(response?.data?.latestPrediction || null);
      })
      .catch(() => {
        if (!mounted) return;
        setStats(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const statChips = [
    {
      icon: TrendingUp,
      label: 'Predictions',
      value: stats?.totalPredictions ?? null,
      suffix: '',
    },
    {
      icon: CalendarClock,
      label: 'Forecasts this month',
      value: stats?.forecastsThisMonth ?? null,
      suffix: '',
    },
    {
      icon: Store,
      label: 'Markets tracked',
      value: stats?.totalMarkets ?? null,
      suffix: '',
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary-700 via-primary-600 to-secondary-600 p-6 text-white shadow-card-lg sm:p-8"
    >
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-secondary-400/20 blur-2xl" />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={user?.fullName}
              className="h-16 w-16 rounded-2xl object-cover ring-4 ring-white/20"
            />
          ) : (
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 font-display text-2xl font-bold text-white ring-4 ring-white/20 backdrop-blur">
              {getInitials(user?.fullName)}
            </span>
          )}
          <div>
            <p className="text-sm font-medium text-primary-100">{getGreeting()} 👋</p>
            <h1 className="mt-0.5 font-display text-xl font-bold sm:text-2xl">
              {user?.fullName}
            </h1>
            <p className="mt-1 text-sm text-primary-100">
              Welcome to your AgriPredict AI dashboard
            </p>
          </div>
        </div>

        {latest?.predictedPrice != null && (
          <div className="rounded-2xl bg-white/10 px-5 py-3 backdrop-blur">
            <p className="font-display text-xl font-bold">{formatCurrency(latest.predictedPrice)}</p>
            <p className="text-xs text-primary-100">
              Latest {latest.cropName || 'crop'} prediction{latest.marketName ? ` at ${latest.marketName}` : ''}
            </p>
          </div>
        )}
      </div>

      <div className="relative mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {statChips.map(({ icon: Icon, label, value, suffix }) => (
          <div key={label} className="rounded-xl bg-white/10 px-4 py-3 backdrop-blur">
            <div className="flex items-center gap-2">
              <Icon size={14} className="text-primary-100" />
              <p className="truncate text-xs text-primary-100">{label}</p>
            </div>
            <p className="mt-1 font-display text-lg font-bold">
              {value === null ? '—' : `${value}${suffix}`}
            </p>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

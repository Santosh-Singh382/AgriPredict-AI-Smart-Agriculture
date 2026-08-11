import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, PlayCircle } from 'lucide-react';
import { TAGLINE } from '../../constants/index.js';
import { dashboardService } from '../../services/dashboardService.js';
import HeroIllustration from './HeroIllustration.jsx';

function toCompactNumber(value) {
  if (value === null || value === undefined) return '—';
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M+`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K+`;
  return value;
}

export default function Hero() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let mounted = true;
    dashboardService
      .getPublicStats()
      .then((response) => {
        if (mounted) setStats(response?.data || null);
      })
      .catch(() => {
        if (mounted) setStats(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const heroStats = [
    { value: stats ? toCompactNumber(stats.totalCrops) : '—', label: 'Crops Tracked' },
    { value: stats ? toCompactNumber(stats.totalMarkets) : '—', label: 'Mandis Tracked' },
    { value: stats ? toCompactNumber(stats.totalPrices) : '—', label: 'Price Records' },
    { value: stats ? toCompactNumber(stats.statesCovered) : '—', label: 'States Covered' },
  ];
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-32 -top-32 h-96 w-96 animate-blob rounded-full bg-primary-200/50 blur-3xl dark:bg-primary-900/30" />
        <div className="absolute right-0 top-1/4 h-80 w-80 animate-blob rounded-full bg-secondary-200/50 blur-3xl animation-delay-2000 dark:bg-secondary-900/30" />
        <div className="absolute bottom-0 left-1/3 h-72 w-72 animate-blob rounded-full bg-amber-100/60 blur-3xl animation-delay-4000 dark:bg-amber-900/20" />
      </div>

      <div className="container-app grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
        <div>
          <motion.span
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 rounded-full bg-primary-50 px-4 py-1.5 text-xs font-semibold text-primary-700 ring-1 ring-primary-600/20 dark:bg-primary-950 dark:text-primary-300"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary-500" />
            </span>
            AI-Powered Market Intelligence
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="mt-6 font-display text-4xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl"
          >
            Know the right price.
            <br />
            <span className="gradient-text">Sell at the right time.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2 }}
            className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400 sm:text-lg"
          >
            {TAGLINE}. Turn market data into confident farming decisions with accurate,
            localised price forecasts and advisory support.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.3 }}
            className="mt-8 flex flex-col gap-3 sm:flex-row"
          >
            <Link to="/register" className="btn-primary px-7 py-3 text-base">
              Get Started Free
              <ArrowRight size={18} />
            </Link>
            <Link to="/features" className="btn-outline px-7 py-3 text-base">
              <PlayCircle size={18} />
              See How It Works
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.4 }}
            className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-4"
          >
            {heroStats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white/70 p-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/70"
              >
                <p className="font-display text-2xl font-bold text-primary-600 dark:text-primary-400">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  {stat.label}
                </p>
              </div>
            ))}
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.25 }}
          className="relative"
        >
          <div className="absolute inset-0 -z-10 translate-y-6 scale-95 rounded-[2.5rem] bg-gradient-to-br from-primary-600/20 to-secondary-500/20 blur-2xl" />
          <HeroIllustration />
        </motion.div>
      </div>
    </section>
  );
}

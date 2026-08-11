import { Outlet, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { TrendingUp, Sprout, BarChart3, CloudSun, ShieldCheck } from 'lucide-react';
import Logo from '../common/Logo.jsx';
import ThemeToggle from '../ui/ThemeToggle.jsx';

const highlights = [
  { icon: TrendingUp, text: 'AI price forecasts for 30-90 days' },
  { icon: Sprout, text: 'Personalised crop recommendations' },
  { icon: BarChart3, text: 'Live mandi rates & market trends' },
  { icon: CloudSun, text: 'Hyper-local weather advisories' },
];

const floaters = [
  { icon: Sprout, className: 'left-[8%] top-[18%]', delay: 0 },
  { icon: TrendingUp, className: 'right-[10%] top-[30%]', delay: 1.2 },
  { icon: BarChart3, className: 'left-[14%] bottom-[22%]', delay: 0.6 },
  { icon: ShieldCheck, className: 'right-[14%] bottom-[30%]', delay: 1.8 },
];

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-between">
            <Logo />
            <ThemeToggle />
          </div>
          <Outlet />
        </div>
      </div>

      <div className="relative hidden w-[44%] overflow-hidden bg-gradient-to-br from-primary-700 via-primary-600 to-secondary-600 lg:block">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-secondary-400/20 blur-3xl" />

        {floaters.map(({ icon: Icon, className, delay }) => (
          <motion.div
            key={className}
            className={`absolute ${className} flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-white backdrop-blur-md`}
            animate={{ y: [0, -14, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay }}
          >
            <Icon size={26} />
          </motion.div>
        ))}

        <div className="relative flex h-full flex-col justify-between p-12">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-white backdrop-blur">
              <CloudSun size={14} />
              Smart Agriculture
            </span>
            <h1 className="mt-6 font-display text-4xl font-bold leading-tight text-white">
              Grow smarter.
              <br />
              Sell better.
              <br />
              <span className="text-primary-100">Farm confidently.</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-primary-50/90">
              Join thousands of farmers and buyers making data-driven decisions with AI-powered
              market intelligence.
            </p>
          </motion.div>

          <motion.ul
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="space-y-4"
          >
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm font-medium text-white">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
                  <Icon size={18} />
                </span>
                {text}
              </li>
            ))}
          </motion.ul>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="rounded-2xl bg-white/10 p-5 backdrop-blur-md"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-primary-100">Average income increase for farmers</p>
                <p className="mt-1 font-display text-3xl font-bold text-white">+28%</p>
              </div>
              <Link
                to="/features"
                className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-primary-700 transition-transform hover:scale-105"
              >
                Explore Features
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

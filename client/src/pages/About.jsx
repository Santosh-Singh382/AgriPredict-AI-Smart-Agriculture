import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Target, Eye, HeartHandshake, Award } from 'lucide-react';
import SectionHeading from '../components/common/SectionHeading.jsx';
import Reveal from '../components/common/Reveal.jsx';
import CTA from '../components/home/CTA.jsx';
import { dashboardService } from '../services/dashboardService.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const values = [
  {
    icon: Target,
    title: 'Our Mission',
    description:
      'To democratise advanced market intelligence and make every farmer and agri-business a confident, data-driven decision maker.',
  },
  {
    icon: Eye,
    title: 'Our Vision',
    description:
      'A future where no harvest is wasted to uninformed selling — where AI bridges the gap between farms and fair markets.',
  },
  {
    icon: HeartHandshake,
    title: 'Our Values',
    description:
      'We put farmers first, embrace transparency, and build technology that works on basic devices and in local languages.',
  },
];

const timeline = [
  { year: 'Phase 1', event: 'Secure platform foundation — farmer & buyer accounts, roles and a dashboard built with modern, responsive design.' },
  { year: 'Phase 2', event: 'Rich profiles and role management for farmers, buyers and administrators.' },
  { year: 'Phase 3', event: 'Crop, market and daily price management with real data entry and CSV import.' },
  { year: 'Phase 4', event: 'Machine learning price prediction engine trained and evaluated on genuine historical market data.' },
  { year: 'Phase 5', event: 'Real-time weather integration with live forecasts, alerts and weather-aware price analysis.' },
];

export default function About() {
  useDocumentTitle('About');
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

  const aboutStats = [
    { value: stats?.totalCrops ?? '—', label: 'Crops tracked' },
    { value: stats?.totalMarkets ?? '—', label: 'Mandis tracked' },
    { value: stats?.totalPrices ?? '—', label: 'Price records' },
    { value: stats?.statesCovered ?? '—', label: 'States covered' },
  ];

  return (
    <>
      <section className="relative overflow-hidden py-20">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -left-24 top-0 h-80 w-80 animate-blob rounded-full bg-primary-200/40 blur-3xl dark:bg-primary-900/30" />
          <div className="absolute -right-24 bottom-0 h-80 w-80 animate-blob rounded-full bg-secondary-200/40 blur-3xl animation-delay-2000 dark:bg-secondary-900/30" />
        </div>

        <div className="container-app">
          <SectionHeading
            badge="About Us"
            title="Building the future of Indian agriculture"
            description="AgriPredict AI combines machine learning, market data and local knowledge to give every farmer an unfair advantage."
          />

          <div className="grid gap-6 md:grid-cols-3">
            {values.map(({ icon: Icon, title, description }, index) => (
              <Reveal key={title} delay={index * 0.1}>
                <div className="h-full rounded-2xl border border-slate-200 bg-white p-7 shadow-card transition-transform duration-300 hover:-translate-y-1 dark:border-slate-800 dark:bg-slate-900">
                  <span className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-secondary-600 text-white shadow-lg shadow-primary-600/25">
                    <Icon size={24} />
                  </span>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {description}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="mt-16 grid grid-cols-2 gap-6 lg:grid-cols-4"
          >
            {aboutStats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-slate-200 bg-white p-6 text-center dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="font-display text-3xl font-bold gradient-text">{stat.value}</p>
                <p className="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="bg-white py-20 dark:bg-slate-900">
        <div className="container-app">
          <SectionHeading
            badge="Our Journey"
            title="Milestones that shaped us"
            description="The phases that took AgriPredict AI from a foundation to weather-aware intelligence."
          />
          <div className="mx-auto max-w-3xl">
            <div className="relative border-l-2 border-primary-200 pl-8 dark:border-primary-900">
              {timeline.map((item, index) => (
                <Reveal key={item.year} delay={index * 0.1}>
                  <div className="relative pb-10 last:pb-0">
                    <span className="absolute -left-[41px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-primary-500 bg-white dark:bg-slate-900">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
                    </span>
                    <p className="inline-flex items-center gap-2 rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                      <Award size={13} />
                      {item.year}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.event}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CTA />
    </>
  );
}

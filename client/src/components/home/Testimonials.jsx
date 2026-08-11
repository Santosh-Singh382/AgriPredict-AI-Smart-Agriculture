import { useEffect, useState } from 'react';
import { Database, CloudSun, BrainCircuit, ShieldCheck } from 'lucide-react';
import SectionHeading from '../common/SectionHeading.jsx';
import Reveal from '../common/Reveal.jsx';
import { dashboardService } from '../../services/dashboardService.js';

const DATA_SOURCES = [
  {
    icon: Database,
    title: 'Real mandi prices',
    description:
      'Price records are pulled from the Indian government mandi price feeds (data.gov.in) or entered directly by market administrators — no synthetic figures.',
  },
  {
    icon: CloudSun,
    title: 'Live weather data',
    description:
      'Current conditions, 16-day forecasts and historical weather come from a real weather API (Open-Meteo), cached and served per market location.',
  },
  {
    icon: BrainCircuit,
    title: 'Honest AI forecasts',
    description:
      'Prediction models are trained and evaluated only on genuine historical records. When a forecast is unreliable, the app says so instead of guessing.',
  },
  {
    icon: ShieldCheck,
    title: 'Live platform numbers',
    description:
      'Every count shown on this page is read from the live database at the moment you visit — never hardcoded marketing figures.',
  },
];

export default function Testimonials() {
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

  const trustStats = [
    { label: 'Crops in the catalogue', value: stats?.totalCrops ?? '—' },
    { label: 'Mandis tracked', value: stats?.totalMarkets ?? '—' },
    { label: 'Real price records', value: stats?.totalPrices ?? '—' },
    { label: 'States covered', value: stats?.statesCovered ?? '—' },
  ];

  return (
    <section className="bg-white py-20 dark:bg-slate-900">
      <div className="container-app">
        <SectionHeading
          badge="Built on real data"
          title="Real data, real decisions"
          description="AgriPredict AI never invents numbers. Every price, forecast and weather insight is backed by a genuine data source."
        />

        <div className="grid gap-6 md:grid-cols-2">
          {DATA_SOURCES.map(({ icon: Icon, title, description }, index) => (
            <Reveal key={title} delay={index * 0.1}>
              <div className="flex h-full items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-card-lg dark:border-slate-800 dark:bg-slate-900">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
                  <Icon size={22} />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{description}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {trustStats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white/70 p-5 text-center dark:border-slate-800 dark:bg-slate-900/70"
            >
              <p className="font-display text-2xl font-bold text-primary-600 dark:text-primary-400">{stat.value}</p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

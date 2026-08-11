import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { FEATURES } from '../constants/index.js';
import SectionHeading from '../components/common/SectionHeading.jsx';
import Reveal from '../components/common/Reveal.jsx';
import CTA from '../components/home/CTA.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';

const included = [
  'Unlimited price predictions',
  'Village & mandi level insights',
  'Weather alerts and advisories',
  'Free community support',
  'Multi-language interface (coming soon)',
  'Mobile-first experience',
];

export default function Features() {
  useDocumentTitle('Features');

  return (
    <>
      <section className="py-20">
        <div className="container-app">
          <SectionHeading
            badge="Features"
            title="Powerful tools for every season"
            description="Explore the complete suite of smart agriculture capabilities built into AgriPredict AI."
          />

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }, index) => (
              <Reveal key={title} delay={(index % 3) * 0.08}>
                <div className="group h-full rounded-2xl border border-slate-200 bg-white p-7 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary-300 hover:shadow-card-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-700">
                  <span className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-secondary-600 text-white shadow-lg shadow-primary-600/25 transition-transform duration-300 group-hover:scale-110">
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
        </div>
      </section>

      <section className="bg-white py-20 dark:bg-slate-900">
        <div className="container-app grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <span className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary-50 px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary-700 ring-1 ring-primary-600/20 dark:bg-primary-950 dark:text-primary-300">
              All Included
            </span>
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Everything you need, nothing you don&apos;t
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Phase 1 delivers a complete, production-ready foundation. Advanced crop analytics and
              prediction engines arrive in Phase 2 — but the platform is architected to grow with you.
            </p>
          </Reveal>

          <Reveal delay={0.15}>
            <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-card-lg dark:border-slate-800 dark:bg-slate-900">
              <ul className="space-y-4">
                {included.map((item) => (
                  <li key={item} className="flex items-center gap-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" />
                    {item}
                  </li>
                ))}
              </ul>
              <Link to="/register" className="btn-primary mt-8 w-full py-3">
                Start Free — No Credit Card
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <CTA />
    </>
  );
}

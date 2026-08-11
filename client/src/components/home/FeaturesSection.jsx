import { Link } from 'react-router-dom';
import { FEATURES } from '../../constants/index.js';
import SectionHeading from '../common/SectionHeading.jsx';
import Reveal from '../common/Reveal.jsx';
import { ArrowUpRight } from 'lucide-react';

export default function FeaturesSection() {
  return (
    <section className="py-20">
      <div className="container-app">
        <SectionHeading
          badge="Features"
          title="Everything you need to farm smarter"
          description="Powerful, easy-to-use tools built for the modern farmer and agri-business."
        />

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, description }, index) => (
            <Reveal key={title} delay={(index % 3) * 0.08}>
              <Link
                to="/features"
                className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:border-primary-300 hover:shadow-card-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-700"
              >
                <span className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-secondary-600 text-white shadow-lg shadow-primary-600/25 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                  <Icon size={24} />
                </span>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary-600 opacity-0 transition-opacity duration-300 group-hover:opacity-100 dark:text-primary-400">
                  Learn more
                  <ArrowUpRight size={16} />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

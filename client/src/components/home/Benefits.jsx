import { CheckCircle2 } from 'lucide-react';
import { BENEFITS } from '../../constants/index.js';
import SectionHeading from '../common/SectionHeading.jsx';
import Reveal from '../common/Reveal.jsx';

export default function Benefits() {
  return (
    <section className="py-20">
      <div className="container-app grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <SectionHeading
            align="left"
            badge="Benefits"
            title="Real outcomes for real farmers"
            description="AgriPredict AI is built around measurable results that improve the livelihoods of the farming community."
            className="mb-0"
          />
          <div className="mt-8 space-y-4">
            {BENEFITS.map(({ title, description }, index) => (
              <Reveal key={title} delay={index * 0.05}>
                <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{description}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </Reveal>

        <Reveal delay={0.15}>
          <div className="relative">
            <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-primary-700 via-primary-600 to-secondary-600 p-1 shadow-card-lg">
              <div className="rounded-[1.4rem] bg-white p-8 dark:bg-slate-900">
                <div className="grid grid-cols-2 gap-6">
                  <div className="rounded-2xl bg-primary-50 p-6 text-center dark:bg-primary-950">
                    <p className="font-display text-3xl font-bold text-primary-700 dark:text-primary-300">28%</p>
                    <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Average income increase
                    </p>
                  </div>
                  <div className="rounded-2xl bg-secondary-50 p-6 text-center dark:bg-secondary-950">
                    <p className="font-display text-3xl font-bold text-secondary-700 dark:text-secondary-300">40%</p>
                    <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Less distress selling
                    </p>
                  </div>
                  <div className="rounded-2xl bg-amber-50 p-6 text-center dark:bg-amber-950">
                    <p className="font-display text-3xl font-bold text-amber-600 dark:text-amber-300">30%</p>
                    <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Savings on logistics
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-6 text-center dark:bg-slate-800/60">
                    <p className="font-display text-3xl font-bold text-slate-800 dark:text-white">24/7</p>
                    <p className="mt-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      Advisory support
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

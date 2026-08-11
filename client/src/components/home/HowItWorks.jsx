import { HOW_IT_WORKS } from '../../constants/index.js';
import SectionHeading from '../common/SectionHeading.jsx';
import Reveal from '../common/Reveal.jsx';

export default function HowItWorks() {
  return (
    <section className="bg-white py-20 dark:bg-slate-900">
      <div className="container-app">
        <SectionHeading
          badge="How It Works"
          title="From farm data to smart decisions in 4 steps"
          description="Getting started takes minutes. No technical knowledge required."
        />

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map(({ step, title, description }, index) => (
            <Reveal key={step} delay={index * 0.1}>
              <div className="relative">
                <div className="mb-6 flex items-center gap-4">
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-600 to-secondary-600 font-display text-lg font-bold text-white shadow-lg shadow-primary-600/25">
                    {step}
                  </span>
                  {index < HOW_IT_WORKS.length - 1 && (
                    <span className="hidden h-px flex-1 bg-gradient-to-r from-primary-400 to-transparent lg:block" />
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

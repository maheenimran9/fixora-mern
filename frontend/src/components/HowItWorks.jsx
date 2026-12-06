import React from 'react';
import { Calendar, UserCheck, Sparkles, ArrowRight } from 'lucide-react';

export const HowItWorks = ({ onOpenBooking }) => {
  const steps = [
    {
      number: '01',
      title: 'Pick Your Job & Time',
      description:
        'Tell us what needs fixing or cleaning and choose a 2-hour window that actually fits your day.',
      icon: Calendar,
      note: 'Clear starting price'
    },
    {
      number: '02',
      title: 'Meet Your Checked Pro',
      description:
        'We send an ID-verified local specialist who already handles jobs like yours every week.',
      icon: UserCheck,
      note: '4.9 average rating'
    },
    {
      number: '03',
      title: 'Sorted & Backed for 30 Days',
      description:
        'They show up with the right tools, clean up before leaving, and stand behind the fix for 30 days.',
      icon: Sparkles,
      note: '30-day rework promise'
    }
  ];

  return (
    <section
      id="how-it-works"
      className="py-16 sm:py-20 bg-white border-b border-stone-200/70"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 sm:mb-12">
          <div className="max-w-xl">
            <div className="text-xs font-semibold tracking-wide text-emerald-800 mb-2">
              How It Works
            </div>
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-stone-900 tracking-tight">
              Three Simple Steps — Zero Phone Tag
            </h2>
            <p className="mt-2.5 text-stone-600 text-sm sm:text-base leading-relaxed">
              Reserve your slot in under 60 seconds before today&apos;s evening schedule fills up.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenBooking()}
            className="primary-action inline-flex items-center justify-center gap-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold px-5 py-3 rounded-xl text-sm whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
          >
            <span>Claim Same-Day Slot</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div
                key={idx}
                className="surface-card rounded-2xl p-6 sm:p-7 bg-[#faf9f6] border border-stone-200/90 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-11 h-11 rounded-xl bg-white border border-stone-200/90 text-emerald-800 flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="text-2xl font-extrabold text-stone-300 tabular-nums">
                      {step.number}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-stone-900 mb-2 tracking-tight">
                    {step.title}
                  </h3>
                  <p className="text-sm text-stone-600 leading-relaxed">
                    {step.description}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-stone-200/80 text-xs font-semibold text-emerald-800">
                  {step.note}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
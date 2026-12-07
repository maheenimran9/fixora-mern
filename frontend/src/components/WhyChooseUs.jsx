import React from 'react';
import { ShieldCheck, Clock, BadgeDollarSign, Award, Star } from 'lucide-react';
import { TRUSTED_PROS } from '../data/mockData';

export const WhyChooseUs = () => {
  const perks = [
    {
      icon: ShieldCheck,
      title: 'ID & Background Checked',
      description:
        'We check government IDs, local references, and trade experience in person before anyone steps into your home.'
    },
    {
      icon: BadgeDollarSign,
      title: 'No Surprise Doorstep Bills',
      description:
        'See clear starting rates up front and agree on the full price before any wrench turns.'
    },
    {
      icon: Clock,
      title: 'Fast 60-Minute Arrival',
      description:
        'Because our pros work in your neighborhood, you do not wait around all afternoon wondering when they will show.'
    },
    {
      icon: Award,
      title: '30-Day Rework Promise',
      description:
        'If the same leak drips again or something was missed on the checklist, we send a pro back free of labor cost.'
    }
  ];

  return (
    <section
      id="why-choose-us"
      className="py-16 sm:py-20 bg-[#faf9f6] border-b border-stone-200/70"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <div className="text-xs font-semibold tracking-wide text-emerald-800 mb-2">
            Why Families Stay With Us
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-stone-900 tracking-tight">
            Built Around Trust, On-Time Arrival &amp; Honest Work
          </h2>
          <p className="mt-2.5 text-stone-600 text-sm sm:text-base leading-relaxed">
            Letting someone into your home takes trust. We keep our standards strict so you never have to double-check a repair twice.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mb-10">
          {perks.map((perk, index) => {
            const Icon = perk.icon;
            return (
              <div
                key={index}
                className="surface-card bg-white rounded-2xl p-6 border border-stone-200/90"
              >
                <div className="w-10 h-10 rounded-xl bg-stone-100 text-emerald-800 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-stone-900 mb-2 tracking-tight">
                  {perk.title}
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  {perk.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* Certified Pro Network Showcase */}
        <div className="bg-white rounded-2xl p-6 sm:p-8 border border-stone-200/90">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-6 border-b border-stone-200/70">
            <div>
              <div className="text-xs font-semibold tracking-wide text-emerald-800 mb-1">
                Neighborhood Specialists
              </div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight">
                Real Pros Your Neighbors Already Trust
              </h3>
            </div>
            <div className="text-sm text-stone-600 tabular-nums">
              Over <strong className="text-stone-900 font-bold">1,200+</strong> active verified pros working across local districts
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {TRUSTED_PROS.map((pro) => (
              <div
                key={pro.id}
                className="flex items-center gap-3.5 p-4 rounded-xl bg-[#faf9f6] border border-stone-200/80"
              >
                <div
                  aria-hidden="true"
                  className="w-11 h-11 rounded-xl bg-stone-900 text-white text-xs font-bold flex items-center justify-center shrink-0"
                >
                  {pro.initials}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-stone-900 truncate">
                    {pro.name}
                  </div>
                  <div className="text-xs text-stone-500 truncate">
                    {pro.specialty} · {pro.areasServed}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 mt-1 tabular-nums">
                    <span className="inline-flex items-center gap-0.5 text-stone-900">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" aria-hidden="true" />
                      {pro.rating}
                    </span>
                    <span className="text-stone-300" aria-hidden="true">·</span>
                    <span className="text-stone-500 font-medium">{pro.yearsExperience} yrs exp</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
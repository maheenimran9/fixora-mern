import React from 'react';
import { ArrowRight, ShieldCheck, Clock, Sparkles } from 'lucide-react';
import { HeroSection } from '../../components/HeroSection';
import { ServiceCategories } from '../../components/ServiceCategories';
import { ConversionBanner } from '../../components/ConversionBanner';

export const HomePage = ({ onOpenBooking, onNavigate }) => {
  return (
    <div>
      <HeroSection onOpenBooking={onOpenBooking} onNavigate={onNavigate} />

      <ServiceCategories
        onOpenBooking={onOpenBooking}
        selectedCategoryFilter="all"
        showFilterBar={false}
      />

      {/* Multi-Page Directory Navigation Highlights */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-[#faf9f6] border border-stone-200/90 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-white border border-stone-200 text-emerald-800 flex items-center justify-center mb-4">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-stone-900 mb-2">
                  How We Pick Our Pros
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed mb-5">
                  Who walks through your front door matters. See how we ID-check every technician, tutor, and visiting doctor before their first job.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/about')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-900 hover:text-emerald-800 cursor-pointer"
              >
                <span>See How We Vet Pros</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 rounded-2xl bg-[#faf9f6] border border-stone-200/90 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-white border border-stone-200 text-emerald-800 flex items-center justify-center mb-4">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-stone-900 mb-2">
                  Real Homeowner Stories
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed mb-5">
                  Read honest reviews from families and landlords who booked us recently — plus straight answers on pricing and arrival times.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/reviews')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-900 hover:text-emerald-800 cursor-pointer"
              >
                <span>Read Honest Reviews</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 rounded-2xl bg-[#faf9f6] border border-stone-200/90 flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-xl bg-white border border-stone-200 text-emerald-800 flex items-center justify-center mb-4">
                  <Clock className="w-5 h-5" aria-hidden="true" />
                </div>
                <h3 className="text-lg font-bold text-stone-900 mb-2">
                  Need Something Specific?
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed mb-5">
                  Planning a full-house clean, weekly math tutor, or multi-unit repairs? Message a real coordinator and get straight answers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/contact')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-900 hover:text-emerald-800 cursor-pointer"
              >
                <span>Talk to Us</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <ConversionBanner onOpenBooking={onOpenBooking} onNavigate={onNavigate} />
    </div>
  );
};

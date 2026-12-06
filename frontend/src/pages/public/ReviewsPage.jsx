import React from 'react';
import { TestimonialsSection } from '../../components/TestimonialsSection';
import { ConversionBanner } from '../../components/ConversionBanner';

export const ReviewsPage = ({ onOpenBooking, onNavigate }) => {
  return (
    <div className="pt-16 sm:pt-20">
      <div className="bg-white border-b border-stone-200/80 py-10 sm:py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-xs text-stone-500 mb-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="hover:text-stone-900 cursor-pointer"
            >
              Home
            </button>
            <span aria-hidden="true">/</span>
            <span className="text-stone-900 font-medium">Reviews &amp; FAQ</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
            Honest Homeowner Stories &amp; Quick Answers
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-stone-600 max-w-2xl leading-relaxed">
            See what families across your neighborhood had to say after their visits — plus straight answers on pricing, arrival times, and guarantees.
          </p>
        </div>
      </div>

      <TestimonialsSection />
      <ConversionBanner onOpenBooking={onOpenBooking} onNavigate={onNavigate} />
    </div>
  );
};

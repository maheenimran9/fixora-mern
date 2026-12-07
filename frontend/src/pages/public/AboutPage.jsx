import React from 'react';
import { WhyChooseUs } from '../../components/WhyChooseUs';
import { HowItWorks } from '../../components/HowItWorks';
import { ConversionBanner } from '../../components/ConversionBanner';

export const AboutPage = ({ onOpenBooking, onNavigate }) => {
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
            <span className="text-stone-900 font-medium">Why Sahulat</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
            How We Vet Every Pro &amp; Back Every Visit
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-stone-600 max-w-2xl leading-relaxed">
            You shouldn&apos;t have to gamble on who comes to your door. Here&apos;s how we check every technician, tutor, and visiting doctor before you book.
          </p>
        </div>
      </div>

      <WhyChooseUs />
      <HowItWorks onOpenBooking={onOpenBooking} />
      <ConversionBanner onOpenBooking={onOpenBooking} onNavigate={onNavigate} />
    </div>
  );
};

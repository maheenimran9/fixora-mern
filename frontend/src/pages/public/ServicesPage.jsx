import React from 'react';
import { ServiceCategories } from '../../components/ServiceCategories';
import { ConversionBanner } from '../../components/ConversionBanner';

export const ServicesPage = ({
  onOpenBooking,
  selectedCategoryFilter,
  onSelectCategory,
  onNavigate
}) => {
  return (
    <div className="pt-16 sm:pt-20">
      <div className="bg-[#faf9f6] border-b border-stone-200/80 py-10 sm:py-12">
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
            <span className="text-stone-900 font-medium">Services</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
            Pick a Service &amp; Lock Your Time Window
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-stone-600 max-w-2xl leading-relaxed">
            From urgent AC fixes and leaky pipes to deep home cleans, patient tutors, and visiting doctors — book checked local pros without phone tag.
          </p>
        </div>
      </div>

      <ServiceCategories
        onOpenBooking={onOpenBooking}
        selectedCategoryFilter={selectedCategoryFilter}
        onSelectCategory={onSelectCategory}
      />

      <ConversionBanner onOpenBooking={onOpenBooking} onNavigate={onNavigate} />
    </div>
  );
};

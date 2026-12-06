import React from 'react';
import { ContactSection } from '../../components/ContactSection';

export const ContactPage = ({ onNavigate }) => {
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
            <span className="text-stone-900 font-medium">Contact</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
            Talk Directly With Our Care Team
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-stone-600 max-w-2xl leading-relaxed">
            Got a big cleanup, multiple flats to maintain, or questions before booking? Drop us a note and get a straight reply.
          </p>
        </div>
      </div>

      <ContactSection />
    </div>
  );
};

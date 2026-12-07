import React from 'react';
import { ArrowLeft } from 'lucide-react';

export const AuthLayout = ({
  heading,
  subheading,
  maxWidth = 'max-w-md',
  onNavigate,
  children
}) => {
  return (
    <section className="min-h-screen bg-[#faf9f6] pt-24 pb-16 sm:pt-28 sm:pb-20">
      <div className={`${maxWidth} mx-auto px-4 sm:px-6`}>
        <div className="mb-5">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('/')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-stone-600 hover:text-stone-950 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/95 shadow-xs p-6 sm:p-8">
          {heading && (
            <div className="mb-6 pb-4 border-b border-stone-200/80">
              <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 tracking-tight leading-snug">
                {heading}
              </h1>
              {subheading && (
                <p className="text-xs sm:text-sm text-stone-500 mt-1">
                  {subheading}
                </p>
              )}
            </div>
          )}

          {children}
        </div>
      </div>
    </section>
  );
};

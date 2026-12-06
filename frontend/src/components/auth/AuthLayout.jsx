import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export const AuthLayout = ({
  sectionLabel = 'Sahulat Marketplace',
  heading,
  subheading,
  maxWidthClass = 'max-w-lg',
  onNavigate,
  children
}) => {
  return (
    <section className="min-h-screen bg-[#faf9f6] pt-24 pb-16 px-4 sm:px-6 lg:px-8 flex flex-col justify-center">
      <div className={`${maxWidthClass} w-full mx-auto`}>
        <div className="flex items-center justify-between gap-4 mb-5">
          <button
            type="button"
            onClick={() => onNavigate && onNavigate('/')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-stone-600 hover:text-stone-950 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Sahulat Home</span>
          </button>

          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-800">
            {sectionLabel}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/95 shadow-xs overflow-hidden">
          {/* Subtle brand accent strip */}
          <div className="h-1.5 w-full bg-emerald-800" />

          <div className="p-6 sm:p-9">
            <div className="flex items-center gap-2.5 mb-5">
              <span className="w-8 h-8 rounded-lg bg-stone-900 flex items-center justify-center text-white shrink-0">
                <svg className="w-4 h-4 fill-current text-white" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3L2 12h3v8h6v-6h2v6h6v-8h3L12 3zm0 2.84L18 11.2V18h-2v-6H8v6H6v-6.8l6-5.36z" />
                </svg>
              </span>
              <div>
                <div className="text-sm font-extrabold tracking-tight text-stone-900 leading-none">
                  Sahulat
                </div>
                <div className="text-[11px] font-medium text-stone-500 mt-0.5">
                  Trusted Neighborhood Services
                </div>
              </div>
            </div>

            {heading && (
              <div className="mb-6">
                <h1 className="text-2xl sm:text-[26px] font-extrabold text-stone-900 tracking-tight leading-snug">
                  {heading}
                </h1>
                {subheading && (
                  <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
                    {subheading}
                  </p>
                )}
              </div>
            )}

            {children}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-[11px] font-medium text-stone-500 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>
            Verified Pakistani professionals across Lahore, Karachi &amp; Islamabad
          </span>
        </div>
      </div>
    </section>
  );
};

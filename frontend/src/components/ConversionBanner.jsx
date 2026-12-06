import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useAuth, getDashboardPathForRole } from '../context/AuthContext';

export const ConversionBanner = ({ onOpenBooking, onNavigate }) => {
  const { user, isAuthenticated } = useAuth();

  return (
    <section
      id="fomo-cta-section"
      className="py-14 sm:py-18 bg-[#faf9f6] border-t border-stone-200/70"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-stone-900 text-stone-100 rounded-2xl p-7 sm:p-10 lg:p-12 border border-stone-800">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Column: Pain-Point Hook + FOMO Metrics */}
            <div className="lg:col-span-7">
              <div className="text-xs font-semibold tracking-wide text-emerald-400 mb-3 tabular-nums">
                Evening rush is starting · 7 same-day slots left before 6:00 PM
              </div>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-[1.15] mb-4 max-w-2xl">
                Sort Out That Repair Today Before Weekend Rates Kick In
              </h2>

              <p className="text-sm sm:text-base text-stone-300 leading-relaxed max-w-xl mb-7">
                A small drip or weak AC rarely waits politely — it usually turns into a bigger headache and a heavier bill by Monday. Book a checked local pro today, agree on the exact price before work starts, and pay $0 booking fee on your first visit.
              </p>

              <div className="grid grid-cols-3 gap-4 sm:gap-6 pt-5 border-t border-stone-800 tabular-nums">
                <div>
                  <div className="text-lg sm:text-2xl font-extrabold text-white">7 Slots</div>
                  <div className="text-xs text-stone-400 mt-0.5">Left before 6:00 PM</div>
                </div>
                <div>
                  <div className="text-lg sm:text-2xl font-extrabold text-white">60 Min</div>
                  <div className="text-xs text-stone-400 mt-0.5">Typical arrival window</div>
                </div>
                <div>
                  <div className="text-lg sm:text-2xl font-extrabold text-white">30 Days</div>
                  <div className="text-xs text-stone-400 mt-0.5">Free rework if it slips</div>
                </div>
              </div>
            </div>

            {/* Right Column: Focused Single-Primary-CTA Action Panel */}
            <div className="lg:col-span-5">
              <div className="bg-stone-800/75 border border-stone-700/80 rounded-xl p-6 sm:p-7">
                <div className="text-base font-bold text-white tracking-tight">
                  Lock In Today&apos;s Visit
                </div>
                <p className="text-xs text-stone-300 mt-1 mb-5 leading-relaxed">
                  No card charged upfront · You confirm the final quote before any tool comes out.
                </p>

                <button
                  type="button"
                  id="btn-fomo-primary-cta"
                  onClick={() => onOpenBooking && onOpenBooking()}
                  className="primary-action w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm py-3.5 px-5 rounded-xl whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
                >
                  <span>Claim Same-Day Slot</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>

                <div className="mt-5 pt-4 border-t border-stone-700/70 space-y-2.5 text-xs">
                  {isAuthenticated && user ? (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate &&
                        onNavigate(getDashboardPathForRole(user.role, user.approvalStatus))
                      }
                      className="w-full flex items-center justify-between text-stone-200 hover:text-white font-semibold cursor-pointer text-left"
                    >
                      <span className="truncate">
                        Signed in as {user.name} · Open {user.role} Portal
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 ml-2" aria-hidden="true" />
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        id="btn-fomo-customer-signup"
                        onClick={() => onNavigate && onNavigate('/signup/customer')}
                        className="w-full flex items-center justify-between text-stone-200 hover:text-white font-semibold cursor-pointer text-left"
                      >
                        <span>New homeowner? Book free with first-visit priority</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0 ml-2" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        id="btn-fomo-provider-signup"
                        onClick={() => onNavigate && onNavigate('/signup/provider')}
                        className="w-full flex items-center justify-between text-stone-400 hover:text-emerald-300 font-medium cursor-pointer text-left"
                      >
                        <span>Skilled technician or tutor? Weekly spots close Friday</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0 ml-2" aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

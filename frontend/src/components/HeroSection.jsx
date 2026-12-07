import React, { useState, useRef, useEffect } from 'react';
import { Search, Star, ArrowRight, Wrench } from 'lucide-react';
import { CUSTOMER_MONOGRAMS, SERVICES_LIST, POPULAR_SEARCH_TAGS } from '../data/mockData';
import { useAuth, getDashboardPathForRole } from '../context/AuthContext';
import heroProsImg from '../assets/images/home_service_pros_1788078447453.jpg';

export const HeroSection = ({ onOpenBooking, onNavigate }) => {
  const { user, isAuthenticated } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const searchContainerRef = useRef(null);

  const filteredServices =
    searchQuery.trim() === ''
      ? SERVICES_LIST.slice(0, 4)
      : SERVICES_LIST.filter(
          (s) =>
            s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            s.categoryLabel.toLowerCase().includes(searchQuery.toLowerCase()) ||
            s.description.toLowerCase().includes(searchQuery.toLowerCase())
        );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target)) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (filteredServices.length > 0) {
      onOpenBooking(filteredServices[0].id);
    } else {
      onOpenBooking();
    }
    setIsSearchFocused(false);
  };

  return (
    <section
      id="hero"
      className="relative bg-[#faf9f6] pt-24 pb-14 sm:pt-28 sm:pb-18 lg:pt-32 lg:pb-20 border-b border-stone-200/70"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Column: Hook, Value Proposition, Service Search & Primary CTA */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="text-xs font-semibold tracking-wide text-emerald-800 mb-3 tabular-nums">
              Same-day arrival in 60 min · Only 7 slots left before 6:00 PM · 30-day rework promise
            </div>

            <h1
              id="hero-title"
              className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-stone-900 tracking-tight leading-[1.12] mb-4 max-w-xl"
            >
              AC Not Cooling or Pipe Leaking? Get a Trusted Pro Today
            </h1>

            <p
              id="hero-subtitle"
              className="text-sm sm:text-base text-stone-600 max-w-lg leading-relaxed mb-6"
            >
              Skip random callbacks and awkward doorstep haggling. See an honest starting price, pick your time window, and let a checked neighborhood pro sort it out today.
            </p>

            {/* Interactive Service Search & Autocomplete */}
            <div ref={searchContainerRef} className="relative max-w-lg w-full mb-5 z-30">
              <form
                onSubmit={handleSearchSubmit}
                id="hero-search-form"
                className={`bg-white rounded-xl p-1.5 pl-4 flex items-center gap-2 border transition-colors ${
                  isSearchFocused
                    ? 'border-stone-900 ring-2 ring-stone-900/10'
                    : 'border-stone-300/90 hover:border-stone-400 shadow-xs'
                }`}
              >
                <Search className="w-4 h-4 text-stone-400 shrink-0" aria-hidden="true" />
                <input
                  id="hero-service-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setIsSearchFocused(true)}
                  placeholder="What needs fixing? (e.g. AC, leak, cleaning)..."
                  aria-label="Search for a home service"
                  className="w-full text-stone-900 text-sm font-medium placeholder:text-stone-400 placeholder:font-normal bg-transparent focus:outline-hidden min-w-0"
                />
                <button
                  type="submit"
                  id="btn-hero-search-submit"
                  className="primary-action bg-stone-900 hover:bg-stone-800 text-white px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Find Pro
                </button>
              </form>

              {isSearchFocused && (
                <div
                  id="search-autocomplete-dropdown"
                  className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-lg border border-stone-200 p-2 z-50"
                >
                  <div className="text-[11px] font-semibold text-stone-400 px-3 py-1.5">
                    {searchQuery ? `Matching Services (${filteredServices.length})` : 'Most Requested Today'}
                  </div>

                  {filteredServices.length > 0 ? (
                    <div className="space-y-1 max-h-64 overflow-y-auto">
                      {filteredServices.map((service) => (
                        <button
                          type="button"
                          key={service.id}
                          id={`search-result-${service.id}`}
                          onClick={() => {
                            setIsSearchFocused(false);
                            onOpenBooking(service.id);
                          }}
                          className="w-full flex items-center justify-between p-2.5 rounded-lg hover:bg-stone-50 transition-colors cursor-pointer text-left group"
                        >
                          <div className="min-w-0 pr-3">
                            <div className="text-sm font-semibold text-stone-900 group-hover:text-emerald-800 transition-colors truncate">
                              {service.title}
                            </div>
                            <div className="text-xs text-stone-500 tabular-nums">
                              Starts at Rs. {Number(service.price || 0).toLocaleString()} · {service.duration}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 text-xs font-semibold text-stone-700 group-hover:text-stone-950 shrink-0 whitespace-nowrap">
                            <span>Check Slot</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="py-5 px-3 text-center text-xs text-stone-500">
                      <p>No exact match for “{searchQuery}”.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSearchFocused(false);
                          onOpenBooking();
                        }}
                        className="mt-2 text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
                      >
                        Describe your job for an estimate →
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Functional Quick-Search Triggers */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-xs text-stone-500 font-medium">Popular today:</span>
                {POPULAR_SEARCH_TAGS.slice(0, 4).map((tag, i) => (
                  <button
                    key={i}
                    type="button"
                    id={`quick-search-tag-${i}`}
                    onClick={() => {
                      setSearchQuery(tag);
                      setIsSearchFocused(true);
                    }}
                    className="bg-white hover:bg-stone-100 text-stone-700 border border-stone-200/90 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Focused Primary CTA & FOMO Urgency Row */}
            <div className="flex flex-wrap items-center gap-4 mb-5">
              <button
                type="button"
                id="btn-hero-primary-cta"
                onClick={() => onOpenBooking && onOpenBooking()}
                className="primary-action inline-flex items-center gap-2 bg-emerald-800 hover:bg-emerald-900 text-white px-6 py-3 rounded-xl text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              >
                <span>Grab a Same-Day Slot</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {isAuthenticated && user ? (
                <button
                  type="button"
                  onClick={() =>
                    onNavigate &&
                    onNavigate(getDashboardPathForRole(user.role, user.approvalStatus))
                  }
                  className="text-sm font-semibold text-stone-800 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
                >
                  Open {user.role} Portal →
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm">
                  <button
                    type="button"
                    id="btn-hero-customer-signup"
                    onClick={() => onNavigate && onNavigate('/signup/customer')}
                    className="font-semibold text-stone-800 hover:text-emerald-800 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                  >
                    Create Free Account
                  </button>
                  <span className="text-stone-300" aria-hidden="true">·</span>
                  <button
                    type="button"
                    id="btn-hero-provider-signup"
                    onClick={() => onNavigate && onNavigate('/signup/provider')}
                    className="font-medium text-stone-600 hover:text-stone-900 cursor-pointer whitespace-nowrap"
                  >
                    Join as Verified Pro →
                  </button>
                </div>
              )}
            </div>

            {/* Verified Rating Proof & FOMO Cut-off Row */}
            <div id="customer-rating-badge" className="flex items-center gap-3.5 pt-1">
              <div className="flex -space-x-2" aria-hidden="true">
                {CUSTOMER_MONOGRAMS.map((initials, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-stone-200 text-stone-800 text-[11px] font-bold ring-2 ring-[#faf9f6]"
                  >
                    {initials}
                  </span>
                ))}
              </div>
              <div className="text-xs sm:text-sm text-stone-700 flex flex-wrap items-center gap-1.5 tabular-nums">
                <span className="inline-flex items-center gap-1 font-bold text-stone-900">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                  4.9 / 5
                </span>
                <span className="text-stone-400" aria-hidden="true">·</span>
                <span className="text-stone-600">2,400+ completed home visits · Rs. 0 booking fee on visit #1</span>
              </div>
            </div>
          </div>

          {/* Right Column: Clean Hero Media Frame */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-2xl bg-white p-2.5 border border-stone-200/90 shadow-sm flex flex-col justify-between">
              <div className="relative w-full aspect-4/3 sm:aspect-square lg:aspect-auto lg:flex-1 min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden bg-stone-100">
                {!heroImgFailed ? (
                  <img
                    src={heroProsImg}
                    alt="Checked Sahulat home technicians ready for today's neighborhood visits"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-stone-100 to-stone-200 flex flex-col items-center justify-center p-6 text-center">
                    <Wrench className="w-10 h-10 text-stone-500 mb-3" />
                    <div className="text-sm font-bold text-stone-800">Sahulat Neighborhood Pros</div>
                    <div className="text-xs text-stone-500 mt-1">ID-checked cleaning &amp; repair specialists</div>
                  </div>
                )}
              </div>

              <div className="px-2 pt-3 pb-1 flex items-center justify-between gap-4 text-xs text-stone-600 tabular-nums">
                <span className="font-semibold text-stone-900 truncate">
                  ID-Checked Local Pros
                </span>
                <span className="text-stone-500 whitespace-nowrap shrink-0">
                  On Time · 30-Day Rework Promise
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
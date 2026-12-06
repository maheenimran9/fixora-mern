import React, { useState, useEffect } from 'react';
import {
  ArrowUpRight,
  Sparkles,
  Wrench,
  Zap,
  Fan,
  Tv,
  Paintbrush,
  GraduationCap,
  Stethoscope
} from 'lucide-react';
import { SERVICES_LIST, CATEGORY_FILTERS } from '../data/mockData';
import { bookingService } from '../services/bookingService';

const ICON_MAP = {
  Sparkles,
  Wrench,
  Zap,
  Fan,
  Tv,
  Paintbrush,
  GraduationCap,
  Stethoscope
};

export const ServiceCategories = ({
  onOpenBooking,
  selectedCategoryFilter = 'all',
  onSelectCategory,
  showFilterBar = true
}) => {
  const [failedImages, setFailedImages] = useState({});
  const [liveServices, setLiveServices] = useState(SERVICES_LIST);

  useEffect(() => {
    let active = true;
    bookingService
      .listServices()
      .then((rows) => {
        if (!active || !Array.isArray(rows) || rows.length === 0) return;
        const mapped = rows.map((srv) => {
          const fallback = SERVICES_LIST.find(
            (m) =>
              m.id === srv.slug ||
              m.title.toLowerCase() === String(srv.title || '').toLowerCase()
          );
          return {
            ...fallback,
            ...srv,
            id: srv.id,
            slug: srv.slug || fallback?.id || srv.id,
            category: fallback?.category || srv.category,
            imageUrl: srv.imageUrl || fallback?.imageUrl || '',
            iconName: fallback?.iconName || 'Wrench'
          };
        });
        setLiveServices(mapped);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const bySlugOrFallback = (slug, idx) =>
    liveServices.find((s) => s.slug === slug || s.id === slug) ||
    liveServices[idx] ||
    SERVICES_LIST[idx];

  const homeCleaning = bySlugOrFallback('home-cleaning', 0);
  const plumbing = bySlugOrFallback('plumbing', 1);
  const electrical = bySlugOrFallback('electrical', 2);
  const acRepair = bySlugOrFallback('ac-repair', 3);
  const applianceRepair = bySlugOrFallback('appliance-repair', 4);
  const painting = bySlugOrFallback('painting', 5);
  const homeTutor = bySlugOrFallback('home-tutor', 6);
  const doctorAppointment = bySlugOrFallback('doctor-appointment', 7);

  const filteredList =
    selectedCategoryFilter === 'all'
      ? liveServices
      : liveServices.filter(
          (s) =>
            s.category === selectedCategoryFilter ||
            String(s.category || '')
              .toLowerCase()
              .includes(String(selectedCategoryFilter).toLowerCase())
        );

  const renderCard = (service, customClasses, isTall = false) => {
    const FallbackIcon = ICON_MAP[service.iconName] || Wrench;
    const hasFailed = failedImages[service.id];

    return (
      <div
        key={service.id}
        id={`service-card-${service.id}`}
        role="button"
        tabIndex={0}
        onClick={() => onOpenBooking(service.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenBooking(service.id);
          }
        }}
        className={`surface-card group relative rounded-2xl overflow-hidden cursor-pointer transition-all duration-300 hover:shadow-xl hover:shadow-black/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900 ${customClasses}`}
      >
        {service.imageUrl && !hasFailed ? (
          <img
            src={service.imageUrl}
            alt={service.title}
            referrerPolicy="no-referrer"
            onError={() => setFailedImages((prev) => ({ ...prev, [service.id]: true }))}
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-stone-800 to-stone-900 flex items-center justify-center">
            <FallbackIcon className="w-12 h-12 text-stone-600" aria-hidden="true" />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/15 group-hover:from-black/95 group-hover:via-black/50 transition-colors duration-300" />

        <div className="relative z-10 h-full p-4.5 sm:p-5 flex flex-col justify-between">
          <div>
            {service.badge && (
              <span className="text-[11px] font-semibold tracking-wide text-emerald-300">
                {service.badge}
              </span>
            )}
          </div>

          <div className="mt-auto pt-3">
            <h3
              className={`${
                isTall ? 'text-lg sm:text-2xl' : 'text-base sm:text-lg'
              } font-bold text-white tracking-tight leading-snug group-hover:text-white transition-colors`}
            >
              {service.title}
            </h3>
            <p className="text-white/80 text-[11px] sm:text-xs mt-1 line-clamp-2 leading-relaxed font-normal max-w-lg">
              {service.description}
            </p>
            <div className="flex items-center justify-between mt-3 pt-1">
              <span className="text-white/75 text-[11px] font-medium tabular-nums">
                {service.professionalsCount
                  ? `${service.professionalsCount} pros nearby`
                  : `${service.reviewsCount} reviews`}
              </span>
              <div className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-md border border-white/25 text-white flex items-center justify-center group-hover:bg-white group-hover:text-stone-900 group-hover:scale-105 transition-all duration-200 shadow-sm shrink-0">
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section
      id="services-section"
      className="py-14 sm:py-16 bg-[#f5f4f0] border-y border-stone-200/80 relative"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <div className="text-xs font-semibold tracking-wide text-emerald-800 mb-2">
            Everyday Home Care
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-stone-900 tracking-tight">
            One Place for Every Home Fix, Tutor &amp; Checkup
          </h2>
          <p className="mt-2 text-stone-600 text-sm sm:text-base">
            Pick what you need below and grab an available time window — no middlemen, no guesswork.
          </p>

          {showFilterBar && onSelectCategory && (
            <div
              role="tablist"
              aria-label="Filter home services by category"
              className="mt-6 inline-flex flex-wrap justify-center items-center gap-1.5 bg-white p-1.5 rounded-xl border border-stone-200/90"
            >
              {CATEGORY_FILTERS.map((cat) => {
                const isActive = selectedCategoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-stone-900 text-white'
                        : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Service Cards: Exact Bento Grid when 'all', Focused Grid when Filtered */}
        {selectedCategoryFilter === 'all' ? (
          <div className="space-y-4 sm:space-y-4.5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 sm:gap-4.5">
              <div className="md:col-span-6 flex">
                {renderCard(homeCleaning, 'w-full min-h-[260px] sm:min-h-[320px] md:min-h-[360px]', true)}
              </div>
              <div className="md:col-span-6 flex flex-col gap-3.5 sm:gap-4.5 justify-between">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4.5">
                  {renderCard(plumbing, 'min-h-[150px] sm:min-h-[170px]')}
                  {renderCard(electrical, 'min-h-[150px] sm:min-h-[170px]')}
                </div>
                <div>{renderCard(acRepair, 'min-h-[150px] sm:min-h-[170px]')}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3.5 sm:gap-4.5">
              <div className="md:col-span-6">
                {renderCard(applianceRepair, 'min-h-[160px] sm:min-h-[180px]')}
              </div>
              <div className="md:col-span-6">
                {renderCard(painting, 'min-h-[160px] sm:min-h-[180px]')}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3.5 sm:gap-4.5">
              <div className="md:col-span-6">
                {renderCard(homeTutor, 'min-h-[160px] sm:min-h-[180px]')}
              </div>
              <div className="md:col-span-6">
                {renderCard(doctorAppointment, 'min-h-[160px] sm:min-h-[180px]')}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4.5">
            {filteredList.map((service) =>
              renderCard(service, 'w-full min-h-[220px] sm:min-h-[240px]', true)
            )}
          </div>
        )}

        {/* Custom Project Callout Banner */}
        <div className="mt-10 bg-stone-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4 border border-stone-800">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-base sm:text-lg font-bold">
              Need a custom fix, weekly tutor, or same-day family checkup?
            </h3>
            <p className="text-stone-300 text-xs sm:text-sm max-w-xl">
              Lock in today&apos;s window before evening slots run out — message our team for a straight price first.
            </p>
          </div>
          <button
            id="btn-custom-quote"
            type="button"
            onClick={() => onOpenBooking()}
            className="primary-action bg-white text-stone-900 hover:bg-stone-100 font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm whitespace-nowrap shrink-0 cursor-pointer"
          >
            Grab Today&apos;s Estimate
          </button>
        </div>
      </div>
    </section>
  );
};
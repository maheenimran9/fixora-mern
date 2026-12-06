import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  CheckCircle2,
  ArrowRight,
  ChevronLeft,
  AlertCircle,
  ShieldCheck,
  Briefcase
} from 'lucide-react';
import { SERVICES_LIST } from '../data/mockData';
import { useAuth } from '../hooks/useAuth';
import { bookingService } from '../services/bookingService';

export const BookingModal = ({ isOpen, onClose, initialServiceId, onNavigate }) => {
  const { user, isAuthenticated } = useAuth();
  const [step, setStep] = useState(1);
  const [catalogServices, setCatalogServices] = useState(SERVICES_LIST);
  const [selectedServiceId, setSelectedServiceId] = useState(
    initialServiceId || SERVICES_LIST[0].id
  );
  const [selectedDate, setSelectedDate] = useState(
    new Date(Date.now() + 86400000).toISOString().split('T')[0]
  );
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('10:00 AM - 12:00 PM');
  const [visitType, setVisitType] = useState('single');

  const [providers, setProviders] = useState([]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(false);
  const [selectedProviderId, setSelectedProviderId] = useState('');

  const [address, setAddress] = useState('');
  const [instructions, setInstructions] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdBooking, setCreatedBooking] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    bookingService
      .listServices()
      .then((liveServices) => {
        if (!active || !Array.isArray(liveServices)) return;
        const merged = liveServices.map((srv) => {
          const visualMatch = SERVICES_LIST.find(
            (m) =>
              m.id === srv.slug ||
              m.title.toLowerCase() === String(srv.title || '').toLowerCase()
          );
          return {
            ...srv,
            categoryLabel: srv.category || visualMatch?.categoryLabel || srv.title,
            imageUrl: srv.imageUrl || visualMatch?.imageUrl || ''
          };
        });
        setCatalogServices(merged);
        setSelectedServiceId((prev) => {
          if (
            initialServiceId &&
            merged.some((s) => s.id === initialServiceId || s.slug === initialServiceId)
          ) {
            const match = merged.find(
              (s) => s.id === initialServiceId || s.slug === initialServiceId
            );
            return match.id;
          }
          if (merged.some((s) => s.id === prev || s.slug === prev)) {
            const match = merged.find((s) => s.id === prev || s.slug === prev);
            return match.id;
          }
          return merged[0]?.id || '';
        });
      })
      .catch(() => {
        if (active) setCatalogServices(SERVICES_LIST);
      });
    return () => {
      active = false;
    };
  }, [isOpen, initialServiceId]);

  useEffect(() => {
    if (initialServiceId) {
      const match = catalogServices.find(
        (s) => s.id === initialServiceId || s.slug === initialServiceId
      );
      setSelectedServiceId(match ? match.id : initialServiceId);
    }
  }, [initialServiceId, catalogServices]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const currentService =
    catalogServices.find((s) => s.id === selectedServiceId || s.slug === selectedServiceId) ||
    catalogServices[0] ||
    SERVICES_LIST[0];

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoadingProviders(true);
    setError('');

    bookingService
      .listVerifiedProviders({ category: currentService?.category || '' })
      .then(async (matched) => {
        if (!active) return;
        let list = matched;
        if (list.length === 0) {
          list = await bookingService.listVerifiedProviders();
        }
        if (!active) return;
        setProviders(list);
        setSelectedProviderId((prev) =>
          list.some((p) => p.id === prev) ? prev : list[0]?.id || ''
        );
      })
      .catch(() => {
        if (active) setProviders([]);
      })
      .finally(() => {
        if (active) setIsLoadingProviders(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, currentService?.category]);

  if (!isOpen) return null;

  const selectedProvider = providers.find((p) => p.id === selectedProviderId) || null;

  const timeSlots = [
    '08:00 AM - 10:00 AM',
    '10:00 AM - 12:00 PM',
    '01:00 PM - 03:00 PM',
    '03:00 PM - 05:00 PM',
    '05:00 PM - 07:00 PM'
  ];

  const visitLabels = {
    single: 'Single Visit',
    biweekly: 'Every 2 Weeks',
    monthly: 'Monthly Upkeep'
  };

  const handleStep1Next = (e) => {
    e.preventDefault();
    setError('');
    if (!selectedProviderId) {
      setError('Please choose a verified service provider before continuing.');
      return;
    }
    setStep(2);
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setError('');

    if (!isAuthenticated || !user) {
      setError('Please log in with a Customer account to submit a booking.');
      return;
    }
    if (user.role !== 'Customer') {
      setError('Only Customer accounts can create service bookings.');
      return;
    }
    if (address.trim().length < 5) {
      setError('Please enter a complete street address for the provider visit.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await bookingService.createBooking({
        providerId: selectedProviderId,
        serviceId: currentService.id,
        serviceCategory: currentService.categoryLabel || currentService.title,
        serviceTitle: currentService.title,
        visitType,
        description: instructions.trim(),
        address: address.trim(),
        scheduledDate: selectedDate,
        scheduledTime: selectedTimeSlot,
        estimatedPrice: currentService.price
      });
      setCreatedBooking(res.booking);
      setStep(3);
    } catch (err) {
      setError(err.message || 'Unable to create booking. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetAndClose = () => {
    setStep(1);
    setCreatedBooking(null);
    setError('');
    onClose();
  };

  return (
    <div
      id="booking-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleResetAndClose();
      }}
    >
      <div
        id="booking-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="bg-white rounded-2xl max-w-xl w-full max-h-[calc(100vh-2rem)] flex flex-col shadow-xl border border-stone-200 overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200/80 shrink-0 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                aria-label="Back to step 1"
                className="p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h3
                id="booking-modal-title"
                className="text-base sm:text-lg font-bold text-stone-900 leading-tight truncate"
              >
                {step === 3 ? 'Booking Confirmed' : 'Book a Sahulat Service'}
              </h3>
              <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
                {step === 1 && 'Step 1 of 2 · Service, schedule & verified provider'}
                {step === 2 && 'Step 2 of 2 · Service address & instructions'}
                {step === 3 && createdBooking && `Tracking ID ${createdBooking.trackingId}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <form onSubmit={handleStep1Next} className="space-y-4">
              <div>
                <label
                  htmlFor="modal-service-select"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Select Service
                </label>
                <select
                  id="modal-service-select"
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900 tabular-nums"
                >
                  {catalogServices.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.title} ({srv.duration}) · PKR {Number(srv.price || 0).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Verified Provider Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="block text-xs font-semibold text-stone-700">
                    Choose a Verified Provider <span className="text-rose-600">*</span>
                  </span>
                  <span className="text-[11px] font-medium text-emerald-800 inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Admin-approved only</span>
                  </span>
                </div>

                {isLoadingProviders ? (
                  <div className="p-4 rounded-xl border border-stone-200 text-xs text-stone-500">
                    Loading verified service providers...
                  </div>
                ) : providers.length === 0 ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    No approved providers are currently registered in the marketplace yet. Ask an Admin to approve a Service Provider account first.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {providers.map((provider) => {
                      const active = selectedProviderId === provider.id;
                      return (
                        <button
                          key={provider.id}
                          type="button"
                          id={`select-provider-${provider.id}`}
                          onClick={() => setSelectedProviderId(provider.id)}
                          className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'border-stone-900 bg-stone-900 text-white'
                              : 'border-stone-200 bg-[#faf9f6] hover:border-stone-400 text-stone-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold truncate">
                              {provider.businessName || provider.name}
                            </span>
                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                active ? 'text-emerald-300' : 'text-emerald-800'
                              }`}
                            >
                              Verified
                            </span>
                          </div>
                          <div
                            className={`text-[11px] mt-0.5 flex items-center gap-2 ${
                              active ? 'text-stone-300' : 'text-stone-500'
                            }`}
                          >
                            <Briefcase className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {provider.serviceCategory} • {provider.area}, {provider.city}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="block text-xs font-semibold text-stone-700 mb-1.5">
                  Visit Cadence
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'single', label: 'Single Visit' },
                    { id: 'biweekly', label: 'Every 2 Weeks' },
                    { id: 'monthly', label: 'Monthly' }
                  ].map((item) => {
                    const active = visitType === item.id;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => setVisitType(item.id)}
                        className={`p-2.5 rounded-xl border text-center text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="modal-date-input"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    Preferred Date
                  </label>
                  <input
                    id="modal-date-input"
                    type="date"
                    required
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900 tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="modal-slot-select"
                    className="block text-xs font-semibold text-stone-700 mb-1.5"
                  >
                    Arrival Window
                  </label>
                  <select
                    id="modal-slot-select"
                    value={selectedTimeSlot}
                    onChange={(e) => setSelectedTimeSlot(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 text-sm font-medium text-stone-900 bg-white focus:outline-hidden focus:border-stone-900 tabular-nums"
                  >
                    {timeSlots.map((slot, i) => (
                      <option key={i} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-stone-200/80 flex items-center justify-end">
                <button
                  type="submit"
                  id="btn-modal-next-step"
                  disabled={!selectedProviderId}
                  className="primary-action inline-flex items-center gap-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-lg text-sm cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={handleCreateBooking} className="space-y-4">
              {!isAuthenticated || user?.role !== 'Customer' ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <div className="text-xs font-bold text-amber-950">
                    Customer Login Required to Confirm Booking
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Please sign in with your Customer account so we can generate your SH-2026 tracking ID and notify your selected provider.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      handleResetAndClose();
                      if (onNavigate) onNavigate('/login');
                    }}
                    className="px-4 py-2 rounded-lg bg-stone-900 text-white text-xs font-bold cursor-pointer"
                  >
                    Go to Login
                  </button>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-[#faf9f6] border border-stone-200/80 text-xs space-y-1">
                    <div className="font-bold text-stone-900">
                      Customer: {user.name} ({user.phone || user.email})
                    </div>
                    {selectedProvider && (
                      <div className="text-stone-600">
                        Assigned Provider:{' '}
                        <strong className="text-stone-900">
                          {selectedProvider.businessName || selectedProvider.name}
                        </strong>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="modal-address"
                      className="block text-xs font-semibold text-stone-700 mb-1.5"
                    >
                      Complete Service Address <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <MapPin
                        className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="modal-address"
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="House 14, Street 6, DHA Phase 5, Lahore"
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:border-stone-900"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="modal-instructions"
                      className="block text-xs font-semibold text-stone-700 mb-1.5"
                    >
                      Job Details / Notes (Optional)
                    </label>
                    <textarea
                      id="modal-instructions"
                      rows={3}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="Describe the repair, room count, subject/grade for tutoring, or entry instructions..."
                      className="w-full px-3.5 py-2 rounded-lg border border-stone-300 text-sm text-stone-900 focus:outline-hidden focus:border-stone-900"
                    />
                  </div>

                  <div className="p-4 bg-[#faf9f6] rounded-xl border border-stone-200/80 text-xs space-y-1.5 tabular-nums">
                    <div className="flex justify-between text-stone-700">
                      <span className="font-semibold">{currentService.title}</span>
                      <span>{visitLabels[visitType]}</span>
                    </div>
                    <div className="flex justify-between text-stone-500">
                      <span>
                        {selectedDate} · {selectedTimeSlot}
                      </span>
                      <span>Status starts: Requested</span>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-4 py-2.5 rounded-lg border border-stone-300 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      id="btn-confirm-order"
                      disabled={isSubmitting}
                      className="primary-action inline-flex items-center gap-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-white font-semibold px-5 py-2.5 rounded-lg text-sm cursor-pointer"
                    >
                      <span>{isSubmitting ? 'Creating booking...' : 'Confirm Booking'}</span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {step === 3 && createdBooking && (
            <div className="py-4 text-center flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mb-4">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>

              <h4 className="text-xl font-extrabold text-stone-900 tracking-tight mb-2">
                Booking Submitted Successfully
              </h4>
              <p className="text-sm text-stone-600 max-w-md mx-auto mb-5 leading-relaxed">
                Your request has been sent directly to{' '}
                <strong className="text-stone-900">
                  {createdBooking.providerBusinessName || createdBooking.providerName}
                </strong>
                . Track live status updates from your Customer Dashboard.
              </p>

              <div className="w-full bg-[#faf9f6] rounded-xl p-4 border border-stone-200/80 text-left text-xs space-y-2.5 mb-6 max-w-md tabular-nums">
                <div className="flex justify-between">
                  <span className="text-stone-500">Tracking ID</span>
                  <span
                    id="booking-tracking-id"
                    className="font-mono font-extrabold text-emerald-800"
                  >
                    {createdBooking.trackingId}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Service</span>
                  <span className="font-semibold text-stone-900">{createdBooking.serviceTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Provider</span>
                  <span className="font-semibold text-stone-900">
                    {createdBooking.providerBusinessName || createdBooking.providerName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">Schedule</span>
                  <span className="font-semibold text-stone-900">
                    {createdBooking.scheduledDate} · {createdBooking.scheduledTime}
                  </span>
                </div>
                <div className="flex justify-between border-t border-stone-200 pt-2 font-bold text-stone-900">
                  <span>Current Status</span>
                  <span>{createdBooking.status}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  id="btn-view-my-bookings"
                  onClick={() => {
                    handleResetAndClose();
                    if (onNavigate) onNavigate('/customer/dashboard');
                  }}
                  className="primary-action bg-stone-900 text-white font-semibold px-5 py-2.5 rounded-lg text-sm hover:bg-stone-800 cursor-pointer"
                >
                  Track in Customer Dashboard
                </button>
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-4 py-2.5 rounded-lg border border-stone-300 text-sm font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  MapPin,
  CheckCircle2,
  ArrowRight,
  ChevronLeft,
  AlertCircle,
  BadgeCheck,
  ShieldCheck,
  Briefcase,
  Wallet,
  Clock,
  WifiOff,
  RotateCcw,
  Star
} from 'lucide-react';
import { SERVICES_LIST } from '../data/mockData';
import { useAuth } from '../hooks/useAuth';
import { bookingService } from '../services/bookingService';
import { createIdempotencyKey } from '../services/api';

const DRAFT_STORAGE_KEY = 'sahulat_booking_draft_v1';

function getTomorrowIso() {
  return new Date(Date.now() + 86400000).toISOString().split('T')[0];
}

function readStoredDraft() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredDraft(draft) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

function clearStoredDraft() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const BookingModal = ({
  isOpen,
  onClose,
  initialServiceId,
  onNavigate,
  onBookingSuccess
}) => {
  const { user, isAuthenticated, reloadUser } = useAuth();
  const [step, setStep] = useState(1);
  const [catalogServices, setCatalogServices] = useState(SERVICES_LIST);

  const [selectedServiceId, setSelectedServiceId] = useState(
    initialServiceId || SERVICES_LIST[0].id
  );
  const [selectedDate, setSelectedDate] = useState(getTomorrowIso);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('10:00 AM - 12:00 PM');
  const [visitType, setVisitType] = useState('single');

  const [providers, setProviders] = useState([]);
  const [isLoadingProviders, setIsLoadingProviders] = useState(false);
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [slotInfo, setSlotInfo] = useState(null);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);

  const [address, setAddress] = useState('');
  const [instructions, setInstructions] = useState('');
  const [paymentMode, setPaymentMode] = useState('pay_now'); // 'pay_now' | 'pay_later'

  const [bookingIdempotencyKey, setBookingIdempotencyKey] = useState(() =>
    createIdempotencyKey('book')
  );
  const [paymentIdempotencyKey, setPaymentIdempotencyKey] = useState(() =>
    createIdempotencyKey('pay')
  );
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdResult, setCreatedResult] = useState(null);

  // Track browser connectivity for honest offline-safe messaging
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Hydrate saved draft whenever the modal opens
  useEffect(() => {
    if (!isOpen) {
      setDraftHydrated(false);
      return;
    }

    const saved = readStoredDraft();
    if (saved) {
      const hasMeaningfulContent = Boolean(
        saved.address?.trim() || saved.instructions?.trim() || saved.selectedProviderId
      );
      if (!initialServiceId && saved.selectedServiceId) {
        setSelectedServiceId(saved.selectedServiceId);
      } else if (initialServiceId) {
        setSelectedServiceId(initialServiceId);
      }
      if (saved.selectedDate) setSelectedDate(saved.selectedDate);
      if (saved.selectedTimeSlot) setSelectedTimeSlot(saved.selectedTimeSlot);
      if (saved.visitType) setVisitType(saved.visitType);
      if (saved.selectedProviderId) setSelectedProviderId(saved.selectedProviderId);
      if (typeof saved.address === 'string') setAddress(saved.address);
      if (typeof saved.instructions === 'string') setInstructions(saved.instructions);
      if (saved.paymentMode === 'pay_now' || saved.paymentMode === 'pay_later') {
        setPaymentMode(saved.paymentMode);
      }
      setBookingIdempotencyKey(saved.bookingIdempotencyKey || createIdempotencyKey('book'));
      setPaymentIdempotencyKey(saved.paymentIdempotencyKey || createIdempotencyKey('pay'));
      setDraftRestored(hasMeaningfulContent);
    } else {
      if (initialServiceId) setSelectedServiceId(initialServiceId);
      setBookingIdempotencyKey(createIdempotencyKey('book'));
      setPaymentIdempotencyKey(createIdempotencyKey('pay'));
      setDraftRestored(false);
    }
    setDraftHydrated(true);
  }, [isOpen, initialServiceId]);

  // Persist draft form + stable idempotency keys until server confirms submission
  useEffect(() => {
    if (!isOpen || !draftHydrated || createdResult) return;
    writeStoredDraft({
      selectedServiceId,
      selectedDate,
      selectedTimeSlot,
      visitType,
      selectedProviderId,
      address,
      instructions,
      paymentMode,
      bookingIdempotencyKey,
      paymentIdempotencyKey,
      updatedAt: new Date().toISOString()
    });
  }, [
    isOpen,
    draftHydrated,
    createdResult,
    selectedServiceId,
    selectedDate,
    selectedTimeSlot,
    visitType,
    selectedProviderId,
    address,
    instructions,
    paymentMode,
    bookingIdempotencyKey,
    paymentIdempotencyKey
  ]);

  // Load live service catalog
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    bookingService
      .listServices()
      .then((liveServices) => {
        if (!active || !Array.isArray(liveServices) || liveServices.length === 0) return;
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
            return merged.find((s) => s.id === initialServiceId || s.slug === initialServiceId).id;
          }
          if (merged.some((s) => s.id === prev || s.slug === prev)) {
            return merged.find((s) => s.id === prev || s.slug === prev).id;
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

  const handleResetAndClose = useCallback(() => {
    setStep(1);
    setCreatedResult(null);
    setError('');
    onClose();
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        handleResetAndClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleResetAndClose]);

  const currentService =
    catalogServices.find((s) => s.id === selectedServiceId || s.slug === selectedServiceId) ||
    catalogServices[0] ||
    SERVICES_LIST[0];

  // Fetch verified providers for the selected service category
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

  // Fetch live provider slot availability & booked slots for chosen date
  useEffect(() => {
    if (!isOpen || !selectedProviderId || !selectedDate) {
      setSlotInfo(null);
      return;
    }
    let active = true;
    setIsLoadingSlots(true);
    bookingService
      .getProviderSlots(selectedProviderId, selectedDate)
      .then((res) => {
        if (!active) return;
        setSlotInfo(res);
        const configured = res?.availability?.slots || [];
        const booked = new Set(res?.bookedSlots || []);
        const firstOpen = configured.find((s) => !booked.has(s));
        if (firstOpen) {
          setSelectedTimeSlot((prev) =>
            configured.includes(prev) && !booked.has(prev) ? prev : firstOpen
          );
        }
      })
      .catch(() => {
        if (active) setSlotInfo(null);
      })
      .finally(() => {
        if (active) setIsLoadingSlots(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, selectedProviderId, selectedDate]);

  if (!isOpen) return null;

  const selectedProvider = providers.find((p) => p.id === selectedProviderId) || null;
  const servicePrice = Math.max(0, Math.round(Number(currentService?.price) || 0));
  const walletBalance = Math.max(0, Math.round(Number(user?.walletBalance) || 0));
  const hasSufficientBalance = walletBalance >= servicePrice;
  const willPayNow = paymentMode === 'pay_now';
  const remainingAfterPay = walletBalance - servicePrice;
  const createdBooking = createdResult?.booking || null;

  const defaultTimeSlots = [
    '08:00 AM - 10:00 AM',
    '10:00 AM - 12:00 PM',
    '01:00 PM - 03:00 PM',
    '03:00 PM - 05:00 PM',
    '05:00 PM - 07:00 PM'
  ];
  const timeSlots =
    slotInfo?.availability?.slots?.length > 0
      ? slotInfo.availability.slots
      : selectedProvider?.availabilitySlots?.length > 0
        ? selectedProvider.availabilitySlots
        : defaultTimeSlots;
  const bookedSlotSet = new Set(slotInfo?.bookedSlots || []);
  const isDayAvailable = slotInfo ? slotInfo.isDayAvailable !== false : selectedProvider?.isAvailable !== false;
  const hasOpenSlot = isDayAvailable && timeSlots.some((s) => !bookedSlotSet.has(s));

  const visitLabels = {
    single: 'Single Visit',
    biweekly: 'Every 2 Weeks',
    monthly: 'Monthly Upkeep'
  };

  const handleClearDraft = () => {
    clearStoredDraft();
    setSelectedDate(getTomorrowIso());
    setSelectedTimeSlot('10:00 AM - 12:00 PM');
    setVisitType('single');
    setAddress('');
    setInstructions('');
    setPaymentMode('pay_now');
    setBookingIdempotencyKey(createIdempotencyKey('book'));
    setPaymentIdempotencyKey(createIdempotencyKey('pay'));
    setDraftRestored(false);
    setError('');
  };

  const handleStep1Next = (e) => {
    e.preventDefault();
    setError('');
    if (!selectedProviderId) {
      setError('Please choose a verified service provider before continuing.');
      return;
    }
    if (!isDayAvailable) {
      setError('This provider is unavailable on the selected day. Please choose another date or provider.');
      return;
    }
    if (!hasOpenSlot || bookedSlotSet.has(selectedTimeSlot)) {
      setError('All arrival windows on this date are booked or unavailable. Please choose another date.');
      return;
    }
    setStep(2);
  };

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    setError('');

    if (!isOnline) {
      setError(
        'You appear to be offline. Your booking draft is safely saved on this device — reconnect to submit without losing your details.'
      );
      return;
    }
    if (!isAuthenticated || !user) {
      setError('Please sign in with a Customer account to submit a booking.');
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
    if (willPayNow && !hasSufficientBalance) {
      setError(
        `Insufficient Sahulat Wallet balance. Required: Rs. ${servicePrice.toLocaleString()}, available: Rs. ${walletBalance.toLocaleString()}. Switch to "Pay Later" or top up your wallet from the dashboard.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await bookingService.createBooking(
        {
          providerId: selectedProviderId,
          serviceId: currentService.id,
          serviceCategory: currentService.categoryLabel || currentService.title,
          serviceTitle: currentService.title,
          visitType,
          description: instructions.trim(),
          address: address.trim(),
          scheduledDate: selectedDate,
          scheduledTime: selectedTimeSlot,
          estimatedPrice: servicePrice,
          payWithWallet: willPayNow,
          paymentIdempotencyKey: willPayNow ? paymentIdempotencyKey : undefined
        },
        bookingIdempotencyKey
      );

      // Clear draft ONLY after confirmed server response
      clearStoredDraft();
      setDraftRestored(false);
      setAddress('');
      setInstructions('');
      setBookingIdempotencyKey(createIdempotencyKey('book'));
      setPaymentIdempotencyKey(createIdempotencyKey('pay'));
      setCreatedResult(res);
      setStep(3);

      try {
        await reloadUser();
      } catch {
        // Non-blocking refresh if balance already returned in response
      }
      if (onBookingSuccess) onBookingSuccess(res);
    } catch (err) {
      if (err?.isNetworkError) {
        setError(
          'Connection dropped before confirmation. Your draft and safe retry key are preserved — tap Confirm again once reconnected to avoid duplicate bookings or double charges.'
        );
      } else {
        setError(err.message || 'Unable to create booking. Please check your details.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="booking-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleResetAndClose();
      }}
    >
      <div
        id="booking-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="bg-white rounded-2xl max-w-xl w-full max-h-[calc(100vh-2rem)] flex flex-col shadow-xl border border-[#e6eae8] overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e6eae8] shrink-0 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            {step === 2 && (
              <button
                type="button"
                onClick={() => setStep(1)}
                aria-label="Back to step 1"
                className="p-1.5 rounded-lg hover:bg-[#f4f6f5] text-slate-600 cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h3
                id="booking-modal-title"
                className="text-base sm:text-lg font-bold text-slate-900 leading-tight truncate"
              >
                {step === 3 ? 'Booking Confirmed' : 'Book a Sahulat Service'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {step === 1 && 'Step 1 of 2 · Service, schedule & verified provider'}
                {step === 2 && 'Step 2 of 2 · Address & Sahulat Wallet checkout'}
                {step === 3 && createdBooking && `Tracking ID ${createdBooking.trackingId}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg bg-[#f4f6f5] hover:bg-[#e6eae8] text-slate-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1">
          {!isOnline && step !== 3 && (
            <div
              role="status"
              className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-start gap-2"
            >
              <WifiOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                You are offline. Changes are saved locally as a draft and will not be submitted until your connection returns.
              </span>
            </div>
          )}

          {draftRestored && step !== 3 && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#f4f6f5] border border-[#e6eae8] text-xs text-slate-700 flex items-center justify-between gap-2">
              <span className="font-medium">
                Draft restored from this device (safe retry enabled).
              </span>
              <button
                type="button"
                onClick={handleClearDraft}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#185c37] hover:underline shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                Clear draft
              </button>
            </div>
          )}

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
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Select Service
                </label>
                <select
                  id="modal-service-select"
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#d6deda] text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:border-[#185c37] tabular-nums"
                >
                  {catalogServices.map((srv) => (
                    <option key={srv.id} value={srv.id}>
                      {srv.title} ({srv.duration}) · Rs. {Number(srv.price || 0).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Verified Provider Selection */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="block text-xs font-semibold text-slate-700">
                    Choose a Verified Provider <span className="text-rose-600">*</span>
                  </span>
                  <span className="text-[11px] font-medium text-[#185c37] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Admin-approved only</span>
                  </span>
                </div>

                {isLoadingProviders ? (
                  <div className="p-4 rounded-xl border border-[#e6eae8] bg-[#f4f6f5] text-xs text-slate-500">
                    Loading verified service providers...
                  </div>
                ) : providers.length === 0 ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    No approved providers are currently available. Please check back once an Admin verifies a provider account.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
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
                              ? 'border-[#185c37] bg-[#185c37] text-white'
                              : 'border-[#e6eae8] bg-[#f4f6f5]/70 hover:border-[#185c37]/50 text-slate-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold truncate inline-flex items-center gap-1.5">
                              <span className="truncate">
                                {provider.businessName || provider.name}
                              </span>
                              {provider.isVerified && (
                                <BadgeCheck
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    active ? 'text-emerald-200' : 'text-[#185c37]'
                                  }`}
                                  aria-label="Verified provider"
                                />
                              )}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {provider.totalReviews > 0 && (
                                <span
                                  className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                                    active
                                      ? 'bg-white/15 text-amber-200'
                                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                                  <span>{Number(provider.averageRating || 0).toFixed(1)}</span>
                                  <span className="opacity-75">({provider.totalReviews})</span>
                                </span>
                              )}
                              {provider.isVerified && (
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                                    active
                                      ? 'bg-white/15 text-emerald-100'
                                      : 'bg-emerald-50 text-[#185c37] border border-emerald-200'
                                  }`}
                                >
                                  Verified
                                </span>
                              )}
                            </div>
                          </div>
                          <div
                            className={`text-[11px] mt-1 flex items-center gap-2 ${
                              active ? 'text-emerald-100/90' : 'text-slate-500'
                            }`}
                          >
                            <Briefcase className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {provider.serviceCategory} · {provider.area}, {provider.city}
                              {provider.yearsExperience ? ` · ${provider.yearsExperience}` : ''}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="block text-xs font-semibold text-slate-700 mb-1.5">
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
                        className={`p-2.5 rounded-xl border text-center text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'border-[#185c37] bg-[#185c37] text-white'
                            : 'border-[#e6eae8] bg-white text-slate-700 hover:border-[#185c37]/40'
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
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Preferred Date
                  </label>
                  <input
                    id="modal-date-input"
                    type="date"
                    required
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d6deda] text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:border-[#185c37] tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="modal-slot-select"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Arrival Window {isLoadingSlots ? '(Checking...)' : ''}
                  </label>
                  <select
                    id="modal-slot-select"
                    value={selectedTimeSlot}
                    disabled={!isDayAvailable}
                    onChange={(e) => setSelectedTimeSlot(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#d6deda] text-sm font-medium text-slate-900 bg-white focus:outline-hidden focus:border-[#185c37] disabled:bg-slate-100 disabled:text-slate-500 tabular-nums"
                  >
                    {timeSlots.map((slot, i) => {
                      const isBooked = bookedSlotSet.has(slot);
                      return (
                        <option key={i} value={slot} disabled={isBooked}>
                          {isBooked ? `${slot} (Booked)` : slot}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {slotInfo && !isDayAvailable && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {slotInfo.availability?.isAvailable === false
                    ? 'Selected provider is currently offline and not taking bookings.'
                    : `Provider does not operate on ${slotInfo.dayName || 'this day'}. Open days: ${(slotInfo.availability?.days || []).join(', ')}.`}
                </div>
              )}

              {slotInfo && isDayAvailable && !hasOpenSlot && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  All arrival windows on {selectedDate} are already booked. Please choose another date.
                </div>
              )}

              <div className="pt-4 border-t border-[#e6eae8] flex items-center justify-between gap-3">
                <div className="text-xs text-slate-600 tabular-nums">
                  Fixed catalog fee:{' '}
                  <strong className="text-slate-900 text-sm">
                    Rs. {servicePrice.toLocaleString()}
                  </strong>
                </div>
                <button
                  type="submit"
                  id="btn-modal-next-step"
                  disabled={!selectedProviderId || !hasOpenSlot}
                  className="inline-flex items-center gap-2 bg-[#185c37] hover:bg-[#13492c] disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-lg text-sm cursor-pointer transition-colors"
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
                    Customer Sign-In Required to Confirm Booking
                  </div>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Your draft selection is saved on this device. Sign in with a Customer account to confirm your SH-2026 booking ID and pay smoothly with your Sahulat Wallet.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      handleResetAndClose();
                      if (onNavigate) onNavigate('/login');
                    }}
                    className="px-4 py-2 rounded-lg bg-[#185c37] hover:bg-[#13492c] text-white text-xs font-semibold cursor-pointer"
                  >
                    Go to Sign In
                  </button>
                </div>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-[#f4f6f5] border border-[#e6eae8] text-xs space-y-1">
                    <div className="font-semibold text-slate-900">
                      Customer: {user.name} ({user.phone || user.email})
                    </div>
                    {selectedProvider && (
                      <div className="text-slate-600 flex items-center gap-1.5 flex-wrap">
                        <span>Assigned Provider:</span>
                        <strong className="text-slate-900 inline-flex items-center gap-1">
                          {selectedProvider.businessName || selectedProvider.name}
                          {selectedProvider.isVerified && (
                            <BadgeCheck
                              className="w-3.5 h-3.5 text-[#185c37]"
                              aria-label="Verified provider"
                            />
                          )}
                        </strong>
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="modal-address"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Complete Service Address <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <MapPin
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="modal-address"
                        type="text"
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="House 14, Street 6, DHA Phase 5, Lahore"
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#d6deda] text-sm text-slate-900 focus:outline-hidden focus:border-[#185c37]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="modal-instructions"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Job Details / Notes (Optional)
                    </label>
                    <textarea
                      id="modal-instructions"
                      rows={2}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="Describe the repair, room count, subject/grade for tutoring, or entry instructions..."
                      className="w-full px-3.5 py-2 rounded-lg border border-[#d6deda] text-sm text-slate-900 focus:outline-hidden focus:border-[#185c37]"
                    />
                  </div>

                  {/* Simulated Sahulat Wallet Payment Option */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">
                        Payment Method{' '}
                        <span className="font-normal text-slate-500">(Sahulat Wallet)</span>
                      </span>
                      <span className="text-xs font-semibold text-[#185c37] tabular-nums">
                        Balance: Rs. {walletBalance.toLocaleString()}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        id="payment-mode-pay-now"
                        onClick={() => setPaymentMode('pay_now')}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          willPayNow
                            ? 'border-[#185c37] bg-emerald-50/70'
                            : 'border-[#e6eae8] bg-white hover:border-[#185c37]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                          <Wallet className="w-4 h-4 text-[#185c37]" aria-hidden="true" />
                          <span>Pay Now with Wallet</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
                          Deduct Rs. {servicePrice.toLocaleString()} instantly. Auto-refunded if cancelled or rejected.
                        </p>
                      </button>

                      <button
                        type="button"
                        id="payment-mode-pay-later"
                        onClick={() => setPaymentMode('pay_later')}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          !willPayNow
                            ? 'border-[#185c37] bg-emerald-50/70'
                            : 'border-[#e6eae8] bg-white hover:border-[#185c37]/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                          <Clock className="w-4 h-4 text-slate-600" aria-hidden="true" />
                          <span>Pay Later from Dashboard</span>
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1">
                          Submit booking now and pay from your Sahulat Wallet anytime.
                        </p>
                      </button>
                    </div>

                    {willPayNow && !hasSufficientBalance && (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed tabular-nums">
                        <strong>Insufficient wallet balance:</strong> Need Rs.{' '}
                        {servicePrice.toLocaleString()}, but you have Rs.{' '}
                        {walletBalance.toLocaleString()}. Choose{' '}
                        <button
                          type="button"
                          onClick={() => setPaymentMode('pay_later')}
                          className="font-bold underline cursor-pointer"
                        >
                          Pay Later
                        </button>{' '}
                        or add balance inside your Customer Dashboard.
                      </div>
                    )}
                  </div>

                  <div className="p-3.5 bg-[#f4f6f5] rounded-xl border border-[#e6eae8] text-xs space-y-1.5 tabular-nums">
                    <div className="flex justify-between text-slate-700">
                      <span className="font-semibold">{currentService.title}</span>
                      <span>{visitLabels[visitType]}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>
                        {selectedDate} · {selectedTimeSlot}
                      </span>
                      <span>Amount: Rs. {servicePrice.toLocaleString()}</span>
                    </div>
                    {willPayNow && hasSufficientBalance && (
                      <div className="flex justify-between pt-1.5 border-t border-[#e6eae8] text-[#185c37] font-semibold">
                        <span>Estimated Balance After Payment</span>
                        <span>Rs. {remainingAfterPay.toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-4 py-2.5 rounded-lg border border-[#d6deda] text-sm font-semibold text-slate-700 hover:bg-[#f4f6f5] cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      id="btn-confirm-order"
                      disabled={isSubmitting || !isOnline || (willPayNow && !hasSufficientBalance)}
                      className="inline-flex items-center gap-2 bg-[#185c37] hover:bg-[#13492c] disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-lg text-sm cursor-pointer transition-colors"
                    >
                      <span>
                        {isSubmitting
                          ? willPayNow
                            ? 'Confirming & debiting wallet...'
                            : 'Creating booking...'
                          : willPayNow
                            ? `Confirm & Pay Rs. ${servicePrice.toLocaleString()}`
                            : 'Confirm Booking (Pay Later)'}
                      </span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-200" aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}
            </form>
          )}

          {step === 3 && createdBooking && (
            <div className="py-3 text-center flex flex-col items-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#185c37] flex items-center justify-center mb-4">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>

              <h4 className="text-xl font-bold text-slate-900 tracking-tight mb-1.5">
                Booking Submitted Successfully
              </h4>
              <p className="text-sm text-slate-600 max-w-md mx-auto mb-5 leading-relaxed">
                Your request has been sent to{' '}
                <strong className="text-slate-900">
                  {createdBooking.providerBusinessName || createdBooking.providerName}
                </strong>
                . View your QR receipt (Parchi) and status updates in your dashboard.
              </p>

              <div className="w-full bg-[#f4f6f5] rounded-xl p-4 border border-[#e6eae8] text-left text-xs space-y-2.5 mb-6 max-w-md tabular-nums">
                <div className="flex justify-between">
                  <span className="text-slate-500">Tracking ID</span>
                  <span
                    id="booking-tracking-id"
                    className="font-mono font-bold text-[#185c37]"
                  >
                    {createdBooking.trackingId}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Service</span>
                  <span className="font-semibold text-slate-900">
                    {createdBooking.serviceTitle}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Provider</span>
                  <span className="font-semibold text-slate-900">
                    {createdBooking.providerBusinessName || createdBooking.providerName}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Schedule</span>
                  <span className="font-semibold text-slate-900">
                    {createdBooking.scheduledDate} · {createdBooking.scheduledTime}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Service Amount</span>
                  <span className="font-semibold text-slate-900">
                    Rs. {Number(createdBooking.estimatedPrice || 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Status</span>
                  <span
                    className={`font-semibold ${
                      createdBooking.paymentStatus === 'Paid'
                        ? 'text-[#185c37]'
                        : 'text-amber-700'
                    }`}
                  >
                    {createdBooking.paymentStatus === 'Paid'
                      ? 'Paid · Sahulat Wallet'
                      : 'Unpaid (Pay from Dashboard)'}
                  </span>
                </div>
                {typeof createdResult?.walletBalance === 'number' && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Updated Wallet Balance</span>
                    <span className="font-semibold text-slate-900">
                      Rs. {Number(createdResult.walletBalance).toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#e6eae8] pt-2 font-bold text-slate-900">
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
                  className="bg-[#185c37] hover:bg-[#13492c] text-white font-semibold px-5 py-2.5 rounded-lg text-sm cursor-pointer transition-colors"
                >
                  Open Customer Dashboard
                </button>
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="px-4 py-2.5 rounded-lg border border-[#d6deda] text-sm font-semibold text-slate-700 hover:bg-[#f4f6f5] cursor-pointer"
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
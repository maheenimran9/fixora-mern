import React, { useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Building2,
  Briefcase,
  RefreshCw,
  XCircle
} from 'lucide-react';
import { bookingService } from '../../services/bookingService';

const LIFECYCLE_STEPS = [
  { key: 'Requested', label: 'Requested', desc: 'Booking logged on Sahulat' },
  { key: 'Accepted', label: 'Accepted', desc: 'Provider confirmed slot' },
  { key: 'On the way', label: 'On the way', desc: 'Technician en route' },
  { key: 'In Progress', label: 'In Progress', desc: 'Service underway' },
  { key: 'Completed', label: 'Completed', desc: 'Job completed safely' }
];

function resolveSocketBase() {
  const configured = (import.meta.env.VITE_SOCKET_URL || '').trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined') return window.location.origin;
  return '';
}

export const PublicTrackingPage = ({ token, onNavigate }) => {
  const [tracking, setTracking] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorState, setErrorState] = useState({ status: 0, message: '' });

  const fetchTracking = useCallback(async () => {
    if (!token) {
      setErrorState({ status: 404, message: 'Invalid tracking link.' });
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorState({ status: 0, message: '' });
    try {
      const payload = await bookingService.getPublicTracking(token);
      setTracking(payload);
    } catch (err) {
      const status = err.response?.status || 404;
      setErrorState({
        status,
        message:
          err.message ||
          (status === 410
            ? 'This QR tracking link has been revoked.'
            : 'Booking tracking link not found.')
      });
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchTracking();
  }, [fetchTracking]);

  // Subscribe to read-only live updates on /public-track namespace
  useEffect(() => {
    if (!token) return undefined;
    const base = resolveSocketBase();
    const publicSocket = io(`${base}/public-track`, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5
    });

    const subscribe = () => {
      publicSocket.emit('track:subscribe', { token });
    };

    publicSocket.on('connect', subscribe);
    publicSocket.on('track:updated', (payload) => {
      if (payload?.trackingId) {
        setTracking(payload);
      }
    });

    if (publicSocket.connected) {
      subscribe();
    }

    return () => {
      publicSocket.removeAllListeners();
      publicSocket.disconnect();
    };
  }, [token]);

  const currentStepIndex = LIFECYCLE_STEPS.findIndex(
    (s) => s.key === tracking?.status
  );
  const isTerminatedNegative =
    tracking?.status === 'Cancelled' || tracking?.status === 'Rejected';

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      {/* Clean Branded Public Header */}
      <header className="bg-white border-b border-[#EAECEF]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('/') : (window.location.href = '/'))}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0B6E4F] text-white flex items-center justify-center font-extrabold text-base">
              S
            </div>
            <div className="text-left">
              <div className="text-sm font-extrabold text-slate-900 leading-none">Sahulat</div>
              <div className="text-[11px] text-slate-500 mt-0.5">Live Booking Tracker</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => (onNavigate ? onNavigate('/') : (window.location.href = '/'))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Sahulat</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        {isLoading ? (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-8 space-y-4">
            <div className="h-6 w-40 bg-slate-100 rounded-md animate-pulse" />
            <div className="h-10 w-64 bg-slate-100 rounded-md animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              {[0, 1, 2].map((idx) => (
                <div key={idx} className="h-20 bg-slate-100 rounded-xl animate-pulse" />
              ))}
            </div>
          </div>
        ) : errorState.message ? (
          <div className="bg-white rounded-2xl border border-[#EAECEF] p-8 sm:p-10 text-center space-y-4 shadow-2xs">
            <div
              className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${
                errorState.status === 410
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-rose-50 text-rose-700'
              }`}
            >
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {errorState.status === 410
                ? 'QR Tracking Pass Revoked'
                : 'Tracking Link Not Found'}
            </h1>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              {errorState.message}
            </p>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={fetchTracking}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAECEF] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Try Again</span>
              </button>
              <button
                type="button"
                onClick={() => (onNavigate ? onNavigate('/login') : (window.location.href = '/login'))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B6E4F] hover:bg-[#08553D] text-white text-xs font-bold cursor-pointer"
              >
                <span>Open Sahulat Portal</span>
              </button>
            </div>
          </div>
        ) : tracking ? (
          <>
            {/* Status Hero Card */}
            <div className="bg-white rounded-2xl border border-[#EAECEF] p-6 sm:p-7 shadow-2xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#EAECEF]">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0B6E4F] mb-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Verified Booking Status</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight font-mono tabular-nums">
                    {tracking.trackingId}
                  </h1>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    Receipt {tracking.receiptNumber} · Booked{' '}
                    {new Date(tracking.createdAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex flex-col sm:items-end gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs font-extrabold ${
                      isTerminatedNegative
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : tracking.status === 'Completed'
                          ? 'bg-[#EBF7F0] text-[#0B6E4F] border-[#CBEAD8]'
                          : 'bg-emerald-50 text-[#0B6E4F] border-emerald-200'
                    }`}
                  >
                    {isTerminatedNegative ? (
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{tracking.status}</span>
                  </span>
                  <button
                    type="button"
                    onClick={fetchTracking}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Refresh status</span>
                  </button>
                </div>
              </div>

              {/* Privacy-Safe Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                    <span>Service Requested</span>
                  </div>
                  <div className="font-bold text-slate-900 mt-1">{tracking.serviceTitle}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{tracking.serviceCategory}</div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                    <span>Provider Business</span>
                  </div>
                  <div className="font-bold text-slate-900 mt-1">
                    {tracking.providerBusinessName}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Verified Partner</div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                    <span>Scheduled Window</span>
                  </div>
                  <div className="font-bold text-slate-900 mt-1 tabular-nums">
                    {tracking.scheduledDate}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                    {tracking.scheduledTime}
                  </div>
                </div>
              </div>

              {/* Visual Progress Stepper */}
              <div className="pt-2">
                <div className="text-xs font-bold text-slate-800 mb-3">
                  Service Progress
                </div>

                {isTerminatedNegative ? (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-xs text-rose-900">
                    <XCircle className="w-5 h-5 text-rose-700 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="font-bold">Booking {tracking.status}</div>
                      <div className="text-rose-700 mt-0.5">
                        This service request was closed with status {tracking.status}.
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                    {LIFECYCLE_STEPS.map((step, idx) => {
                      const isDone = currentStepIndex >= idx;
                      const isCurrent = currentStepIndex === idx;
                      return (
                        <div
                          key={step.key}
                          className={`p-3 rounded-xl border transition-colors ${
                            isCurrent
                              ? 'bg-[#EBF7F0] border-[#0B6E4F] text-[#0B6E4F]'
                              : isDone
                                ? 'bg-emerald-50/50 border-[#CBEAD8] text-slate-900'
                                : 'bg-[#F6F7F9] border-[#EAECEF] text-slate-400'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider tabular-nums">
                              Step {idx + 1}
                            </span>
                            {isDone ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
                            )}
                          </div>
                          <div className="text-xs font-bold">{step.label}</div>
                          <div className="text-[10px] opacity-80 mt-0.5">{step.desc}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Timestamped Status Timeline */}
            <div className="bg-white rounded-2xl border border-[#EAECEF] p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900">Live Status Timeline</h2>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  Updated {new Date(tracking.updatedAt).toLocaleString()}
                </span>
              </div>

              <div className="space-y-3">
                {(tracking.statusHistory || []).map((item, idx) => (
                  <div
                    key={`${item.status}-${idx}`}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#F6F7F9] border border-[#EAECEF] text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {item.status}{' '}
                        <span className="text-slate-500 font-normal">
                          · {item.actorRole}
                        </span>
                      </div>
                      {item.note && (
                        <div className="text-slate-600 mt-0.5">{item.note}</div>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center text-[11px] text-slate-500">
              Privacy protected: Personal customer addresses, phone numbers, and payment details are never exposed on public QR tracking pages.
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
};

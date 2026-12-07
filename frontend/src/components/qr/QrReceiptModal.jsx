import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Download,
  Printer,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  ShieldAlert,
  QrCode,
  Calendar,
  Briefcase,
  Building2
} from 'lucide-react';
import { bookingService } from '../../services/bookingService';
import { adminService } from '../../services/adminService';

const STATUS_BADGE = {
  Requested: 'bg-amber-50 text-amber-800 border-amber-200',
  Accepted: 'bg-sky-50 text-sky-800 border-sky-200',
  'On the way': 'bg-indigo-50 text-indigo-800 border-indigo-200',
  'In Progress': 'bg-violet-50 text-violet-800 border-violet-200',
  Completed: 'bg-[#EBF7F0] text-[#0B6E4F] border-[#CBEAD8]',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-700 border-slate-200'
};

export const QrReceiptModal = ({
  isOpen,
  bookingId,
  initialData = null,
  onClose,
  onNavigate,
  isAdmin = false,
  onReceiptUpdated
}) => {
  const [data, setData] = useState(initialData);
  const [isLoading, setIsLoading] = useState(!initialData);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState('');
  const [isMutating, setIsMutating] = useState(false);
  const [revokeMode, setRevokeMode] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');

  const loadReceipt = useCallback(async () => {
    if (!bookingId) return;
    setIsLoading(true);
    setError('');
    try {
      const res = await bookingService.getBookingReceipt(bookingId);
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load booking QR receipt.');
    } finally {
      setIsLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (!isOpen) return;
    setRevokeMode(false);
    setRevokeReason('');
    if (initialData && initialData.booking?.id === bookingId) {
      setData(initialData);
      setIsLoading(false);
    } else if (bookingId) {
      loadReceipt();
    }
  }, [isOpen, bookingId, initialData, loadReceipt]);

  if (!isOpen) return null;

  const booking = data?.booking;
  const receipt = data?.receipt;
  const trackingUrl = data?.trackingUrl || '';
  const qrDataUrl = data?.qrDataUrl || '';
  const isRevoked = receipt?.status === 'Revoked';

  const trackingPath = receipt?.publicToken ? `/track/${receipt.publicToken}` : '';

  const handleCopyLink = async () => {
    if (!trackingUrl) return;
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard rejection
    }
  };

  const handleDownload = async (format) => {
    if (!booking?.id) return;
    setIsDownloading(format);
    setError('');
    try {
      await bookingService.downloadBookingReceipt(booking.id, format);
    } catch (err) {
      setError(err.message || 'Download failed.');
    } finally {
      setIsDownloading('');
    }
  };

  const handleRegenerate = async () => {
    if (!booking?.id) return;
    setIsMutating(true);
    setError('');
    try {
      const res = await adminService.regenerateReceipt(booking.id);
      setData(res);
      if (onReceiptUpdated) onReceiptUpdated(res);
    } catch (err) {
      setError(err.message || 'Could not regenerate QR token.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleRevoke = async (e) => {
    e.preventDefault();
    if (!booking?.id) return;
    setIsMutating(true);
    setError('');
    try {
      const res = await adminService.revokeReceipt(
        booking.id,
        revokeReason.trim() || 'Revoked by Admin'
      );
      setData((prev) => (prev ? { ...prev, receipt: res.receipt, booking: res.booking } : prev));
      setRevokeMode(false);
      if (onReceiptUpdated) onReceiptUpdated(res);
    } catch (err) {
      setError(err.message || 'Could not revoke QR receipt.');
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sahulat Booking QR Receipt"
        className="bg-white rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col border border-[#EAECEF] shadow-2xl overflow-hidden"
      >
        {/* Top Modal Header */}
        <div className="no-print px-6 py-4 border-b border-[#EAECEF] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#EBF7F0] text-[#0B6E4F] flex items-center justify-center">
              <QrCode className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Booking Verification Receipt</h3>
              <p className="text-[11px] text-slate-500">
                Privacy-safe live tracking pass for this service booking
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 bg-[#F6F7F9]">
          {error && (
            <div className="no-print p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          {isLoading ? (
            <div className="bg-white rounded-xl border border-[#EAECEF] p-10 text-center text-xs text-slate-500">
              Generating encrypted QR verification pass...
            </div>
          ) : booking && receipt ? (
            <div className="print-receipt-area bg-white rounded-2xl border border-[#EAECEF] overflow-hidden shadow-xs">
              {/* Branded Sahulat Forest Green Strip */}
              <div className="skillsphere-hero-card px-5 py-4 text-white flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center font-extrabold text-base font-heading">
                    S
                  </div>
                  <div>
                    <div className="text-sm font-extrabold tracking-tight leading-none font-heading">
                      Sahulat
                    </div>
                    <div className="text-[11px] text-emerald-100 mt-1">
                      Official Booking Parchi &amp; QR Receipt
                    </div>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-white/15">
                  {receipt.receiptNumber}
                </span>
              </div>

              <div className="p-5 space-y-4">
                {/* Tracking ID & Status */}
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#EAECEF]">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Booking ID
                    </div>
                    <div className="font-mono text-lg font-extrabold text-slate-900 mt-0.5 tabular-nums">
                      {booking.trackingId}
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-bold ${
                      STATUS_BADGE[booking.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    {booking.status}
                  </span>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                      <span>Service</span>
                    </div>
                    <div className="font-bold text-slate-900 mt-1">{booking.serviceTitle}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{booking.serviceCategory}</div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#F6F7F9] border border-[#EAECEF]">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                      <span>Assigned Provider</span>
                    </div>
                    <div className="font-bold text-slate-900 mt-1">
                      {booking.providerBusinessName || booking.providerName}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Verified Sahulat Partner</div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#f4f6f5] border border-[#e6eae8]">
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#185c37]" aria-hidden="true" />
                      <span>Scheduled Window</span>
                    </div>
                    <div className="font-bold text-slate-900 mt-1 tabular-nums">
                      {booking.scheduledDate} · {booking.scheduledTime}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#f4f6f5] border border-[#e6eae8]">
                    <div className="text-[11px] text-slate-500">
                      Amount &amp; Wallet Payment
                    </div>
                    <div className="font-bold text-slate-900 mt-1 tabular-nums">
                      Rs. {Number(booking.estimatedPrice || 0).toLocaleString()}
                    </div>
                    <div
                      className={`text-[11px] font-semibold mt-0.5 ${
                        booking.paymentStatus === 'Paid'
                          ? 'text-[#185c37]'
                          : booking.paymentStatus === 'Refunded'
                            ? 'text-sky-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {booking.paymentStatus === 'Paid'
                        ? 'Paid · Sahulat Wallet'
                        : booking.paymentStatus === 'Refunded'
                          ? 'Refunded to Sahulat Wallet'
                          : 'Payment Pending'}
                    </div>
                  </div>
                </div>

                {/* QR Block */}
                {isRevoked ? (
                  <div className="p-5 rounded-xl bg-rose-50 border border-rose-200 text-center space-y-2">
                    <ShieldAlert className="w-7 h-7 text-rose-700 mx-auto" aria-hidden="true" />
                    <div className="text-xs font-bold text-rose-900">
                      This QR tracking receipt has been revoked
                    </div>
                    <p className="text-[11px] text-rose-700">
                      {receipt.revokedReason || 'Public tracking is disabled for this token.'}
                    </p>
                  </div>
                ) : (
                  <div className="p-5 rounded-xl border border-dashed border-[#CBEAD8] bg-[#F8FCFA] flex flex-col items-center text-center">
                    {qrDataUrl && (
                      <div className="p-3 rounded-xl bg-white border border-[#EAECEF] shadow-2xs">
                        <img
                          src={qrDataUrl}
                          alt={`QR tracking code for ${booking.trackingId}`}
                          className="w-44 h-44 block"
                        />
                      </div>
                    )}
                    <p className="text-xs font-bold text-[#185c37] mt-3">
                      Scan to track your booking
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 max-w-xs">
                      Opens the public tracking page without exposing personal phone numbers, email, address, or wallet balance.
                    </p>
                  </div>
                )}

                <div className="text-[10px] text-slate-400 flex items-center justify-between pt-1 tabular-nums">
                  <span>Receipt issued {new Date(receipt.generatedAt).toLocaleDateString()}</span>
                  <span>Token status: {receipt.status}</span>
                </div>
              </div>
            </div>
          ) : null}

          {isAdmin && revokeMode && !isRevoked && (
            <form
              onSubmit={handleRevoke}
              className="no-print bg-white rounded-xl border border-rose-200 p-4 space-y-2.5 text-xs"
            >
              <label className="block font-bold text-rose-900">
                Revoke QR Public Tracking Token
              </label>
              <input
                type="text"
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="Reason for revoking (e.g., Suspicious link sharing)..."
                className="w-full px-3 py-2 rounded-lg border border-rose-300 text-xs text-slate-900 focus:outline-hidden"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold cursor-pointer"
                >
                  {isMutating ? 'Revoking...' : 'Confirm Revoke'}
                </button>
                <button
                  type="button"
                  onClick={() => setRevokeMode(false)}
                  className="px-3 py-1.5 rounded-lg text-slate-600 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Actions Footer */}
        {booking && receipt && (
          <div className="no-print px-5 py-3.5 border-t border-[#EAECEF] bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {!isRevoked && (
                <>
                  <button
                    type="button"
                    disabled={Boolean(isDownloading)}
                    onClick={() => handleDownload('svg')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B6E4F] hover:bg-[#08553D] text-white font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isDownloading === 'svg' ? 'Saving...' : 'Download Receipt'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(isDownloading)}
                    onClick={() => handleDownload('png')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>PNG QR</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Print</span>
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {!isRevoked && trackingPath && (
                <>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0B6E4F]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(trackingPath);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EBF7F0] hover:bg-[#DCF2E5] text-[#0B6E4F] font-bold cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Track Page</span>
                    </button>
                  )}
                </>
              )}

              {isAdmin && (
                <>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={handleRegenerate}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#EAECEF] bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Regenerate</span>
                  </button>
                  {!isRevoked && (
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => setRevokeMode((v) => !v)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 font-semibold cursor-pointer"
                    >
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Revoke</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
